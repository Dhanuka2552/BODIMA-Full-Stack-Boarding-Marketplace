# BODIMA read-only portfolio demo

## Local implementation

The proposed path is `/demo` on the existing private Render staging host. It is disabled by default. The normal frontend build produces the private application and then a separate Vite portfolio bundle under `frontend/dist/demo`. The portfolio entry has no authentication provider. Six fictional listings come from the static Phase 2 fixture module, without running a seed or querying the database. The seven approved photos are documented in [Phase 2](phase-2.md).

After the staging HTTPS and hostname checks, an opt-in handler accepts GET and HEAD for demo pages, bundled JavaScript, CSS, Poppins fonts, favicon and selected images only. It refuses writes and unknown paths. Browser connections and form submissions are disabled by CSP. Search and filtering stay in the browser. Do not enter real personal information in searches because query strings can appear in history or host logs.

The dedicated in-memory limit allows 120 requests per minute per client IP, including assets. It resets on restart and can affect users sharing an IP. It does not consume persistent staging counters. Private routes keep their existing gate and counters. The public health endpoint remains unchanged. The demo shares the free service's availability, cold starts, bandwidth and compute quota.

## Local checks

With locked dependencies installed and the existing isolated-test MongoDB service available on loopback, run from the repository root.

```sh
npm run build --prefix backend
npm run build --prefix frontend
npm run lint --prefix frontend
frontend/node_modules/.bin/eslint --config frontend/eslint.config.js backend/src
cd backend
node test/render.mjs
```

The Render simulation checks the disabled default and enabled demo, read-only responses, asset isolation, headers, limits, private APIs and existing staging behavior. Use synthetic fixtures only. Do not exercise throttle thresholds against Render.

## Approval and verification

1. Obtain approval for Git integration, deployment and the single staging setting `PUBLIC_PORTFOLIO_DEMO=true`. Keep Basic authentication, host checks and all existing credentials intact. Use the reviewed commit and existing free service. No new provider is required.
2. Confirm the release build generated both bundles. In a clean private browser without cached Basic credentials, open /demo. Verify no password prompt, fully loaded fonts and images, search, amenities, sorting, listing detail refresh and return. Confirm all application requests stay under /demo.
3. Confirm anonymous requests to / and /api/properties still receive 401, a POST to /demo receives 405, /demo/api/auth/me receives 404 and the HTML includes restrictive CSP, HSTS and noindex. Check authenticated readiness privately.
4. Only after successful live verification and URL approval, add the link to README.md. Verify the README on the branch recruiters will see. The private repository itself requires GitHub access.
5. If isolation fails, stop sharing the link. With operator approval disable the demo flag and restart, then verify that /demo challenges again. No data restoration is required.
