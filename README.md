# Engezny (إنجزني)

Three folders:
- `site/`  the public site (React + esbuild). Build: `cd site && npm install && node build.mjs` then deploy `dist/` to Cloudflare Pages project `engezny`.
- `admin/` the admin panel (plain HTML/JS). Copy `index.html search.js catalog.json` into `admin/dist/` and deploy to Pages project `engezny-admin`.
- `api/`   the Cloudflare Worker + D1 database (`schema.sql`). Deploy: `cd api && npx wrangler deploy`.

Secrets are NOT in this repo. The Worker needs these set in Cloudflare (`npx wrangler secret put NAME`):
`SESSION_SECRET`, `ADMIN_KEY`. The admin account name and URLs are plain vars in `api/wrangler.jsonc`.
The accounts backend is `site/backend/Code.gs` (Google Apps Script).

Tests (puppeteer, need Chrome): `site/test/*.mjs`, for example `node test/e2e.mjs` after `node build.mjs`.
