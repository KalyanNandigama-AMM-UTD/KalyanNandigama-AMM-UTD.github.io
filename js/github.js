// Minimal GitHub Contents API client for the admin editor. The token lives in sessionStorage only.

export function slugifyFilename(name) {
  const s = String(name || '').trim().toLowerCase();
  const dot = s.lastIndexOf('.');
  const ext = dot >= 0 ? s.slice(dot + 1).replace(/[^a-z0-9]/g, '') : '';
  const stem = (dot >= 0 ? s.slice(0, dot) : s).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'image';
  return ext ? `${stem}.${ext}` : stem;
}

export function toBase64Utf8(text) {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

function errorFor(status) {
  if (status === 401) return new Error('Token rejected: check it is valid and not expired.');
  if (status === 403) return new Error('Permission denied: the token needs Contents read/write on this repository.');
  if (status === 404) return new Error('Repository not found: check owner and repository name, and that the token can access it.');
  return new Error(`GitHub error ${status}`);
}

/** Create or update one file. Retries once with a fresh sha if the file changed meanwhile (409/422). */
export async function putFile({ owner, repo, path, contentB64, message, token, branch = 'main', fetch = globalThis.fetch }) {
  const url = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${path.split('/').map(encodeURIComponent).join('/')}`;
  const headers = { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' };
  const getSha = async () => {
    const r = await fetch(`${url}?ref=${encodeURIComponent(branch)}`, { headers, cache: 'no-store' });
    if (r.status === 404) return undefined;
    if (!r.ok) throw errorFor(r.status);
    return (await r.json()).sha;
  };
  for (let attempt = 0; attempt < 2; attempt++) {
    const sha = await getSha();
    const body = { message, content: contentB64, branch };
    if (sha) body.sha = sha;
    const r = await fetch(url, { method: 'PUT', headers, body: JSON.stringify(body) });
    if (r.ok) return r.json();
    if ((r.status === 409 || r.status === 422) && attempt === 0) continue;
    throw errorFor(r.status);
  }
  throw new Error('GitHub save conflicted twice; reload and try again.');
}
