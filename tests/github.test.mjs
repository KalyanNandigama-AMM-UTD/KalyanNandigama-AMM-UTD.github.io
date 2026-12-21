import { test } from 'node:test';
import assert from 'node:assert/strict';
import { slugifyFilename, putFile, toBase64Utf8 } from '../js/github.js';

test('slugifyFilename', () => {
  assert.equal(slugifyFilename('My LPBF Print.PNG'), 'my-lpbf-print.png');
  assert.equal(slugifyFilename('  ../a b__c.JPEG '), 'a-b-c.jpeg');
  assert.equal(slugifyFilename('.png'), 'image.png');
});

test('toBase64Utf8 handles non-ascii', () => {
  assert.equal(Buffer.from(toBase64Utf8('µm – °C'), 'base64').toString('utf8'), 'µm – °C');
});

function mockFetch(responses) {
  const calls = [];
  const f = async (url, opts = {}) => {
    calls.push({ url, method: opts.method || 'GET', body: opts.body ? JSON.parse(opts.body) : null });
    const r = responses.shift();
    return { ok: r.status < 300, status: r.status, json: async () => r.body ?? {} };
  };
  f.calls = calls;
  return f;
}

const base = { owner: 'o', repo: 'r', path: 'content.json', contentB64: 'e30=', message: 'm', token: 't' };

test('putFile sends sha of existing file', async () => {
  const fetch = mockFetch([{ status: 200, body: { sha: 'abc' } }, { status: 200, body: { content: { sha: 'new' } } }]);
  await putFile({ ...base, fetch });
  assert.equal(fetch.calls[1].method, 'PUT');
  assert.equal(fetch.calls[1].body.sha, 'abc');
});

test('putFile creates new file without sha on 404', async () => {
  const fetch = mockFetch([{ status: 404 }, { status: 201, body: {} }]);
  await putFile({ ...base, fetch });
  assert.equal(fetch.calls[1].body.sha, undefined);
});

test('putFile retries once on 409 with refreshed sha', async () => {
  const fetch = mockFetch([{ status: 200, body: { sha: 'a' } }, { status: 409 }, { status: 200, body: { sha: 'b' } }, { status: 200, body: {} }]);
  await putFile({ ...base, fetch });
  assert.equal(fetch.calls.length, 4);
  assert.equal(fetch.calls[3].body.sha, 'b');
});

test('putFile 401 -> Token rejected', async () => {
  const fetch = mockFetch([{ status: 401 }]);
  await assert.rejects(putFile({ ...base, fetch }), /Token rejected/);
});
