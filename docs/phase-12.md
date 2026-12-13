# Phase 12 — Security hardening and final verification

## Scope and evidence

Work started from develop at e069bd3. The approved Emerald Green and White Premium Light design, Poppins, “Find your second home.”, hero typewriter, keyboard controls and responsive layouts are unchanged. The only frontend implementation change schedules communication polling while visible, refreshes on return, avoids overlapping requests and cleans up pending work on unmount.

**Manual testing — 15/15 categories passed as reported by the project owner.** The checklist below groups homepage, registration, authorization, uploads, moderation, owner operations, search, tenant profile, booking creation, conflicts, cancellation and occupancy, inquiries, messages, notifications, and accessibility and recovery. Browser and device results were not individually supplied.

The manual database and its independent restore contain zero bookings. Two additional registrations occurred after setup, while the 20 listings, single inquiry, 24 messages and two notifications retain their setup creation times. The original four bookings predate this environment. These records cannot establish which environment received the manual booking submissions or corroborate subsequent review transitions. No evidence establishes a reset or a data loss event.

In fresh isolated runs, a browser tenant submitted and cancelled a booking, then submitted another that the owner accepted. A fresh login displayed both outcomes. A separate MongoDB assertion verified both rows by tenant and property before fixture teardown. Eight concurrent duplicate submissions produced one creation and seven conflicts. Two overlapping acceptance attempts produced one success and one conflict. Adjacent bookings succeeded and acceptance left owner-managed occupancy unchanged. We could not reproduce a booking persistence defect. Retain the manual database and capture the environment, request results and record timestamps in any future manual retest.

## Security audit and fixes

| Area | Observation and verification |
| --- | --- |
| JWT and sessions | Tokens use HS256, fixed issuer and audience, a per-session identifier, and an eight-hour lifetime. Requests also require a matching unexpired MongoDB session and load the current user and role. Token validation now requires a finite expiration claim. The isolated suite checks normal, expired and missing-expiration tokens and logout persistence. |
| Passwords and login | Bcrypt cost 12, minimum 12 characters and bounded bcrypt input. Missing-user comparison uses a dummy hash. Tested matching and incorrect passwords, sanitized failure bodies and the login rate limit. |
| Authorization | Tested guest rejection, tenant/owner/admin role boundaries, owner listing and booking scope, tenant favorites and profile isolation, and private message and notification scope. |
| Input and output | Reviewed bounded JSON/multipart parsing, primitive and ObjectId validation, typed query construction, literal text rendering and filtered public projections. The regression covers malformed input and plain-text messages. Unexpected API errors return a generic message and log only the error type. |
| CORS and CSRF | Production now requires an explicit exact HTTPS origin allowlist. Development loopback defaults remain available. Credentialed requests use an exact origin and state-changing account requests also require the CSRF marker. Tested denied origins and existing CSRF paths. |
| Cookies and headers | Production uses Secure, HttpOnly and SameSite=Strict cookies. The API sets a restrictive CSP, frame denial, nosniff, no-referrer and production HSTS. Authenticated responses already disable caching. The frontend host needs a separate policy for its HTML and assets. |
| Uploads | Uploads allow JPEG, PNG and WebP. They verify decoded type, constrain pixels, limit six files to 4 MiB each, re-encode files and gate upload concurrency. The suite rejects unsupported, mismatched and oversized uploads, confirms failed requests leave the fixture directory empty and verifies public/private photo rules. |
| Dependencies and secrets | Both full npm audits reported zero known vulnerabilities. No dependency upgrades or lockfile edits were needed. The production configuration uses environment variables, and the example contains placeholders. |

### Remaining risks

| Severity | Risk and remediation |
| --- | --- |
| Medium | Rate limit counters are process-local. Express does not trust proxy forwarding by default, so requests behind a proxy may share the proxy's rate budget. Before production, implement and verify edge limits or configure an explicitly trusted topology and test multi-instance behavior. |
| Medium | Registration returns a distinct duplicate-email message. This can disclose account existence. Consider a uniform registration response with an account verification flow if the product adopts address verification. |
| Medium | Local uploads require a persistent private volume and coordinated backups. Multiple API instances need shared durable storage or a later storage design. |
| Medium | TLS termination, deploy-time frontend CSP, database authentication and restore procedures require target-environment verification. These checks have no production results in this phase. |
| Low | Local database cardinality is small. Deep offset pagination, public legacy unpaginated listing responses and larger notification inboxes need representative load measurements before selecting index or contract changes. |

See the [Express production security guidance](https://expressjs.com/en/advanced/best-practice-security/).

## Final automated checks — 13 December 2026

Both builds, both lint commands and both full dependency audits passed. The complete isolated suite passed in Chrome 159 and Edge 159, including deletion, history and teardown. Each run uses and retires only its own generated fixtures.

- Phases 1–3 and 7 cover health, deterministic demo fixtures, public details, search, filters, price sorting, pagination, validation and origin rules.
- Phases 4–6 cover registration, login and role boundaries, owner CRUD and photos, administrator review, property visibility and withheld private fields.
- Phase 8 covers profile normalization, deduplicated favorites, history order, session persistence and tenant isolation.
- Phase 9 covers booking creation, acceptance, rejection and cancellation, conflicting concurrent dates, adjacent dates, transition races, past dates and availability. Inquiry creation, reply races, private history and property deletion behavior are exercised.
- Phase 10 covers supported notification events, outbox recovery and deduplication, mark-read persistence, messages, polling, pagination, rate limits, participant isolation and user-facing retry.
- Phase 11 covers homepage layout at 1920, 1440, 1280, 768, 390 and 320 px, the hero image and search spacing, keyboard pause and resume, stable hero geometry, visible focus, reduced motion, mobile menu Escape, filtered search, route-only entry animation, persistent navigation and browser back/forward. The automated coverage checks the emerald headline against white. It does not establish site-wide accessibility conformance.
- Phase 12 adds production configuration, headers, cookies, token expiration, login throttling and rejected uploads. The backend tests use a new loopback MongoDB database with a random name per run and a temporary fixture upload directory. CI uses `--isolated` and skips the existing-database snapshot entirely.

Run from the repository root with Node 24 and a local MongoDB on port 27017. On Windows use `.cmd` for the backend ESLint executable and set `PHASE9_CHROME` if Chrome is installed outside the default path. The browser harness reserves IPv4 port 5173 during the run.

```sh
npm run lint --prefix frontend
frontend/node_modules/.bin/eslint --config frontend/eslint.config.js backend/src
npm run build --prefix frontend
npm run build --prefix backend
npm audit --prefix frontend
npm audit --prefix backend
cd backend
node test/phase-9.mjs --isolated --phase-10 --phase-12 --browser
```

## Backup, cleanup and recovery

An encrypted local snapshot covered five databases, 31 collections, 393 documents, 132 indexes and 27 upload files including validation samples. The local recovery utility stored raw BSON and index definitions, compressed the package and used AES-256-GCM with Windows user protection for the key. The archive was decrypted and restored into uniquely named databases and separate upload folders on an authenticated loopback instance. TTL processing was disabled on the verification instance to preserve the session snapshot. Counts, ordered BSON digests, individual document hashes, index definitions and SHA-256 file hashes matched. The verification instance was shut down cleanly and the restored fixtures were retained.

The manual server remained online. Repeated comparisons matched across the capture window. This was a local logical backup with no maintenance freeze. A pre-manual hash manifest was unavailable for the earlier interval.

Before approved cleanup the authenticated snapshot was rechecked. Each exact database, file and directory was checked against the private manifest again before removal. The three automated fixture databases contained 11, 141 and 156 documents respectively. Only those three databases, two generated WebP files and their two empty directories were removed. The private manifest retains the exact target names. The original and manual environments remained intact, including all accounts, bookings, uploads and manual validation samples. All 85 protected documents at verification time, 60 indexes and 25 files matched the backup.

### Rollback

1. Use the original Windows profile and trusted local recovery bundle outside Git. Check the SHA-256 file list and the separately recorded manifest digest. Protect the restored files and metadata as sensitive data.
2. Run `node stage1.cjs restore` in that private bundle with the compatible local MongoDB server and project dependencies. This creates another isolated restore. The full source comparison expects all five pre-cleanup databases and is inappropriate after cleanup.
3. Check the restoration report, collection and index definitions, document digests, file hashes and property references. Account for subsequent writes and session expiry. Stop on mismatches.
4. For an authorized recovery, pause affected writers, back up the current state and reconcile only the approved namespaces and files. Recheck authentication, listing visibility, booking availability and message access before reopening writes. The drill verified isolated restoration. In-place production rollback remains untested.

Keep the encrypted archive, recovery utility and verification report together. Recovery depends on the Windows profile. A separately recoverable offline copy and a production restore exercise are still needed.

## Image transfer error

A cancelled property image transfer reproduced the generic API log. Express reported ECONNABORTED through the sendFile callback. The socket can close before the response is marked destroyed. The handler now finishes quietly only for that error with a destroyed response or socket. Live connection errors, missing files and unrelated I/O errors still propagate. Callback tests cover both disconnect states and error paths. A local HTTP cancellation probe reached zero forwarded errors with a successful normal image download. The original incident had no request trace, so its exact cause remains unconfirmed.

## Performance and test limits

The final local runs used production assets, headless browsers, a 1440 px homepage, cache disabled and a small database. API samples used 25 loopback requests per endpoint. Timings are milliseconds.

| Browser | FCP | LCP | CLS | Long tasks | Health p50 / p95 | Listings p50 / p95 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Chrome 159 | 172 | 472 | 0.00084 | 0 | 0.6 / 1.0 | 2.2 / 2.8 |
| Edge 159 | 168 | 492 | 0.00084 | 0 | 0.6 / 0.8 | 2.4 / 3.3 |

These are individual lab measurements. No production traffic, real network conditions, physical phones, Firefox, Safari or assistive technology interoperability were verified. Responsive emulation and keyboard checks do not establish site-wide accessibility compliance.

## GitHub Actions and production checklist

The BODIMA CI workflow runs for pull requests and pushes targeting develop or main. It uses read-only repository contents, no persisted checkout credentials, Ubuntu 24.04, Node 24 and a MongoDB 8 service. It installs locked dependencies, audits both apps, runs both lints and builds and runs the full isolated suite with Chrome. Browser and Vite subprocesses receive an allowlist of environment variables. Check the PR's Actions run for hosted results. The workflow includes no deployment or automatic merge. Consider immutable action and container pins before production.

- Build frontend for the planned public API origin with `VITE_API_BASE_URL`. Configure the static host for client route fallback and appropriate headers and caching.
- Set `NODE_ENV=production`, `APP_ORIGINS`, `MONGODB_URI` and a unique `JWT_SECRET` of at least 32 random bytes represented as hex. Keep actual values in the runtime secret store. Set `HOST` and `PORT` to the platform binding. Development defaults remain `localhost:5000` for the API and `localhost:5173` for Vite.
- Terminate TLS before exposing the app. Keep frontend and API schemefully same-site for the Strict session cookie, avoid mixed content, and validate credentialed CORS, proxy trust and production rate limits on staging.
- Use a least-privilege MongoDB identity, TLS, restricted network access and the `bodima` database. Verify indexes during rollout and test backup restoration. Put `PROPERTY_UPLOAD_DIR` on durable storage accessible only to the API service and coordinate file and database restores.
- Build with `npm run build --prefix frontend` and `npm run build --prefix backend`. Serve frontend `dist/` and use the backend `start` command with runtime environment variables.
- Configure readiness through `/api/health` and verify 200 for connected MongoDB and 503 when disconnected. Route whitelisted structured operational logs to the host, suppress secrets and personal data, and alert on readiness, unexpected API errors and notification delivery failures.

See [GitHub Actions service containers](https://docs.github.com/en/actions/using-containerized-services/about-service-containers) and [GitHub Actions setup-node](https://github.com/actions/setup-node).

## Manual sign-off checklist

1. Use disposable accounts and a disposable test database. Register tenant and owner accounts, sign in and out, refresh the page, and confirm restricted routes redirect or deny access for the wrong role. Check messages after invalid login or registration.
2. Create a listing with a supported photo. Confirm wrong formats and oversized files fail without a partial listing, and verify an unrelated owner cannot edit it. As admin, reject and approve a submission. Check public availability and the original owner's edit/delete controls.
3. Filter, sort and paginate listings. Open a detail page, save and remove favorites, update the tenant profile, and confirm history and favorites across a fresh sign-in.
4. Submit booking requests as two tenants. Attempt repeats and overlapping acceptance, then test rejection, cancellation, adjacent dates and listing availability. Confirm acceptance leaves the owner's occupation control intact.
5. Send an inquiry and reply from the other account. Follow up in messages, load older messages, check unread counts after reload and verify another account cannot open the thread. Mark one and all notifications read. Hide and reopen the tab to check refresh.
6. In Chrome and Edge at 1920, 1440, 1280, 768, 390 and 320 px, inspect images, scrolling and overflow. Tab through navigation, search and forms, check focus and check that Escape dismisses the mobile menu. Repeat with a screen reader and at browser zoom.
7. Pause the hero using Enter and resume with Space. Confirm stable geometry and the full heading while paused. Enable reduced motion and repeat route navigation. Try direct links, refresh, back/forward and search-only URL changes.
8. Compare an expected failure and retry against a normal browsing session. Review console and request errors, then record findings with browser version and viewport. Repeat on Firefox, Safari and physical devices before declaring cross-browser sign-off.

## සිංහල සාරාංශය

ව්‍යාපෘති හිමිකරු අතින් සිදු කළ පරීක්ෂණ කාණ්ඩ 15 ම සමත් වූ බව තහවුරු කළේය. එහෙත් අතින් පරීක්ෂා කිරීමට වෙන් කළ දත්ත සමුදායේ සහ එහි ප්‍රතිසාධනය කළ පිටපතේ වෙන්කිරීම් වාර්තා නොතිබුණි. එම නිසා අදාළ ඉල්ලීම් යොමු කළ පරිසරය හෝ එදා සිදු වූ දේ නිශ්චිතව තහවුරු කළ නොහැක. මෙම දත්ත සමුදාය තවදුරටත් සුරක්ෂිතව තබා ඇත.

වෙනම පරීක්ෂණ පරිසරයක බ්‍රවුසරය හරහා වෙන්කිරීමක් අවලංගු කර තවත් වෙන්කිරීමක් හිමිකරු විසින් පිළිගන්නා ලදී. නැවත පිවිසීමෙන් පසුවත් එම ප්‍රතිඵල දෙකම දිස් වූ අතර MongoDB තුළ අදාළ වාර්තා දෙකම තහවුරු විය. එකම දින සඳහා එකවර ඉදිරිපත් වූ ගැටෙන ඉල්ලීම් දෙකෙන් එකක් පමණක් පිළිගැනීමට හැකි විය. දේපළ භාවිතයේ තිබේද යන්න පාලනය කිරීමේ බලය හිමිකරු සතුව පවතී.

පිවිසුම් සැසිවල කල් ඉකුත්වීම, භූමිකාව අනුව ප්‍රවේශය, ගොනු වර්ග හා ප්‍රමාණ, අවසර ලත් HTTPS මූලාශ්‍ර සහ API ආරක්ෂක ශීර්ෂ පරීක්ෂා කරන ලදී. ඡායාරූපයක් බාගැනීම අතරතුර සම්බන්ධතාවය වැසුණු විට සාමාන්‍ය සේවාදායක දෝෂයක් ලෙස සටහන් වීම නිවැරදි කරන ලදී. සත්‍ය ගොනු කියවීමේ දෝෂ තවමත් වාර්තා කෙරේ. මුල් සිදුවීමට අදාළ ඉල්ලීමේ විස්තර නොතිබූ නිසා එහි හේතුව නිශ්චිතව හඳුනාගත නොහැක.

දත්ත සමුදා පහක ලේඛන 393 ක්, දර්ශක 132 ක් සහ ගොනු 27 ක් සංකේතනය කළ උපස්ථයකට ඇතුළත් කර වෙනම පරිසරයක ප්‍රතිසාධනය කරන ලදී. SHA-256 අගයන් සහ දර්ශක සැසඳීමෙන් පසු අනුමත ස්වයංක්‍රීය පරීක්ෂණ දත්ත සමුදා තුන සහ ඒවාට අදාළ ඡායාරූප දෙක හා හිස් ෆෝල්ඩර දෙක පමණක් ඉවත් කරන ලදී. මුල් දත්ත සහ අතින් පරීක්ෂා කළ පරිසරයේ දත්ත උපස්ථය සමඟ ගැළපුණි. උපස්ථය නැවත විවෘත කිරීමට එය නිර්මාණය කළ Windows පරිශීලක පැතිකඩ අවශ්‍ය වේ.

ඉදිරිපස සහ පසුපස යෙදුම් ගොඩනැගීම, කේත පරීක්ෂණ සහ npm විගණන සාර්ථක විය. Chrome සහ Edge මත තිර පළල හයක්, යතුරුපුවරු පාලනය, චලනය අඩු කිරීමේ සැකසුම, පණිවිඩ සහ දැනුම්දීම් පරීක්ෂා කරන ලදී. අනුමත කොළ සහ සුදු වර්ණ සැලසුම සහ Poppins අකුරු රටාව එලෙසම පවතී. Firefox, Safari, සැබෑ ජංගම උපාංග, තිර කියවනය, අධික පරිශීලක බර සහ සජීවී සේවා පරිසරය සඳහා වෙනම පරීක්ෂණ අවශ්‍ය වේ. GitHub Actions මගින් පරීක්ෂණ ධාවනය කෙරේ. මෙම අදියරට සජීවී සේවාවක් ලෙස යෙදුම ප්‍රකාශයට පත් කිරීම ඇතුළත් නොවේ.
