# Interactive BODIMA portfolio

Open /demo and choose a role from Log in or Sign up. Try saving a listing, asking a question and sending a booking. Use Switch role to respond as the owner. Submit a new listing, then switch to Administrator to review it. An approved, available listing becomes searchable. Reset Demo starts a fresh scenario.

## Architecture and boundaries

The frontend build emits the private application and a second Vite portfolio build under frontend/dist/demo. The demo mounts Site, AuthProvider and BrowserRouter with /demo as its basename. Both builds use the same page components, navigation, Poppins, styles, search controls, dashboards, forms and transitions.

In portfolio mode, the account, owner and administrator transports dispatch to frontend/src/data/simulation.ts. Search and details read the same in-memory rooms through frontend/src/data/demo.ts. The six published rooms and approved local photos come from the Phase 2 constants. The scenario adds a pending listing, fictional participants, a booking, an inquiry, notifications and a support case. Legacy listing URLs still work.

Each document owns its scenario. Role changes and logout retain changes for the walkthrough. A new tab, refresh or reset starts over. There is no browser storage, database, upload, token, session cookie issuance or administrator grant. Authentication and registration select preset identities. Suspension blocks a fictional identity until restored. Credential recovery, security settings and profile editing are omitted. Listing forms use a sample photo. Dates, moderation, reports and messages simulate a single household of users without server validation, concurrent transactions or real delivery. Use fictional text only. URLs can appear in history and server logs.

The existing PUBLIC_PORTFOLIO_DEMO flag defaults off. After HTTPS and host checks the terminal Express handler allows only GET and HEAD for explicit pages, constrained ID routes, selected images and build assets. Unknown paths and writes fail. CSP blocks connections and form submission. The dedicated limit remains 120 requests per minute per IP including assets. Shared IPs and cold starts can affect availability. Private routes retain the staging gate.

## Local evidence

On Windows with Node 24, Chrome 159 and disposable loopback MongoDB databases, both builds, frontend and backend lint and both dependency audits passed. The audits reported zero vulnerabilities. No dependency changes were needed.

- backend/test/portfolio-browser.mjs exercised the portfolio build through mountPortfolio at 1440, 768 and 390 pixels. Checks covered horizontal overflow, rent and location filters, favorites, login and registration selectors, booking acceptance, rejection and cancellation, inquiry replies, messaging, notification reads, creation, occupancy editing, approval, suspension and restoration, reporting, resolution, reset and same-server request paths.
- backend/test/render.mjs checked host and protocol denial, CSP, demo methods, asset and route restrictions, no session cookie or persistent counter writes, bundle exclusions and anonymous private API challenges.
- The isolated Phase 9, 10 and 12 suite exercised the original API and browser flows including account isolation, uploads, moderation, bookings, communication, mobile navigation and animations. Production separation, account recovery, support and diagnostics checks also passed.

Reproduce from the repository root after installing locked dependencies and starting local test MongoDB. Set PHASE9_CHROME to the Chrome executable outside the default Windows installation.

~~~sh
npm run build --prefix backend
npm run build --prefix frontend
npm run lint --prefix frontend
frontend/node_modules/.bin/eslint --config frontend/eslint.config.js backend/src
cd backend
node test/render.mjs
node test/portfolio-browser.mjs
node test/phase-9.mjs --isolated --phase-10 --phase-12 --browser
~~~

## Release checklist

Local checks do not verify the live host. After CI and separate release approval, deploy the reviewed revision to existing staging with the gate intact. In a clean browser verify all three roles, reset, demo-only requests, assets and direct detail links. Check that anonymous / and /api/properties still challenge, /demo/api/auth/me returns 404 and POST /demo returns 405. Verify readiness privately. Avoid live throttle testing. If isolation fails, stop sharing and seek approval to roll back or disable the demo flag. Public launch requires separate approval.
