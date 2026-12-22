// Pure render functions: content object in, HTML string out. No DOM access, so they run in Node tests.

import { icon } from './icons.js';

export const ROUTES = [
  { id: 'home', label: 'Home' },
  { id: 'background', label: 'Background' },
  { id: 'qualifications', label: 'Qualifications' },
  { id: 'research', label: 'Research' },
  { id: 'publications', label: 'Publications' },
  { id: 'skills', label: 'Skills' },
  { id: 'contact', label: 'Contact' },
];

export function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

/** Allow only http(s), mailto and relative paths; anything else becomes ''. */
export function safeUrl(u) {
  const s = String(u ?? '').replace(/[\u0000-\u0020\u007f-\u009f]+/g, (m, i) => (i === 0 ? '' : m)).trim();
  if (/[\u0000-\u001f\u007f-\u009f]/.test(s)) return '';
  if (!s) return '';
  if (/^(https?:|mailto:)/i.test(s) || /^data:image\/(png|jpe?g|gif|webp);base64,/i.test(s)) return s;
  if (/^[a-z][a-z0-9+.-]*:/i.test(s)) return '';
  return s;
}

export const slug = (s) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
export const projectId = (pr, i) => slug(pr?.id) || `project-${i + 1}`;
export const isVideo = (u) => /\.(mp4|webm)(\?.*)?$/i.test(String(u ?? ''));
const arr = (x) => (Array.isArray(x) ? x : []);
const obj = (x) => (x && typeof x === 'object' ? x : {});

function figure(img, cls = '') {
  const i = obj(img);
  const src = safeUrl(i.src);
  const cap = i.caption ? `<figcaption>${esc(i.caption)}</figcaption>` : '';
  if (!src) {
    return `<figure class="${cls}"><div class="img-placeholder" role="img" aria-label="Image placeholder: ${esc(i.alt || 'image')}"><span aria-hidden="true">▦</span><span>${esc(i.alt || 'Image coming soon')}</span></div>${cap}</figure>`;
  }
  if (isVideo(src)) {
    const poster = safeUrl(i.poster);
    return `<figure class="${cls}"><video src="${esc(src)}"${poster ? ` poster="${esc(poster)}"` : ''} muted loop playsinline controls preload="none" aria-label="${esc(i.alt || 'Animation')}"></video>${cap}</figure>`;
  }
  const im = `<img src="${esc(src)}" alt="${esc(i.alt || '')}" loading="lazy">`;
  return `<figure class="${cls}">${cls ? im : `<a class="zoom" href="${esc(src)}" target="_blank" rel="noopener" title="Open full size">${im}</a>`}${cap}</figure>`;
}

function head(title, lead) {
  return `<header class="page-head"><h1 id="page-title">${esc(title)}</h1>${lead ? `<p class="lead">${esc(lead)}</p>` : ''}</header>`;
}

function chips(items) {
  const a = arr(items).filter(Boolean);
  return a.length ? `<ul class="chips">${a.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : '';
}

function bullets(items) {
  const a = arr(items).filter(Boolean);
  return a.length ? `<ul class="bullets">${a.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : '';
}

function home(c) {
  const p = obj(c.profile);
  const projects = arr(obj(c.research).projects);
  const stats = arr(p.highlights).map((h) => `<li><strong>${esc(h.value)}</strong><span>${esc(h.label)}</span></li>`).join('');
  const cv = safeUrl(p.cv);
  return `
  <section class="hero" aria-labelledby="page-title">
    <div class="hero-text">
      ${p.status ? `<p class="eyebrow">${esc(p.status)}</p>` : ''}
      <h1 id="page-title">${esc(p.name || 'Your name')}</h1>
      <p class="hero-title">${esc(p.title)}${p.affiliation ? ` · ${esc(p.affiliation)}` : ''}</p>
      ${p.tagline ? `<p class="tagline">${esc(p.tagline)}</p>` : ''}
      <div class="actions">
        <a class="btn btn-primary" href="#research">View research</a>
        <a class="btn btn-ghost" href="#contact">Get in touch</a>
        ${cv ? `<a class="btn btn-ghost" href="${esc(cv)}">Download CV</a>` : ''}
      </div>
    </div>
    ${figure({ ...obj(p.photo), caption: '' }, 'portrait')}
  </section>
  <section class="band" aria-labelledby="about-h">
    <h2 id="about-h">About me</h2>
    <p>${esc(p.summary)}</p>
    ${chips(p.interests)}
  </section>
  ${stats ? `<section aria-label="At a glance"><ul class="stats">${stats}</ul></section>` : ''}
  ${projects.length ? `<section aria-labelledby="focus-h"><h2 id="focus-h">Research focus</h2><ul class="cards">${projects.map((pr, i) => `
    <li class="card"><a href="#research/${esc(projectId(pr, i))}"><h3>${esc(pr.title)}</h3><p>${esc(pr.summary)}</p><span class="more">Read more →</span></a></li>`).join('')}</ul></section>` : ''}`;
}

function background(c) {
  const b = obj(c.background);
  const exp = arr(b.experience).map((e) => `
    <li class="timeline-item">
      <div class="when">${esc(e.dates)}</div>
      <div><h3>${esc(e.role)}</h3><p class="org">${esc(e.org)}${e.place ? `, ${esc(e.place)}` : ''}</p>${bullets(e.points)}</div>
    </li>`).join('');
  const photo = obj(b.photo);
  return `${head('My background')}
  <section class="${photo.src ? 'prose with-photo' : 'prose'}">${photo.src ? figure(photo, 'side-photo') : ''}<div>${arr(b.paragraphs).map((t) => `<p>${esc(t)}</p>`).join('')}</div></section>
  ${exp ? `<section aria-labelledby="exp-h"><h2 id="exp-h">Experience</h2><ol class="timeline">${exp}</ol></section>` : ''}`;
}

function qualifications(c) {
  const q = obj(c.qualifications);
  const edu = arr(q.education).map((e) => `
    <li class="timeline-item">
      <div class="when">${esc(e.dates)}</div>
      <div><h3>${esc(e.degree)}</h3><p class="org">${esc(e.school)}${e.place ? `, ${esc(e.place)}` : ''}</p>${e.note ? `<p>${esc(e.note)}</p>` : ''}</div>
    </li>`).join('');
  return `${head('Qualifications')}
  ${edu ? `<section aria-labelledby="edu-h"><h2 id="edu-h">Education</h2><ol class="timeline">${edu}</ol></section>` : '<p>No education entries yet.</p>'}
  ${arr(q.coursework).length ? `<section aria-labelledby="cw-h"><h2 id="cw-h">Graduate coursework</h2>${chips(q.coursework)}</section>` : ''}
  ${arr(q.mentorship).length ? `<section aria-labelledby="men-h"><h2 id="men-h">Teaching &amp; mentorship</h2>${bullets(q.mentorship)}</section>` : ''}
  ${arr(q.presentations).length ? `<section aria-labelledby="pres-h"><h2 id="pres-h">Conference presentations</h2>${bullets(q.presentations)}</section>` : ''}`;
}

function project(pr, i) {
  const imgs = arr(pr.images);
  const id = projectId(pr, i);
  return `
  <article class="project" id="project-${id}" aria-labelledby="h-${id}" tabindex="-1">
    <h2 id="h-${id}">${esc(pr.title)}</h2>
    ${chips(pr.tags)}
    <p>${esc(pr.summary)}</p>
    ${pr.role ? `<p><strong>My role:</strong> ${esc(pr.role)}</p>` : ''}
    ${bullets(pr.highlights)}
    ${imgs.length ? `<div class="gallery">${imgs.map((i) => figure(i)).join('')}</div>` : ''}
  </article>`;
}

function carousel(car) {
  const imgs = arr(obj(car).images).filter((i) => safeUrl(obj(i).src));
  if (!imgs.length) return '';
  const n = imgs.length;
  const slides = imgs.map((im, i) => {
    const src = esc(safeUrl(im.src));
    const poster = safeUrl(im.poster);
    const media = isVideo(im.src)
      ? `<video src="${src}"${poster ? ` poster="${esc(poster)}"` : ''} muted loop playsinline preload="none" aria-label="${esc(im.alt || 'Animation')}"></video>`
      : `<img src="${src}" alt="${esc(im.alt || '')}"${i ? ' loading="lazy"' : ''}>`;
    return `<figure class="slide" role="group" aria-roledescription="slide" aria-label="${i + 1} of ${n}"${i ? ' hidden' : ''}>${media}<figcaption>${esc(im.caption)}</figcaption></figure>`;
  }).join('');
  const controls = n > 1 ? `<div class="car-controls">
      <button type="button" data-car="prev" aria-label="Previous slide">‹</button>
      <div class="dots">${imgs.map((im, i) => `<button type="button" class="dot" data-car="go" data-i="${i}" aria-label="Slide ${i + 1}: ${esc(im.caption || im.alt)}"${i ? '' : ' aria-current="true"'}></button>`).join('')}</div>
      <button type="button" data-car="next" aria-label="Next slide">›</button>
      <button type="button" class="car-toggle" data-car="toggle" aria-label="Pause slideshow">Pause</button>
    </div>` : '<button type="button" data-car="toggle" class="car-toggle" hidden>Pause</button>';
  return `<section class="carousel" data-carousel data-seconds="${Number(obj(car).seconds) || 10}" aria-roledescription="carousel" aria-label="Research highlights"><div class="slides">${slides}</div>${controls}</section>`;
}

/** Still picture that stands for a project: its first image, or the still of its first video. */
function thumb(images) {
  for (const i of arr(images)) {
    const u = safeUrl(isVideo(obj(i).src) ? i.poster : obj(i).src);
    if (u) return u;
  }
  return '';
}

function navTile(href, title, images) {
  const t = thumb(images);
  return `<li><a href="${esc(href)}">${t ? `<img src="${esc(t)}" alt="">` : '<span class="tile-blank" aria-hidden="true"></span>'}<span class="tile-title">${esc(title)}</span></a></li>`;
}

function research(c) {
  const r = obj(c.research);
  const projects = arr(r.projects);
  const sw = obj(r.software);
  const link = safeUrl(sw.link);
  const toc = projects.length ? `<nav class="toc" aria-label="Projects"><ul class="tiles">${projects.map((p, i) => navTile(`#research/${projectId(p, i)}`, p.title, p.images)).join('')}${sw.title ? navTile('#research/software', sw.title, sw.images) : ''}</ul></nav>` : '';
  const gal = obj(r.gallery);
  return `${head('Research', r.intro)}
  ${carousel(r.carousel)}
  ${toc}
  ${arr(gal.images).length ? `<section class="prints" aria-labelledby="h-prints"><h2 id="h-prints">${esc(gal.title || 'Printed parts')}</h2>${gal.intro ? `<p>${esc(gal.intro)}</p>` : ''}<div class="gallery">${arr(gal.images).map((i) => figure(i)).join('')}</div></section>` : ''}
  ${projects.length ? projects.map((p, i) => project(p, i)).join('') : '<p>No projects listed yet.</p>'}
  ${sw.title ? `
  <article class="project software" id="project-software" aria-labelledby="h-software" tabindex="-1">
    <h2 id="h-software">${esc(sw.title)}</h2>
    <p>${esc(sw.summary)}</p>
    ${bullets(sw.contributions)}
    ${link ? `<p><a class="btn btn-ghost" href="${esc(link)}">View the code</a></p>` : ''}
    ${arr(sw.images).length ? `<div class="gallery">${arr(sw.images).map((i) => figure(i)).join('')}</div>` : ''}
  </article>` : ''}`;
}

function publications(c) {
  const pubs = arr(c.publications).slice().sort((a, b) => (Number(b.year) || 0) - (Number(a.year) || 0));
  if (!pubs.length) return `${head('Publications')}<p>No publications listed yet.</p>`;
  const name = String(obj(c.profile).name || '').split(' ').pop();
  const years = [...new Set(pubs.map((p) => p.year))];
  const scholar = safeUrl(obj(c.contact).scholar);
  return `${head('Publications', `${pubs.length} publications.`)}
  ${scholar ? `<p><a href="${esc(scholar)}">Google Scholar profile</a></p>` : ''}
  ${years.map((y) => `
  <section aria-labelledby="y-${esc(y)}"><h2 id="y-${esc(y)}">${esc(y || 'Undated')}</h2><ol class="pubs">
    ${pubs.filter((p) => p.year === y).map((p) => {
      const href = safeUrl(p.url) || (p.doi ? `https://doi.org/${p.doi}` : '');
      let authors = esc(p.authors);
      if (name) authors = authors.replace(new RegExp(`([A-Z]\\.\\s?)*${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'g'), (m) => `<strong>${m}</strong>`);
      return `<li><span class="pub-type">${esc(p.type || 'Article')}</span>
        <p class="pub-title">${href ? `<a href="${esc(href)}">${esc(p.title)}</a>` : esc(p.title)}</p>
        <p class="pub-meta">${authors}. <em>${esc(p.venue)}</em>${p.year ? `, ${esc(p.year)}` : ''}.${p.doi ? ` DOI: ${esc(p.doi)}` : ''}</p></li>`;
    }).join('')}
  </ol></section>`).join('')}`;
}

function skills(c) {
  const g = arr(c.skills);
  const core = arr(c.coreSkills);
  return `${head('Skills')}
  ${core.length ? `<section aria-labelledby="core-h"><h2 id="core-h">Core expertise</h2><ul class="core-grid">${core.map((s) => `<li>${icon(s.title)}<h3>${esc(s.title)}</h3><p>${esc(s.text)}</p></li>`).join('')}</ul></section><h2>Tools &amp; methods</h2>` : ''}
  ${g.length ? `<div class="skill-grid">${g.map((s, i) => `<section class="card" aria-labelledby="sk-${i}"><h2 id="sk-${i}" class="with-icon">${icon(s.group)}<span>${esc(s.group)}</span></h2>${chips(s.items)}</section>`).join('')}</div>` : '<p>No skills listed yet.</p>'}`;
}

function contact(c) {
  const k = obj(c.contact);
  const links = [
    ['Email', k.email ? `mailto:${k.email}` : '', k.email],
    ['LinkedIn', k.linkedin, 'LinkedIn profile'],
    ['Google Scholar', k.scholar, 'Google Scholar profile'],
    ['ORCID', k.orcid, 'ORCID record'],
    ['GitHub', k.github, 'GitHub profile'],
  ].filter(([, u]) => safeUrl(u));
  return `${head('Contact', k.message)}
  <dl class="contact-list">${links.map(([l, u, t]) => `<div><dt>${esc(l)}</dt><dd><a href="${esc(safeUrl(u))}">${esc(t)}</a></dd></div>`).join('')}
  ${k.address ? `<div><dt>Address</dt><dd>${esc(k.address)}</dd></div>` : ''}</dl>`;
}

const PAGES = { home, background, qualifications, research, publications, skills, contact };

export function renderPage(route, content) {
  return (PAGES[route] || home)(obj(content));
}
