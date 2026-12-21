import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveRoute } from '../js/route.js';

test('resolveRoute', () => {
  assert.deepEqual(resolveRoute('#research'), { page: 'research', anchor: '' });
  assert.deepEqual(resolveRoute('#research/fgm'), { page: 'research', anchor: 'fgm' });
  assert.deepEqual(resolveRoute('#foo'), { page: 'home', anchor: '' });
  assert.deepEqual(resolveRoute(''), { page: 'home', anchor: '' });
  assert.deepEqual(resolveRoute('#main'), { page: 'home', anchor: '' });
});

test('resolveRoute decodes and survives bad escapes', () => {
  assert.deepEqual(resolveRoute('#research/my%20id'), { page: 'research', anchor: 'my id' });
  assert.deepEqual(resolveRoute('#research/%E0'), { page: 'research', anchor: '%E0' });
});
