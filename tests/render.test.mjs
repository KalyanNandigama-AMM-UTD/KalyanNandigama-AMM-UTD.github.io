import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { esc, renderPage, ROUTES } from '../js/render.js';

const content = JSON.parse(readFileSync(new URL('../content.json', import.meta.url)));

test('esc escapes html', () => {
  assert.equal(esc('<b>&"'), '&lt;b&gt;&amp;&quot;');
  assert.equal(esc(undefined), '');
});

test('every route renders from the seeded content', () => {
  for (const r of ROUTES) {
    const html = renderPage(r.id, content);
    assert.ok(html.length > 100, r.id);
    assert.ok(!html.includes('undefined'), `${r.id} contains "undefined"`);
  }
});

test('empty publications shows message', () => {
  const html = renderPage('publications', { ...content, publications: [] });
  assert.match(html, /No publications listed yet/);
});

test('empty image slot renders labelled placeholder', () => {
  const c = structuredClone(content);
  c.research.projects = [{ id: 'x', title: 'T', summary: 'S', images: [{ src: '', alt: 'Melt pool X' }] }];
  const html = renderPage('research', c);
  assert.match(html, /class="img-placeholder"/);
  assert.match(html, /Melt pool X/);
});

test('user text is escaped, not injected', () => {
  const c = structuredClone(content);
  c.profile.name = '<script>alert(1)</script>';
  const html = renderPage('home', c);
  assert.ok(!html.includes('<script>'));
  assert.match(html, /&lt;script&gt;/);
});

test('missing sections do not crash', () => {
  for (const r of ROUTES) assert.doesNotThrow(() => renderPage(r.id, { profile: {} }), r.id);
});

test('javascript: urls are neutralised', () => {
  const c = structuredClone(content);
  c.publications = [{ title: 'P', authors: 'A', venue: 'V', year: 2026, url: 'javascript:alert(1)' }];
  assert.ok(!renderPage('publications', c).includes('javascript:'));
});

test('no phone number in content', () => {
  assert.ok(!/(\+1\s?)?\(?\b\d{3}\)?[ .]\d{3}[-.]\d{4}\b|\+1\(/.test(JSON.stringify(content)));
});

test('inline preview images allowed, other data urls blocked', async () => {
  const { safeUrl } = await import('../js/render.js');
  assert.equal(safeUrl('data:image/jpeg;base64,AAA'), 'data:image/jpeg;base64,AAA');
  assert.equal(safeUrl('data:text/html;base64,AAA'), '');
});

test('control characters cannot smuggle javascript: urls', async () => {
  const { safeUrl } = await import('../js/render.js');
  assert.equal(safeUrl('\u0001javascript:alert(1)'), '');
  assert.equal(safeUrl('java\tscript:alert(1)'), '');
  assert.equal(safeUrl('images/a.jpg'), 'images/a.jpg');
});

test('skill and project ids are valid and unique', () => {
  const c = structuredClone(content);
  c.research.projects = [{ id: 'My Project', title: 'A' }, { id: '', title: 'B' }];
  const r = renderPage('research', c);
  assert.match(r, /id="project-my-project"/);
  assert.match(r, /id="project-project-2"/);
  assert.match(r, /href="#research\/my-project"/);
  assert.ok(!/aria-labelledby="sk-[^"]* /.test(renderPage('skills', content)));
});

test('mp4 sources render as accessible looping video with poster', () => {
  const c = structuredClone(content);
  c.research.projects = [{ id: 'v', title: 'V', images: [{ src: 'images/sim/a.mp4', poster: 'images/sim/a.jpg', alt: 'Melt pool animation', caption: 'c' }] }];
  const html = renderPage('research', c);
  assert.match(html, /<video src="images\/sim\/a\.mp4" poster="images\/sim\/a\.jpg" muted loop playsinline controls/);
  assert.match(html, /aria-label="Melt pool animation"/);
});

test('research gallery and background photo render', () => {
  const c = structuredClone(content);
  c.research.gallery = { title: 'From the printer', images: [{ src: 'images/prints/a.jpg', alt: 'Build plate', caption: 'x' }] };
  c.background.photo = { src: 'images/profile/p.jpg', alt: 'At the printer' };
  assert.match(renderPage('research', c), /From the printer[\s\S]*images\/prints\/a\.jpg/);
  assert.match(renderPage('background', c), /class="prose with-photo"[\s\S]*alt="At the printer"/);
});
