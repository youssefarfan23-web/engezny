# Mandatory before every public-site deploy
1. Token scan (no ghp_/github_pat_/cfut_/cfat_ in src, test, admin, api). Security line in the report.
2. All screens: `L=ar D=1 node test/resp2.mjs` and `L=en D=0 node test/resp2.mjs` (9 sizes, 0 overflow). A change must look right on phone, tablet, desktop, both themes, both languages.
3. Auto-refresh with state: `node test/livestate.mjs` (local) must pass. After deploy: `node test/livereal.mjs` while a deploy happens (page reloads itself, keeps scroll, search text, filters).
4. Admin sync line in the report; deploy; `cmp` version.json; push to GitHub.
