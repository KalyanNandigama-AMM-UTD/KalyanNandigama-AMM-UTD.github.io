# Research portfolio: Kalyan Nandigama

Static website (no build step) for GitHub Pages. All text, publications, skills and image lists live in `content.json`; the pages are drawn from it.

## Edit the site in your browser
1. Open `https://<your-username>.github.io/admin.html` (or `…/<repo>/admin.html` for a project repository).
2. Open **GitHub connection** and paste a *fine-grained personal access token*:
   GitHub → Settings → Developer settings → Fine-grained tokens → Generate. Repository access: **only this repository**. Permissions: **Contents: Read and write**. Choose an expiry date.
   The token stays in that browser tab only and is forgotten when you close the tab.
3. Edit any section. **+ Add** / **✕** / **↑ ↓** add, remove and reorder entries. Your edits are kept as a draft in this browser.
4. **Upload** next to an image slot picks a photo; big photos are shrunk to 1800 px automatically. Always fill in the *image description* (people using screen readers hear it).
5. **Preview draft** opens the site with your unpublished changes.
6. **Save to GitHub** uploads new images and the content; the live site updates in about a minute.

Uploaded images are only sent when you press **Save to GitHub**. If you close the editor before saving, upload them again.

Empty image slots show a labelled placeholder on the site, so the page always looks finished.

## Edit locally instead
```bash
python3 -m http.server 8000   # then open http://localhost:8000 and /admin.html
```
Use **Download content.json**, replace the file in this folder, copy any images into `images/`, then commit and push.

## Tests
`node --test tests` (Node 18+).

## Before you publish an image
Check unpublished results (manuscripts in preparation) with your advisor: anything on the site is public.
