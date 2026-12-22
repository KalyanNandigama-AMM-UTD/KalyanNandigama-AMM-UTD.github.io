// Portfolio editor: builds a form from content.json, keeps a local draft, saves to GitHub.
import { putFile, slugifyFilename, toBase64Utf8 } from './github.js';
import { ROUTES, isVideo } from './render.js';

const DRAFT_KEY = 'portfolio-draft';
const SETTINGS_KEY = 'portfolio-gh';
const TOKEN_KEY = 'portfolio-gh-token';
const RAW_KEY = 'portfolio-draft-raw';

const SECTIONS = [
  ['profile', 'Home & profile'], ['background', 'Background'], ['qualifications', 'Qualifications'],
  ['research', 'Research'], ['publications', 'Publications'], ['coreSkills', 'Core expertise'], ['skills', 'Skills'], ['contact', 'Contact'],
];

// Templates for new list items, by list name.
const TEMPLATES = {
  experience: { role: '', org: '', place: '', dates: '', points: [''] },
  education: { degree: '', school: '', place: '', dates: '', note: '' },
  projects: { id: '', title: 'New project', tags: [], summary: '', role: '', highlights: [], images: [{ src: '', alt: '', caption: '' }] },
  images: { src: '', alt: '', caption: '' },
  publications: { type: 'Journal', year: new Date().getFullYear(), authors: '', title: '', venue: '', doi: '', url: '' },
  coreSkills: { title: 'New strength', text: '' },
  skills: { group: 'New group', items: [''] },
};

const LABELS = {
  seconds: 'Seconds per slide',
  src: 'Image file', alt: 'Image description (read aloud to screen-reader users)', caption: 'Caption',
  cv: 'CV (PDF link or upload)', doi: 'DOI (e.g. 10.1007/…)', url: 'Link (optional, overrides DOI)',
  id: 'Short id (used in links, e.g. fgm)', status: 'Status badge', fullName: 'Full legal name (footer)',
  scholar: 'Google Scholar URL', linkedin: 'LinkedIn URL', orcid: 'ORCID URL', github: 'GitHub URL',
};
const LONG = new Set(['summary', 'intro', 'tagline', 'message', 'note', 'role', 'address']);

let state = null;
const pending = new Map(); // repo path -> {b64, dataUrl}
const $ = (s) => document.querySelector(s);
const human = (k) => LABELS[k] || String(k).replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase());
const isImage = (v) => v && typeof v === 'object' && !Array.isArray(v) && 'src' in v && 'alt' in v;
let current = 'profile';
const openState = new Map(); // item path -> open?
let uid = 0;

function setStatus(msg, kind = '') { const s = $('#status'); s.textContent = msg; s.dataset.kind = kind; }

function getAt(path) { return path.reduce((o, k) => o?.[k], state); }
function setAt(path, v) { const last = path[path.length - 1]; getAt(path.slice(0, -1))[last] = v; }

function saveDraft() {
  const copy = structuredClone(state);
  // Show not-yet-uploaded images in the preview by inlining them.
  const walk = (o) => { if (o && typeof o === 'object') for (const k in o) { if (k === 'src' && pending.has(o[k])) o[k] = pending.get(o[k]).dataUrl; else walk(o[k]); } };
  walk(copy);
  localStorage.setItem(RAW_KEY, JSON.stringify(state));
  try { localStorage.setItem(DRAFT_KEY, JSON.stringify(copy)); }
  catch { localStorage.setItem(DRAFT_KEY, JSON.stringify(state)); setStatus('Draft saved without image previews (images too large for the browser draft).', 'warn'); }
}

const field = (label, input) => `<label class="field"><span>${label}</span>${input}</label>`;
const fieldWithTools = (label, id, input, tools) => `<div class="field"><label for="${id}">${label}</label><span class="row">${input}${tools}</span></div>`;
const uploadCtl = (path, accept, dir, text) => `<label class="btn btn-ghost small upload">${text}<input type="file" class="sr-only" accept="${accept}" data-upload="${P(path)}" data-dir="${dir}"></label>`;
const escAttr = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const P = (path) => escAttr(JSON.stringify(path));

function renderValue(key, value, path) {
  if (isImage(value)) return renderImage(key, value, path);
  if (Array.isArray(value)) return renderList(key, value, path);
  if (value && typeof value === 'object') {
    return `<fieldset class="group"><legend>${human(key)}</legend>${Object.keys(value).map((k) => renderValue(k, value[k], [...path, k])).join('')}</fieldset>`;
  }
  const id = `f${uid++}`;
  if (typeof value === 'number') return field(human(key), `<input id="${id}" type="number" data-path="${P(path)}" data-num value="${escAttr(value)}">`);
  if (key === 'cv') return fieldWithTools(human(key), id, `<input id="${id}" data-path="${P(path)}" value="${escAttr(value)}">`, uploadCtl(path, 'application/pdf', 'files', 'Upload PDF'));
  const long = LONG.has(key) || (typeof key === 'number' && String(value).length > 90) || String(value).length > 120;
  return field(typeof key === 'number' ? `Item ${key + 1}` : human(key), long
    ? `<textarea rows="${Math.min(8, Math.max(3, Math.ceil(String(value).length / 90)))}" data-path="${P(path)}">${escAttr(value)}</textarea>`
    : `<input data-path="${P(path)}" value="${escAttr(value)}">`);
}

function itemControls(path, i, n) {
  return `<div class="item-ctl">
    <button type="button" class="icon" data-act="up" data-path="${P(path)}" data-i="${i}" ${i === 0 ? 'disabled' : ''} aria-label="Move item ${i + 1} up">↑</button>
    <button type="button" class="icon" data-act="down" data-path="${P(path)}" data-i="${i}" ${i === n - 1 ? 'disabled' : ''} aria-label="Move item ${i + 1} down">↓</button>
    <button type="button" class="icon danger" data-act="del" data-path="${P(path)}" data-i="${i}" aria-label="Remove item ${i + 1}">✕</button></div>`;
}

function titleOf(v, i) {
  if (v && typeof v === 'object') return v.title || v.role || v.degree || v.group || v.caption || v.alt || v.label || `Item ${i + 1}`;
  return '';
}

function renderList(key, arr, path) {
  const simple = arr.every((v) => typeof v !== 'object');
  const items = arr.map((v, i) => {
    if (simple) {
      return `<li class="simple">${renderValue(i, v, [...path, i]).replace('<label class="field">', '<label class="field grow">')}${itemControls(path, i, arr.length)}</li>`;
    }
    const k = JSON.stringify([...path, i]);
    const open = openState.has(k) ? openState.get(k) : arr.length <= 3 || isImage(v);
    return `<li><details data-item="${escAttr(k)}" ${open ? 'open' : ''}><summary>${escAttr(titleOf(v, i))}</summary>
      ${itemControls(path, i, arr.length)}${renderValue(i, v, [...path, i]).replace(/<legend>.*?<\/legend>/, '')}</details></li>`;
  }).join('');
  return `<fieldset class="list"><legend>${human(key)}</legend><ol class="${simple ? 'simple-list' : 'obj-list'}">${items}</ol>
    <button type="button" class="btn btn-ghost small" data-act="add" data-key="${escAttr(key)}" data-path="${P(path)}">+ Add ${simple ? 'item' : human(key).toLowerCase().replace(/s$/, '')}</button></fieldset>`;
}

function renderImage(key, img, path) {
  const shown = pending.get(img.src)?.dataUrl || img.src;
  return `<fieldset class="group image-slot"><legend>${typeof key === 'number' ? `Image ${key + 1}` : human(key)}</legend>
    <div class="image-row">
      <div class="thumb">${!shown ? '<span>No image yet: placeholder shown on site</span>' : isVideo(img.src) ? `<video src="${escAttr(shown)}" muted controls preload="metadata"></video>` : `<img src="${escAttr(shown)}" alt="">`}</div>
      <div class="image-fields">
        ${fieldWithTools('Image file', `f${uid}`, `<input id="f${uid++}" data-path="${P([...path, 'src'])}" value="${escAttr(img.src)}" placeholder="images/my-photo.jpg">`,
          uploadCtl([...path, 'src'], 'image/*,video/mp4,video/webm', 'images', 'Upload image or video') + (img.src ? `<button type="button" class="btn btn-ghost small" data-act="clearimg" data-path="${P([...path, 'src'])}">Remove image</button>` : ''))}
        ${field(LABELS.alt, `<input data-path="${P([...path, 'alt'])}" value="${escAttr(img.alt)}">`)}
        ${'poster' in img || isVideo(img.src) ? field('Video still (shown before it plays)', `<input data-path="${P([...path, 'poster'])}" value="${escAttr(img.poster)}" placeholder="images/my-video-still.jpg">`) : ''}
        ${'caption' in img ? field('Caption', `<input data-path="${P([...path, 'caption'])}" value="${escAttr(img.caption)}">`) : ''}
      </div>
    </div></fieldset>`;
}

function renderTabs() {
  $('#tabs').innerHTML = SECTIONS.map(([k, l]) => `<button type="button" ${k === current ? 'aria-current="true"' : ''} data-tab="${k}">${l}</button>`).join('');
}

function render() {
  uid = 0;
  renderTabs();
  const val = state[current];
  const label = SECTIONS.find(([k]) => k === current)[1];
  const route = current === 'coreSkills' ? 'skills' : ROUTES.find((r) => current === r.id) ? current : 'home';
  $('#editor').innerHTML = `<div class="section-head"><h1>${label}</h1><a href="index.html?draft=1#${route}" target="_blank">Preview this page ↗</a></div>
    ${Array.isArray(val) ? renderList(current, val, [current]) : Object.keys(val || {}).map((k) => renderValue(k, val[k], [current, k])).join('')}`;
}

// Move open/closed memory along with an item when the list changes.
function shiftOpen(path, from, to) {
  const pre = JSON.stringify(path).slice(0, -1);
  const get = (i) => openState.get(`${pre},${i}]`);
  if (to === null) { // delete
    const n = getAt(path).length + 1;
    for (let j = from; j < n; j++) { const v = get(j + 1); if (v === undefined) openState.delete(`${pre},${j}]`); else openState.set(`${pre},${j}]`, v); }
  } else { const a = get(from), b = get(to); a === undefined ? openState.delete(`${pre},${to}]`) : openState.set(`${pre},${to}]`, a); b === undefined ? openState.delete(`${pre},${from}]`) : openState.set(`${pre},${from}]`, b); }
}

function focusAfter(sel) { const el = document.querySelector(sel); if (el && !el.disabled) el.focus(); return !!el && !el.disabled; }

// ---------- events
$('#editor').addEventListener('input', (e) => {
  const p = e.target.dataset.path;
  if (!p) return;
  setAt(JSON.parse(p), 'num' in e.target.dataset ? Number(e.target.value) : e.target.value);
  saveDraft();
  setStatus('Draft saved in this browser. Not yet published.');
});

$('#editor').addEventListener('toggle', (e) => {
  if (e.target.dataset?.item) openState.set(e.target.dataset.item, e.target.open);
}, true);

$('#editor').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-act]');
  if (!b) return;
  const path = JSON.parse(b.dataset.path);
  const i = Number(b.dataset.i);
  const act = b.dataset.act;
  if (act === 'clearimg') { setAt(path, ''); }
  else {
    const arr = getAt(path);
    if (act === 'add') {
      const key = b.dataset.key;
      const sample = arr[0];
      const tpl = key === 'highlights' && path[0] === 'profile' ? { value: '', label: '' } : TEMPLATES[key];
      arr.push(tpl ? structuredClone(tpl) : typeof sample === 'object' && sample ? blank(sample) : '');
    }
    if (act === 'add') openState.set(JSON.stringify([...path, arr.length - 1]), true);
    if (act === 'del') { arr.splice(i, 1); shiftOpen(path, i, null); }
    if (act === 'up' && i > 0) { [arr[i - 1], arr[i]] = [arr[i], arr[i - 1]]; shiftOpen(path, i, i - 1); }
    if (act === 'down' && i < arr.length - 1) { [arr[i + 1], arr[i]] = [arr[i], arr[i + 1]]; shiftOpen(path, i, i + 1); }
  }
  saveDraft();
  render();
  const ps = b.dataset.path;
  if (act === 'add') {
    const li = document.querySelector(`button[data-act="add"][data-path='${ps}']`)?.previousElementSibling?.lastElementChild;
    (li?.querySelector('input, textarea') || document.querySelector(`button[data-act="add"][data-path='${ps}']`))?.focus();
  } else if (act === 'up' || act === 'down') {
    const ni = act === 'up' ? i - 1 : i + 1;
    focusAfter(`button[data-act="${act}"][data-path='${ps}'][data-i="${ni}"]`) || focusAfter(`button[data-act="${act === 'up' ? 'down' : 'up'}"][data-path='${ps}'][data-i="${ni}"]`);
  } else if (act === 'del') focusAfter(`button[data-act="add"][data-path='${ps}']`);
  else if (act === 'clearimg') focusAfter(`input[data-path='${ps}']`);
  setStatus(act === 'del' ? 'Item removed (draft).' : 'Draft updated.');
});

function blank(o) {
  if (Array.isArray(o)) return [];
  const r = {};
  for (const k in o) r[k] = typeof o[k] === 'number' ? 0 : typeof o[k] === 'object' && o[k] ? blank(o[k]) : '';
  return r;
}

$('#editor').addEventListener('change', async (e) => {
  const inp = e.target;
  if (!inp.dataset.upload || !inp.files?.[0]) return;
  const file = inp.files[0];
  const path = JSON.parse(inp.dataset.upload);
  try {
    setStatus(`Preparing ${file.name}…`);
    const { b64, dataUrl, ext } = inp.dataset.dir === 'images' ? await prepareImage(file) : await readRaw(file);
    let name = slugifyFilename(file.name);
    if (ext) name = name.replace(/\.[a-z0-9]+$/, '') + '.' + ext;
    name = name.replace(/(\.[a-z0-9]+)?$/, (m) => `-${Date.now().toString(36)}${m}`); // never overwrite another file
    const repoPath = `${inp.dataset.dir}/${name}`;
    pending.set(repoPath, { b64, dataUrl });
    setAt(path, repoPath);
    saveDraft();
    render();
    setStatus(`${file.name} ready as ${repoPath}. It uploads when you press "Save to GitHub".`);
  } catch (err) { setStatus(`Could not read ${file.name}: ${err.message}`, 'error'); }
});

function readRaw(file) {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res({ dataUrl: r.result, b64: String(r.result).split(',')[1] });
    r.onerror = () => rej(r.error);
    r.readAsDataURL(file);
  });
}

/** Downscale large photos to max 1800 px and re-encode as JPEG so the site stays fast. SVG/GIF are kept as is. */
async function prepareImage(file) {
  if (/^video\//.test(file.type)) {
    if (file.size > 25_000_000) throw new Error('video is over 25 MB; shorten or compress it first');
    return readRaw(file);
  }
  if (/svg|gif/.test(file.type)) return readRaw(file);
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 1800 / Math.max(bmp.width, bmp.height));
  if (scale === 1 && file.size < 600_000) return readRaw(file);
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(bmp, 0, 0, c.width, c.height);
  const dataUrl = c.toDataURL('image/jpeg', 0.86);
  return { dataUrl, b64: dataUrl.split(',')[1], ext: 'jpg' };
}

$('#tabs').addEventListener('click', (e) => {
  const t = e.target.closest('[data-tab]');
  if (!t) return;
  current = t.dataset.tab;
  render();
  $('#editor').focus();
});

$('#download').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(state, null, 2) + '\n'], { type: 'application/json' });
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: 'content.json' });
  a.click();
  URL.revokeObjectURL(a.href);
  if (pending.size) setStatus(`Downloaded content.json. Also copy these files into your site folder: ${[...pending.keys()].join(', ')}`, 'warn');
});

// ---------- GitHub
function gh() {
  const s = { owner: $('#gh-owner').value.trim(), repo: $('#gh-repo').value.trim(), branch: $('#gh-branch').value.trim() || 'main', token: $('#gh-token').value.trim() };
  localStorage.setItem(SETTINGS_KEY, JSON.stringify({ owner: s.owner, repo: s.repo, branch: s.branch }));
  if (s.token) sessionStorage.setItem(TOKEN_KEY, s.token);
  return s;
}

function guessRepo() {
  const m = location.hostname.match(/^([^.]+)\.github\.io$/);
  if (!m) return {};
  const seg = location.pathname.split('/').filter(Boolean)[0];
  return { owner: m[1], repo: seg && !seg.endsWith('.html') ? seg : `${m[1]}.github.io` };
}

$('#save').addEventListener('click', async () => {
  const s = gh();
  if (!s.owner || !s.repo || !s.token) { $('#settings').open = true; $('#gh-owner').focus(); setStatus('Fill in the GitHub connection first.', 'error'); return; }
  const btn = $('#save');
  btn.disabled = true;
  try {
    for (const [path, { b64 }] of pending) {
      setStatus(`Uploading ${path}…`);
      await putFile({ ...s, path, contentB64: b64, message: `Add ${path}` });
      pending.delete(path);
    }
    setStatus('Saving content…');
    await putFile({ ...s, path: 'content.json', contentB64: toBase64Utf8(JSON.stringify(state, null, 2) + '\n'), message: 'Update site content' });
    localStorage.removeItem(DRAFT_KEY);
    localStorage.removeItem(RAW_KEY);
    setStatus('Published. The live site updates within about a minute.', 'ok');
  } catch (err) {
    setStatus(`Not published: ${err.message}`, 'error');
  } finally { btn.disabled = false; }
});

$('#gh-load').addEventListener('click', async () => {
  const s = gh();
  try {
    const r = await fetch(`https://api.github.com/repos/${s.owner}/${s.repo}/contents/content.json?ref=${s.branch}`, { headers: { Authorization: `Bearer ${s.token}`, Accept: 'application/vnd.github.raw+json' }, cache: 'no-store' });
    if (!r.ok) throw new Error(`GitHub error ${r.status}`);
    state = await r.json();
    pending.clear();
    saveDraft();
    render();
    setStatus('Loaded the latest published content from GitHub.', 'ok');
  } catch (err) { setStatus(`Could not load: ${err.message}`, 'error'); }
});

// ---------- start
async function start() {
  const saved = { ...guessRepo(), ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') };
  if (saved.owner) $('#gh-owner').value = saved.owner;
  if (saved.repo) $('#gh-repo').value = saved.repo;
  if (saved.branch) $('#gh-branch').value = saved.branch;
  $('#gh-token').value = sessionStorage.getItem(TOKEN_KEY) || '';

  const published = await (await fetch('content.json', { cache: 'no-cache' })).json();
  const draft = localStorage.getItem(RAW_KEY);
  if (draft) {
    state = JSON.parse(draft);
    // Images uploaded in an earlier session but never saved to GitHub are gone: clear those slots.
    const known = JSON.stringify(published);
    const lost = [];
    const strip = (o) => { if (o && typeof o === 'object') for (const k in o) {
      const v = o[k];
      if (typeof v === 'string' && (v.startsWith('data:') || (/^(images|files)\//.test(v) && !known.includes(JSON.stringify(v))))) { lost.push(v); o[k] = ''; }
      else strip(v);
    } };
    strip(state);
    saveDraft();
    setStatus(lost.length ? `Restored your unpublished draft. ${lost.length} image(s) uploaded before but never saved need uploading again: ${lost.join(', ')}` : 'Restored your unpublished draft from this browser.', 'warn');
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'btn btn-ghost small'; b.textContent = 'Discard draft';
    b.onclick = () => { localStorage.removeItem(DRAFT_KEY); localStorage.removeItem(RAW_KEY); state = published; pending.clear(); render(); setStatus('Draft discarded; showing the published content.'); };
    $('#status').after(b);
  } else state = published;
  render();
}
start().catch((err) => setStatus(`Could not load content.json: ${err.message}`, 'error'));
