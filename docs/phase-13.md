# Phase 13 — Production deployment preparation

## Private Render staging — 18 December 2026

### Final staging assessment

This section supersedes the dated investigation notes below. The release target is private, low-volume staging. Phase 14 requires separate approval. GitHub is the record of the final documentation SHA, PR checks and merge commit. A documentation-only merge does not change Render.

| Checkpoint | Result |
|---|---|
| Architecture | One Singapore Render Free service terminates TLS and serves the built React app and Express API on one origin. Atlas M0 holds application data and counters. Cloudinary holds authenticated WebP originals. No durable uploads depend on Render disk. |
| History | `a02cfd8` local preparation, `65f7a06` prerequisites, `1f2138f` Render adaptation, `4dcfb86` startup diagnostics, `626586e` header fix and rollback baseline, `0f1d141` recovery record, `acb5c21` deployed persistent limits. |
| Security | PASS for the Basic challenge, authenticated origin denial, baseline CSP/HSTS, tenant and owner access boundaries, and live limiter enforcement, restart persistence and expiry. The mixed-case spelling of the assigned host also yielded 401. Render did not expose the distinct pre-authentication host 403. Keep the local guard test and avoid probing unrelated domains. |
| Data and recovery | PASS for the original inventory, both original image hashes, encrypted archive authentication, prior offline restore, one isolated Cloudinary re-import and offline rollback compatibility. See qualifications below. |
| Quality | Both final builds, both lint checks, both npm audits (zero reported vulnerabilities) and whitespace review passed. Reviewed deployment configuration, new dependencies, server changes, tests and tracked documentation for unintended changes and secrets. Reused the earlier application, isolation, mobile 8/8 and restart 8/8 evidence. No application or UI change was needed in this review. |
| Integration | Require a successful GitHub PR workflow for the exact feature head before merging to develop. Confirm the merged tree and check the develop workflow. Leave main, the deployed revision and automatic deployment settings unchanged. |

#### Live data reconciliation

The owner login handler validates JSON, email syntax and password length before authentication. A wrong password normally gives 401. The old 400 is consistent with validation failure. Its exact cause cannot be recovered without the original input, which was not retained. A validated owner login and listing returned 200 and logout returned 204. The first owner view held the published property. Its private owner image route returned 200 with no-store and the archived SHA-256. The pending image gave 401 without an application session, 404 via the public route and 404 for the other owner. The earlier successful pending creator read remains the positive evidence for that specific account.

Read-only comparison against the authenticated Step 42 snapshot found **14/14 original BSON documents identical**. Live counts were six users (the five originals plus the disposable quota tenant), two properties, one booking, one inquiry, five notifications, zero messages and zero sessions at inspection. The original seven collections still had 30 indexes in total. Three volatile rate counters were present with two indexes including the zero-second TTL on expiresAt. No original record was rewritten or removed.

#### Atlas budget and one dashboard checklist

Staging database stats showed 5,519 logical data bytes and 1,003,520 index bytes. The sum is about 0.96 MiB. This database alone leaves ample room for the estimated 56 MiB maximum counter allocation described below. Actual cluster-wide headroom depends on all databases. The 32-request admission burst and 10/s refill are per process. At steady saturation, increments and successful refunds can approach 20 writes/s before business queries, retries and TTL work. Expired rows can linger. Logical expiry does not depend on the cleanup schedule.

**Conditional pass for supervised staging.** No production load claim. In Atlas select the staging cluster → [Metrics](https://www.mongodb.com/docs/atlas/monitor-cluster-metrics/). Record the following together after deployments and review daily. These are proposed warning levels, not configured alerts. The database account provided no cluster time series.

1. Check Logical Size across all databases against [M0 limits](https://www.mongodb.com/docs/atlas/reference/free-shared-limitations/). Investigate at 70% of 0.5 GB or less than 60 MB free.
2. Record peak Connections and Opscounter. Investigate at 350 of 500 connections or a sustained 70 of 100 operations/s over five minutes.
3. Inspect Network in both directions. Review rolling seven-day transfer totals where available. Investigate at 7 GB of 10 GB in either direction. Do not treat an instantaneous rate as a seven-day total.
4. Correlate spikes with Render latency, 429/503 responses and TTL backlog. At 85% utilization, throttling or repeated 503s, pause expansion, reduce polling and investigate. Reassess capacity and global admission before adding processes. Any paid capacity requires separate approval.

Incremental infrastructure purchased during this work was USD 0. Free-tier sleep, compute, egress, image transformations and storage quotas still apply. This is not a future cost guarantee.

#### Recoverability and residual risk

- The 351,506-byte archive matched the Step 42 SHA-256 and sidecar. AES-GCM authentication succeeded. Both archived originals matched live signed downloads. One original was uploaded under a fresh authenticated recovery ID with overwrite disabled, downloaded, hash-checked, decoded and removed. No existing asset was replaced. This checks re-import, leaving provider-managed version history, restoration of the original ID and bulk recovery untested.
- The seven durable collection layouts are unchanged. The extra QA identity is disposable. No replacement archive was required. Counters are deliberately transient. Production startup creates their TTL index alongside MongoDB's default unique ID index. Restoring without counters resets quota history. Keep access restricted through a full prior window after disaster recovery. The saved exporter expects exactly seven collections. Before the next export, adapt a separate reviewed copy to allow only the additional rate_counters collection, exclude its rows, verify both index definitions and reject other unexpected collections. Preserve the original utility and exercise the revised export offline before relying on it.
- **Off-device procedure.** Copy the encrypted archive and checksum to a separate operator-controlled encrypted drive under a new versioned name. Compare the destination SHA-256 with the recorded hash, keep the passphrase separately, disconnect the drive and record custody and date. Authenticate and restore from the copy in an empty isolated database with no outbound provider writes. Check counts, indexes, links and image hashes before accepting the copy. No off-device copy was claimed.
- **Rollback drill.** Built the archived `626586e` backend against the unchanged dependency set and frontend, ran its Render fixture on loopback with mocked Cloudinary and a disposable database containing a live counter and TTL index. Session, access, image and header tests passed and the counter and both indexes survived unchanged. No live rollback was performed. The previous release loses shared limits. The approved rollback procedure below still applies.
- **High severity before public use.** Establish an independent recovery copy, scheduled backup coverage for the new collection layout, recovery objectives, sustained capacity evidence, monitoring ownership and a reviewed production access model. These gaps preclude public release. **Medium staging risks** include quota collisions, a shared admission budget, free-tier cold starts, unmeasured cluster peaks and the unobserved pre-gate rejection. Keep one private instance with synthetic data. Escalate any evidence of data loss, unauthorized access, failed CI or broken enforcement before integration.

**Phase 14 prerequisites** include verified develop integration, a clean synchronized checkout, an unchanged main branch and separate scope approval. Carry the dashboard and recovery actions forward before expanding use.

**සිංහල සාරාංශය** — මුල් ලේඛන 14 ම උපස්ථයට ගැළපුණි. අලුතින් තිබුණේ පරීක්ෂණ ගිණුම පමණි. ඡායාරූප දෙකේම SHA-256 අගයන් තහවුරු විය. වෙනම ඡායාරූප පිටපතක් ප්‍රතිසාධනය කර පරීක්ෂා කළ පසු එම පිටපත ඉවත් කළෙමු. පෙර අනුවාදය වෙනම පරිසරයක පරීක්ෂා කළෙමු. Atlas භාවිතයේ උපරිම අගයන් සහ වෙනත් උපාංගයක උපස්ථ පිටපත තවම තහවුරු කළ යුතුය. මහජන විවෘත කිරීමක් සිදු කර නැත. 14 වැනි අදියරට වෙනම අනුමැතිය අවශ්‍යය.

### Live tenant quota verification after Step 45.2

On 18 December 2026, one normal registration returned 201 for disposable tenant `phase13-d976425b-385f-4e66-bfac-35fdcb219f2d` on Bodima-staging. No existing account was used for quota testing. The synthetic record remains on staging. The test generated a random password in memory and exercised only the account-specific profile limit. Bodyless PATCH requests fail validation before any profile update. No shared IP quota was exhausted.

| Time (UTC) | Observation |
|---|---|
| 12:50:08–12:50:12 | Attempts 1 and 2 returned 415 with 9 then 8 remaining in a 900-second window. |
| 12:55:36–12:55:41 | Operator confirmed the same-commit restart on `acb5c21`. Readiness returned 200. Attempt 3 returned 415 with 7 remaining and 568 seconds to the original reset. |
| 12:56:03–12:56:06 | Attempt 10 returned 415 with zero remaining. Attempt 11 returned 429 with Retry-After 543 seconds. Only nine attempts occurred after restart, so a fresh in-memory quota alone could not explain this denial. |
| 13:05:16 | The single probe after natural expiry returned 415 with 9 remaining and a fresh 900-second window. Logout returned 204. |

**PASS — live enforcement, restart persistence and logical expiry.** This is HTTP evidence for the deployed tenant profile policy. Physical TTL deletion was verified locally in Step 43. The subsequent live index and database size checks are recorded in the final assessment above.

**සිංහල සාරාංශය** — වෙනම පරීක්ෂණ ගිණුමක ඉල්ලීම් සීමාව සේවාව නැවත ආරම්භ කළ පසුවත් පැවතුණි. 11 වැනි ඉල්ලීමට 429 ලැබුණි. මිනිත්තු 15 අවසන් වූ පසු නව කාල සීමාවක් ආරම්භ වී තිබුණු අතර ගිණුමෙන් සාර්ථකව ඉවත් විය. පරීක්ෂණ ගිණුම තවමත් පරීක්ෂණ පරිසරයේ පවතී.

### Step 45.2 — post-deployment verification

The operator confirmed manual deployment of `acb5c21d6773ecc1851de3831268e27e78ce7651` to Bodima-staging (`srv-dchuhaks728c7383q8p0`) at 18:02:46 GMT+05:30 on 18 December 2026. Both builds passed, both npm audits reported zero vulnerabilities, MongoDB connected, indexes initialized, the API listened on 0.0.0.0:10000 and Render reported Live. In this revision the startup log follows the production counter TTL index check. Local HEAD matched this SHA on a clean feature/production-deployment branch. The previous stable revision was `626586e`.

At 12:35:05 UTC GET /api/health returned 200 with `{"status":"ok"}`. At 12:35:06 UTC anonymous GET / returned 401 with the BODIMA staging Basic challenge. An explicit default HTTPS port on the same host also yielded 401 at 12:35:22 UTC. All three carried HSTS `max-age=31536000`, CSP `default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'` and noindex/nofollow. These requests did not exercise the pre-authentication host rejection.

**BODIMA-S13-01 — live early origin rejection passed.** The first credential entry received 401. After successful gate authentication, a read-only GET /api/properties with Origin https://example.invalid returned 403 at 12:40:56 UTC with the expected origin denial, the same CSP and HSTS, and no Access-Control-Allow-Origin. This exercises the early origin middleware before the route handler. The separate pre-gate host/protocol denial remains locally verified only. GET /api/ready and GET /api/properties both returned 200. One public listing was visible and its 255,760-byte Cloudinary WebP decoded.

**Partial data verification.** At 12:44 UTC tenant login returned 200. Read-only history and notification requests returned 200 with one booking, one inquiry and two tenant notifications. Logout returned 204. The owner login request returned 400, leaving the private image and owner view unverified. Direct Atlas inspection yielded no inventory or metrics. The Step 42 totals remain historical evidence only. No application records or uploads were edited. Normal authentication creates transient sessions and rate counters.

**Initial limiter check at Step 45.2.** The successful tenant login and earlier gate challenges exercised production limiter paths without a store error. The tenant had existing records and the terminal did not confirm an idle, disposable test account. No quota exhaustion, expiration probe or restart was attempted in that session. See the subsequent disposable tenant results above.

For a later isolated check, use an idle, dedicated disposable tenant and a fresh profile quota. A bodyless PATCH /api/auth/tenant/profile with the normal authenticated session, same-origin Origin and X-Bodima-CSRF 1 should return 415 before any profile write, with 9 remaining. Stop on any other result. Only then have the operator confirm the current SHA and use [Manual Deploy → Restart service](https://render.com/docs/deploys#restarting-a-service) on Bodima-staging. Wait for Live and operator confirmation. Within the same 15-minute window verify the next request leaves 8 with the original reset deadline. Space requests out, stop at the first 429 (expected attempt 11), then make one check after Retry-After for a fresh 415 with 9 remaining. Log out. Do not exercise shared IP limits.

**Atlas M0 capacity unverified.** In Atlas select the staging project and cluster, then [Metrics](https://www.mongodb.com/docs/atlas/monitor-cluster-metrics/). Inspect logical size including indexes, peak operations/s, connections and network traffic over the last seven days. Compare against the Step 43 budget below, including 60 MB storage headroom. Check available transfer usage in the dashboard and leave missing metrics unverified. Use existing read access only. Compare staging collection counts against Step 42 separately from transient sessions and counters.

**සිංහල සාරාංශය** — නව අනුවාදය යෙදවූ බව ක්‍රියාකරු තහවුරු කළේය. සෞඛ්‍ය පරීක්ෂාව, 401 සහ අනවසර මූලාශ්‍රයකට ලැබුණු 403 ප්‍රතිචාරවල ආරක්ෂක ශීර්ෂ නිවැරදියි. ප්‍රසිද්ධ දැන්වීමේ ඡායාරූපය, එක් වෙන්කිරීමක්, එක් විමසීමක් සහ දැනුම්දීම් දෙකක් තහවුරු විය. හිමිකරුගේ දත්ත, Atlas ධාරිතාව සහ නැවත ආරම්භයෙන් පසු සජීවී ඉල්ලීම් සීමා තවම තහවුරු කර නැත.

### Steps 43–44 — persistent rate limiting and GitHub checkpoint

**PASS locally and on the live challenge. BLOCKED distinct live 403 verification.** Verified clean `feature/production-deployment` at `0f1d141` against GitHub before editing. The deployed baseline remains `626586e`. No deployment or changes to staging data. Phase 14 and launch remain pending.

#### Conditional Atlas M0 capacity and controls

The [Atlas Free limits](https://www.mongodb.com/docs/atlas/reference/free-shared-limitations/) include 0.5 GB for data and indexes, 100 operations/s and 10 GB each direction per rolling seven days. The Step 42 inventory below supports a low-volume single-instance trial on existing M0. No additional service, credentials, database role or pool is needed. Live cluster-wide headroom was not measured. Before deployment check Atlas usage, reserve at least 60 MB for counters and indexes and confirm traffic headroom. At 2 KB per exchange, even 10/s sustained would transfer about 12 GB in a week. Monitor bytes, throttling, latency, 429s and 503s. Pause rollout if headroom is insufficient.

Production keeps each existing memory check first and adds one atomic MongoDB update per admitted attempt for failed staging challenges, login, registration, profile changes, property changes, booking/inquiry mutations and message sends. Existing IP grouping, account keys, thresholds and windows remain. Successful login refunds match the exact expiry and fail conservatively. Development stays memory-only.

- `rate_counters` holds only a scoped slot, saturated count and expiry. A domain-separated HMAC-SHA256 with the existing JWT secret maps each key into 16,384 slots per policy. Seven policies cap storage at 114,688 documents even if cleanup stalls. Allowing 512 bytes per document including indexes gives 56 MiB as a planning estimate. Collisions share quota and can cause false denials. Key rotation changes mappings. Local windows can extend denials after restarts.
- MongoDB server time resets expired windows inside the update. The [TTL index](https://www.mongodb.com/docs/manual/core/index-ttl/) removes stale rows asynchronously. Index failure stops startup. A per-process bucket allows 32 initial attempts and refills at 10/s plus at most one refund per successful login. This bounds admission, not all application traffic or TTL work. Distributed traffic can exhaust this shared budget. Database errors, two-second operation timeouts or exhausted admission return 503 with Retry-After. Quota violations return 429.

#### Evidence and open checks

Both builds, frontend lint and backend ESLint passed. From backend, `node test/limits.mjs` used a unique loopback database and removed it. Eight concurrent requests through two independent memory limiters yielded four admissions and four 429s. A fresh Node process still returned 429. Verified stored fields, saturation, expired window reuse, login refund, disconnected 503, reconnect and physical TTL deletion. `node test/database-diagnostics.mjs` passed after moving counter initialization after existing model checks. `node test/render.mjs` passed proxy, challenge, throttle, early header, CSRF, session, owner isolation and simulated image checks. Reused prior backup, mobile, restart and regression evidence.

**BODIMA-S13-01 — partial live verification, 18 December 2026.** Exactly two anonymous HTTPS GET requests to https://bodima-staging.onrender.com/ returned 401 with `WWW-Authenticate: Basic realm="BODIMA staging"`. At 12:26:11 UTC the normal forwarded protocol was https. At 12:26:12 UTC the client supplied X-Forwarded-Proto http over HTTPS to exercise early rejection. Both responses carried HSTS `max-age=31536000` and CSP `default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'`. The challenge passed. The second probe also reached the challenge, so the distinct Express 403 remains verified only locally. No further requests were made.

#### Rollback verification plan — approval required

1. Confirm auto-deploy is off, record the current release, health, headers and read-only synthetic record and image checks. Check that recovery tooling treats the new volatile collection separately from the seven business collections. Preserve the existing encrypted archive.
2. On startup failures, unexpected denials or sustained database pressure, stop rollout. With approval restore only the previous Render application revision `626586e` with unchanged environment and database. Leave counters and TTL intact. Previous code ignores them and loses shared protection.
3. Repeat health, challenge, header, session, read-only record and private image checks against the baseline. Inspect sanitized errors. Keep staging private and halt on mismatch. Never restore over live data to address an application fault.

Offline WebP recovery does not prove Cloudinary backup retention, version recovery, authenticated re-upload, asset identifiers or signed delivery. Provider-side recovery remains untested. With separate approval use an isolated namespace and disposable database, prevent overwrites, map recovered identifiers, compare bytes and verify authorized delivery and anonymous denial. Keep the single-device archive risk open.

**සිංහල සාරාංශය** — දේශීය පරීක්ෂණවලදී සේවාව නැවත ආරම්භ කළත් ඉල්ලීම් සීමා රැකුණි. කල් ඉකුත් වූ ගණක ඉවත් විය. දත්ත සමුදාය අක්‍රිය වූ විට ඉල්ලීම් ආරක්ෂිතව නතර විය. සජීවී 401 ප්‍රතිචාර දෙකෙහිම CSP සහ HSTS තහවුරු විය. 403 ප්‍රතිචාරය තහවුරු වූයේ දේශීයව පමණි. යෙදවීමක් සිදු කළේ නැත.

### Recovery checkpoint — 626586e

**PASS — encrypted export and isolated offline recovery.** Both staging inventories matched across reads. The 351,506-byte AES-256-GCM archive passed SHA-256 readback and authentication. Archive SHA-256 is `2fe8b125613f2b01a4442cdbca6ca98ffbdafbacbc1fe9e1fba74f7c84a92e91`. The first relationship check used an incorrect role literal. After correcting the private verification utility to match `property_owner`, a fresh offline restore using the saved passphrase exited 0. No source records were changed.

| Collection | Matching documents | Matching indexes |
|---|---:|---:|
| auth_sessions | 0 | 3 |
| bookings | 1 | 6 |
| inquiries | 1 | 4 |
| messages | 0 | 4 |
| notifications | 5 | 3 |
| properties | 2 | 8 |
| users | 5 | 2 |
| Total | 14 | 30 |

All 15 checked references resolved. Both authenticated originals (255,840 bytes combined) matched the property references, passed SHA-256 comparison and decoded as WebP from isolated files. The temporary database and scratch files were removed. Empty collections verified structure only. The archive remains on one operator device. Off-device recovery, provider re-import and live rollback were not exercised.

**සිංහල සාරාංශය** — සංකේතනය කළ උපස්ථයෙන් වෙනම පරිසරයකට දත්ත සාර්ථකව ප්‍රතිසාධනය කළෙමු. ලේඛන 14, දර්ශක 30, සම්බන්ධතා 15 සහ ඡායාරූප දෙකම තහවුරු විය. මුල් දත්ත වෙනස් කළේ නැත. වෙනත් උපාංගයක උපස්ථ පිටපතක් තැබීම තවමත් අවශ්‍ය වේ.

Operator confirmed deployment, mobile checks 8/8 and restart persistence 8/8. A fresh HTTPS GET of `/api/health` returned 200, HSTS `max-age=31536000` and CSP `default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'`. This supersedes the earlier health finding only. Verify the challenge and early errors separately before closing BODIMA-S13-01.

The operator confirmed successful Atlas connection and index initialization, 12/12 functionality checks, 9/9 role checks and 3/3 session invalidation checks. Phase 13 remains active. Phase 14 and public launch are pending.

### BODIMA-S13-01 — local correction

Express now sets production HSTS (`max-age=31536000`), a deny-by-default CSP, nosniff, frame denial and no-referrer before staging authentication, health and early application errors. The frontend still replaces the baseline CSP with its existing page policy. Staging cache and indexing restrictions, cookies, CSRF, CORS and the gate are unchanged. Responses generated upstream of Express remain outside this middleware.

Local PASS on the working tree based on `4dcfb86` — both TypeScript builds, lint checks, both npm audits (zero reported vulnerabilities) and the following backend runs.

- `node test/phase-9.mjs --isolated --phase-10 --phase-12 --browser` covered the cumulative Phases 1–12 suite and six browser widths. A second tenant retained only its own profile and activity. Unrelated tenants and owners could neither read nor send to the private conversation. The original thread remained intact.
- `node test/render.mjs` checked baseline headers on health, challenge, early denial, rate limit and API responses and the frontend policy on SPA and asset responses. A second owner could neither access the pending property or its image nor update the property. The public image route denied access. Cloudinary failures were simulated locally.
- `node test/database-diagnostics.mjs` and `node test/phase-13.mjs` passed including isolated startup diagnostics and the local Caddy deployment suite.

### Live evidence before redeployment — 18 December 2026

The masked run exited 0 after 35 application requests and two Cloudinary requests. Two new disposable accounts and one synthetic pending property with an image remain on staging. The run used an existing synthetic inquiry. All four test sessions logged out with 204.

- **FAIL BODIMA-S13-01** — public health returned 200 and the staging challenge returned 401. Both lacked HSTS and CSP. **BLOCKED** verification of the correction requires a separately approved deployment. Recheck both responses, early denials, authenticated API and frontend CSP, then smoke-test navigation and login.
- **PASS tenant isolation** — profile and activity returned only the second tenant's data. The first tenant had a booking and the second tenant's scoped listing remained empty when supplied the first tenant's identifier.
- **PASS owner isolation** — the creating owner retrieved the pending property and private WebP (200, no-store, no redirect). The other owner received 404 for detail, image and an empty update request. Public image retrieval returned 404 and private retrieval without an application session returned 401.
- **PASS conversation isolation** — both participants retrieved the same thread (200). Both unrelated accounts received filtered inquiry and conversation lists and 404 on detail and empty send attempts. No message was added.
- **PASS sampled image privacy** — unsigned authenticated original and width-20 transformed delivery both returned 401 without image content or redirect. Scope is one pending asset using the operator-supplied cloud name. This does not establish account-wide policy.

### සිංහල සාරාංශය

දේශීය පරීක්ෂණ සියල්ල සමත් විය. වෙනත් හිමිකරුවකුට අනුමැතිය බලාපොරොත්තු වන දැන්වීම හෝ එහි ඡායාරූපය ලබාගත නොහැකි විය. වෙනත් කුලීකරුවකුගේ පුද්ගලික දත්ත සහ සංවාදවලට අනවසර ප්‍රවේශය වැළැක්විණි. අත්සනක් නොමැති Cloudinary ඉල්ලීම් දෙකම ප්‍රතික්ෂේප විය. දැනට ක්‍රියාත්මක සේවාවේ සෞඛ්‍ය පරීක්ෂණ සහ පිවිසුම් අභියෝග ප්‍රතිචාරවල HSTS සහ CSP තවමත් නැත. දේශීය නිවැරදි කිරීම අනුමැතියෙන් පසු යොදවා නැවත පරීක්ෂා කළ යුතුය. පරීක්ෂණ ගිණුම් දෙක සහ නව දැන්වීම පරීක්ෂණ පරිසරයේ පවතී.

### Rate limiting before production

Process counters reset on restart or cold start and separate instances have independent budgets. Keep one staging instance and retain early in-memory rejection to limit database traffic. Verify trusted proxy hops and client IP handling. Before scaling, consider atomic increments in the existing Atlas database with a unique key per route, HMAC-protected identity and fixed time window. Enforce expiry by window and use a TTL index for cleanup. Bound key growth, check free-tier storage and operation budgets, monitor latency and 429s, and fail closed on sensitive operations if the shared counter is unavailable. Test window boundaries, restart and multiple processes in isolation before adoption. This proposal makes no infrastructure or database changes.

### Historical MongoDB startup diagnostics — 17 December 2026

After approval, confirm auto-deploy is off and select **Bodima-staging → Deploys → Manual Deploy → Deploy a specific commit**. Choose the reviewed diagnostic commit on `feature/production-deployment`. Keep existing secrets, network limits, TLS and the database-scoped readWrite role. Restarting the earlier build will not install the diagnostics.

Find the first `database_startup_failed` event for that deployment. Record only its stage, code and optional model. Never share raw logs or environment values. Exit 1 and the absence of a listener are intentional on failure. The model label identifies the first rejected initialization observed among seven parallel initializers. It does not imply that all other models succeeded.

| Stage or code | Interpretation and next check |
| --- | --- |
| CONFIGURATION | DB_CONFIG_MISSING, DB_PROFILE_INVALID, DB_URI_INVALID, DB_NAME_MISMATCH or DB_OPTIONS_INVALID. Verify the effective Render configuration, credential encoding, staging path and option allowlist. Driver parse errors also map to DB_URI_INVALID. |
| CONNECTION | DB_DNS_FAILED, DB_NETWORK_FAILED, DB_TLS_FAILED or DB_CONNECTION_TIMEOUT. Check SRV/TXT resolution, service egress, cluster availability, certificate validity and timing respectively. DB_SERVER_SELECTION_FAILED means no more specific cause was identified. |
| DB_AUTH_FAILED or DB_ACCESS_DENIED | Check the current database credential and authentication source for authentication failures. For authorization, verify the staging database and cluster scope. Do not broaden roles. |
| MODEL_INIT | DB_INDEX_CONFLICT, DB_INDEX_DUPLICATE_KEY or DB_INDEX_FAILED indicate an index problem. Inspect definitions and synthetic records read-only. DB_MODEL_INIT_FAILED covers unclassified collection or index setup. Network and permission codes can also occur here. Never drop indexes or bypass initialization. |
| DB_STARTUP_UNKNOWN | No reliable classification. Review the failed stage and extend sanitized tests before changing any controls. |

The original local investigation verified all seven models and 30 indexes including default indexes with a database-scoped readWrite user on a disposable MongoDB server. This does not establish live Atlas access. The five-second selection timeout, TLS, pool size, URI restrictions and startup ordering remain unchanged.

After both builds, run `node test/database-diagnostics.mjs` from backend. The diagnostic suite passed synthetic parser, nested driver, DNS, TLS, connectivity, authentication, permission, timeout and index cases. Three real entry-point subprocesses with simulated failures exited 1 before listening and emitted only the expected JSON. Both builds and lint checks, both npm audits (zero findings), isolated Phase 1–12 API and Chrome regressions, simulated Render and Cloudinary tests and loopback HTTPS regressions passed. No cloud deployment or live connectivity test was performed for this revision.

A single Singapore Render Free web service terminates HTTPS at Render's edge. Express serves the Vite build and /api from one origin. Atlas M0 stores documents and indexes. Cloudinary stores authenticated WebP images under `bodima/staging/properties/<uuid>`. Never seed staging from local data. Development stays on ports 5173 and 5000 with local files and database. No UI change is required.

### Configuration for a future approved deployment

Review [the Blueprint](../backend/deploy/render.yaml) and [sanitized settings](../backend/.env.example). Applying a Blueprint or creating a service can trigger an initial deployment even with automatic updates disabled. Do neither before approval. The earlier checkpoint `65f7a06` lacks this staging gate. Only deploy a separately reviewed and approved revision containing these changes.

| Render field | Value |
| --- | --- |
| Repository and branch | Dhanuka2552/Bodima, feature/production-deployment |
| Type, runtime, plan | Web Service, Node, Free |
| Name and region | Bodima-staging, Singapore |
| Root directory | Leave blank for repository root |
| Auto-deploy | Off, `autoDeployTrigger: "off"` |
| Health check | `/api/health` |
| Start command | `node backend/dist/index.js` |

Build command

```sh
npm ci --include=dev --prefix backend && npm ci --include=dev --prefix frontend && npm run build --prefix backend && npm run build --prefix frontend
```

Set the following in Render's Environment panel. Use the dashboard secret fields for credentials. Never put secrets in Git, Vite settings, build commands, logs, URLs shared with testers or chat.

| Variable | Required setting |
| --- | --- |
| NODE_VERSION | `24.x` |
| NODE_ENV | `production` |
| DEPLOYMENT_ENV | `staging` |
| HOST | `0.0.0.0` |
| TRUST_PROXY | `render` |
| VITE_API_BASE_URL | `/` at build time, the only frontend setting |
| APP_ORIGINS | Exact assigned HTTPS onrender.com origin without a trailing slash. Must equal RENDER_EXTERNAL_URL. Never guess the assigned name. |
| MONGODB_URI | Atlas SRV string for bodima_staging as described below |
| JWT_SECRET | New 32 random bytes in 64 hex characters from a password manager |
| STAGING_ACCESS_PASSWORD | Independently generated 32 random bytes in 64 hex characters. The Basic username is `staging`. |
| CLOUDINARY_CLOUD_NAME | Staging product environment cloud name |
| CLOUDINARY_API_KEY | Numeric key for that environment |
| CLOUDINARY_API_SECRET | Corresponding server-only secret |

[Render supplies](https://render.com/docs/environment-variables) RENDER, RENDER_EXTERNAL_URL and PORT. Do not override them. Leave CLOUDINARY_URL and PROPERTY_UPLOAD_DIR unset. The application fails startup for missing or inconsistent required settings. Storage readiness validates credential shape only. It cannot prove Cloudinary access.

### Provider checks and cost controls

The $0 monthly target depends on account limits. No resources were created or charged by this work. Check the actual dashboard usage, remaining allowances, payment settings and zero-cost estimate before any approved deployment. Stop if a trial, upgrade, payment or overage is required.

- [Render Free](https://render.com/docs/free) provides 750 hours per workspace per month, with sleep after 15 idle minutes and potentially minute-long wakeup. Sleep stops notification polling. The first request can exceed the client timeout. Retry after wake and check mutation results before resubmitting. Local disk is ephemeral. Service restarts reset in-memory limits. Build minutes and bandwidth are metered. Overage can be billed with a payment method or cause suspension or disabled builds. Check usage before builds and avoid paid disks, dedicated IPs, extra instances and keep-alive traffic.
- [Atlas M0](https://www.mongodb.com/pricing) permits 512 MB for data and indexes and up to 100 operations/s. [Free limits](https://www.mongodb.com/docs/atlas/reference/free-shared-limitations/) include one Free cluster per project, 500 connections and rolling seven-day transfer limits of 10 GB each way. Monitor polling and throttling. Do not depend on preview backups.
- [Cloudinary Free](https://cloudinary.com/pricing) includes 25 monthly credits shared across storage, transformations and delivery. Every proxied read consumes bandwidth at both providers. Check the product environment's upload, access and usage limits. Never switch to public uploads or a paid plan to work around failed authentication.

### Operator checklist after separate approval

1. Confirm MFA, key ownership, alert recipient, encrypted backup destination and spending controls. In [Cloudinary](https://console.cloudinary.com/) verify the product environment and dedicated API key. Disable unused unsigned upload presets. Require [authenticated delivery](https://cloudinary.com/documentation/control_access_to_media) and verify unsigned originals and transformations fail. Keep signed URLs server-side because signatures can be replayed.
2. In [Render](https://dashboard.render.com/) use the configuration above. Review the [Blueprint fields](https://render.com/docs/blueprint-spec) and [Node version](https://render.com/docs/node-version). If the hostname or outbound ranges are available only after service creation, keep the service unconfigured and fail closed until verified. Never temporarily turn off the gate or widen database access to get the first build running.
3. Open the staging service, select **Connect → Outbound** and copy every [outbound CIDR range](https://render.com/docs/outbound-ip-addresses) for this service. These ranges are shared across the region. In [Atlas](https://cloud.mongodb.com/) select the staging project containing `bodima-staging`. Under **Security → Database & Network Access → IP Access List** (Network Access in some layouts), choose **Add IP Address**. Paste one CIDR per entry, label it with the service and region, confirm and wait for Active. Repeat for every listed range. Preserve the approved operator entry. Never allow the entire internet. Follow [Atlas access list instructions](https://www.mongodb.com/docs/atlas/security/ip-access-list/). Recheck after network changes and retire obsolete rules after confirming replacements.
4. Verify the database user has only readWrite on `bodima_staging`. In Atlas choose **Connect → Drivers → Node.js**. Use the rotated credential privately, percent-encode credentials and set the exact path and query shown in the example. TLS is enforced with a pool of 10 per server. Do not enable insecure TLS options. Never reuse development secrets. Create only disposable synthetic users. Provision any test administrator separately under operator control.
5. Verify the actual hostname, origin and environment before manual deployment. Require Render-managed HTTPS, preserved Host and a single trusted proxy hop with a reliable rightmost forwarded client IP. Test varying forged forwarding headers, rate limiting and HTTP redirects before sharing access. The public GET/HEAD health probe returns only status. All other routes including SPA, assets, private readiness and OPTIONS require Basic authentication. Start at the root in a fresh browser profile. Application login and role checks remain separate. Close the profile and rotate the shared gate credential to revoke access. Basic authentication lacks individual operator audit trails. Use only a small trusted group.
6. Verify anonymous requests fail, authenticated SPA links work and API misses return JSON. Check cookies, allowed and denied origins, CSRF, CSP, roles, search, favorites, moderation, concurrent bookings, cancellations, notifications and inquiries. Verify pending, approved, replaced and removed photo access and restart persistence. Confirm native Linux sharp/bcrypt, Atlas indexes and connectivity, cold starts and usage. Verify recovery before accepting staging. Public launch requires separate authorization, production isolation, operational monitoring and a security and privacy review.

### Image handling, backup and recovery

The existing six-file, 4 MiB per file and 16 megapixel checks precede WebP conversion. Render admits one upload request at a time. The server streams bytes to a generated ID without overwriting. It checks application permissions before fetching signed images. Browser responses contain only application image paths. Saving a replacement precedes removing earlier files. Partial batches are compensated. A reference check protects against lost write acknowledgements. Failed deletes, timeouts or crashes can leave private orphan assets.

Freeze staging writes and stop workers before reconciliation. Compare authenticated IDs with all staging image filenames and the last verified inventory. Review uncertain upload and cleanup logs. Retry only confirmed unreferenced staging IDs with an authenticated server-side destroy and invalidation after verifying ownership and backup. Never delete by prefix or accept browser-supplied IDs. No automatic orphan sweep runs.

#### Recovery drill and rollback

1. Record the release and UTC time. Arrange a quiet window including background writers. Use a fresh operator-only directory outside Git and Render for each run. Enter staging credentials only at masked prompts. Check the Atlas staging hostname, TLS, admin authentication source and exact database `bodima_staging`. Use the existing limited access. Never substitute a local environment file.
2. Export raw BSON records in ID order with collection and index definitions. Match property filenames to the authenticated Cloudinary inventory under `bodima/staging/properties/`. Fetch signed originals server-side, verify byte sizes, decode WebP and record SHA-256 per image. Repeat database and provider inventories. Reject differences and reconcile under review. Matching reads reduce drift risk but cannot guarantee an atomic cross-provider snapshot.
3. Encrypt the combined archive with AES-256-GCM using a fresh salt and nonce and a separate password-manager passphrase. Retain the SHA-256 separately from the archive and verify it before recovery. Keep a second approved encrypted copy off-device before relying on this for disaster recovery. Preserve the recovery utility with the copy. Treat even synthetic sessions and hashes as private.
4. For this drill the operator-local Node 24 utility uses the backend dependencies and Windows MongoDB 8.3. Run the reviewed `masked.ps1` alongside `recover.cjs`, `snapshot.bd13` and `snapshot.bd13.sha256` in the private directory. Verify all files first. Presence of the archive selects offline restore. Enter the backup passphrase twice. Format is BD13 magic, 16-byte salt, 12-byte nonce, 16-byte GCM tag and ciphertext. Derive 32 bytes with scrypt (N=131072, r=8, p=1). Authenticated UTF-8 JSON carries base64 BSON and image bytes. Stop on any checksum or authentication failure.
5. Restore only into an empty disposable authenticated loopback process with TTL expiry paused and workers disconnected. Rebuild secondary indexes including partial unique booking constraints. Compare sorted BSON, counts and index specs, validate roles and references, and read back isolated WebP files against the manifest. Retain only sanitized evidence and the encrypted backup. This local drill cannot validate a Cloudinary re-upload or a new Atlas environment.
6. For rollback, suspend writes and workers with approval. Preserve the current state separately. Confirm schema and storage compatibility before manually selecting the last verified gate-protected release. If incompatible, stay offline and recover into separate approved targets with authenticated images and overwrite disabled. Reconcile intervening writes, rotate affected secrets and invalidate restored sessions before switching. Verify health, gate, roles and image privacy before reopening. Never overwrite the source or silently discard newer writes.

#### Monitoring

Assign an operator to review Render health failures, restarts, 5xx and 429 trends, Atlas storage and connections, Cloudinary quotas, image errors and backup age. Check health and security headers after every deployment. Review alerts daily and run a recovery drill before schema changes and at least monthly. On persistent failure pause changes, preserve sanitized evidence and follow the rollback procedure. Use existing dashboards and manual checks within free allowances. No continuous monitor or backup schedule was installed.

### Final checkpoint verification — 17 December 2026

The registry DNS error cleared on retest after VPN disconnection. The cause remains unconfirmed. DNS resolved, HTTPS returned 200 with a trusted certificate over TLS 1.3 and npm ping returned PONG in 622 ms. Both projects used the official registry with strict SSL enabled and no configured npm proxy. No network or TLS settings changed.

Both builds, both lint checks (including the new staging test) and both full npm audits passed on Node 24.13.0. Each audit reported zero vulnerabilities. The isolated Phase 1–12 suite passed with Chrome 159 and synthetic MongoDB fixtures, including both persisted booking outcomes. The Render simulation denied anonymous access to pages, assets, APIs and private photos while preserving the minimal health probe. Mocked Cloudinary upload and cleanup failures produced expected reconciliation warnings. The Atlas URI guard rejected mismatched databases and insecure TLS options. The separate loopback HTTPS suite passed, including expected 503 and 429 responses. These are local results only. Live provider and recovery checks remain pending.

### Local evidence and limits

- Node 24 on Windows, both TypeScript builds, both ESLint checks and both npm audits passed. Zero reported vulnerabilities. Clean locked installs and production builds also completed. npm warned that the existing ESLint 9.39.5 is unsupported. Plan a compatible tooling update separately.
- The isolated Phase 1–12 API and Chrome 159 suite passed including six widths, 390 and 320 px workflows, role isolation, secure sessions, images, moderation, search, history, bookings, inquiries and notifications. The previous local Caddy HTTPS suite also passed as regression coverage.
- After both builds run `cd backend` then `node test/render.mjs` with local MongoDB. The new tests passed using a temporary database, simulated Render headers and mocked SDK transport. They cover missing settings, gate throttling, anonymous denial, minimal health, SPA and asset delivery, secure cookie attributes, CSRF, CORS, authenticated uploads, signed reads, replacement, deletion and failure recovery. Simulated cleanup warnings are expected.
- At the original local checkpoint, live provider integration, managed TLS, staging browser sessions, restart, backup, restore and rollback remained unverified. See the latest startup investigation above.

### සිංහල සාරාංශය

Oracle සේවාව භාවිත කිරීමේ සැලැස්ම අවසන් කර ඇත. නව සැලැස්ම අනුව Render Free සේවාවෙන් වෙබ් අඩවිය සහ API එකම ලිපිනයකින් ලබා දෙයි. MongoDB Atlas M0 හි දත්තත් Cloudinary හි ප්‍රවේශය සීමා කළ ඡායාරූපත් ගබඩා කිරීමට සූදානම් කර ඇත. සේවා තත්ත්වය පෙන්වන මාර්ගය හැර අනෙක් සියලුම මාර්ග සඳහා පළමුව පරීක්ෂණ පරිසරයේ මුරපදය අවශ්‍ය වේ. යෙදුමේ පරිශීලක ගිණුම් සහ භූමිකා අනුව ඇති අවසර වෙනම පරීක්ෂා කෙරේ.

දේශීය ගොඩනැගීම්, ආරක්ෂක විගණන, ජංගම තිර පරීක්ෂණ සහ කෘත්‍රිම දත්ත මත සිදු කළ පරීක්ෂණ සමත් විය. ඡායාරූප එකතු කිරීම, වෙනස් කිරීම, මකා දැමීම සහ අසාර්ථක අවස්ථාවලින් යථා තත්ත්වයට පත්වීම අනුකරණය කළ සේවාවකින් පරීක්ෂා කළෙමු. සැබෑ වලාකුළු සේවා අතර සම්බන්ධතාව තවම පරීක්ෂා කර නැත. මුල් දත්ත හෝ ඡායාරූප මාරු කළේ නැත.

මාසික වියදම ඩොලර් බිංදුවක් ලෙස තබා ගැනීමට සේවා තුනේම සීමා තහවුරු කළ යුතුය. වෙනම අනුමැතිය ලැබුණු පසු Render ලබා දෙන පිටතට යන ජාල ලිපින පරාස පමණක් Atlas ලැයිස්තුවට එක් කරන්න. පවතින බලයලත් ලිපිනය රැක ගන්න. සංකේතනය කළ උපස්ථ වෙනම ස්ථානයක තබා ප්‍රතිසාධනය පරීක්ෂා කළ යුතුය. වෙබ් අඩවිය ප්‍රසිද්ධ කර නැත. 13 වන අදියර ක්‍රියාත්මක වන අතර 14 වන අදියර ආරම්භ කර නැත.

---

<details>
<summary>Archived Phase 13 checkpoints and superseded VM instructions</summary>

## Private staging review — 17 December 2026

**Blocked before provisioning.** The owner authorized private, zero-cost staging subject to verification. No authenticated OCI or Atlas account was available to this session. No new resources, secrets, tunnels, transfers, DNS changes or charges resulted. There is no live URL. The planned tunnel endpoint is `https://localhost:8443`. The public launch decision remains pending successful staging.

- The clean feature checkout and fetched remote matched `a02cfd8`. Verified PR #10 parentage and all three successful GitHub runs linked below. Remote develop already contained [PR #11](https://github.com/Dhanuka2552/Bodima/pull/11) at `92c32ca`. Local develop stayed at `9b37fb8`, local and remote main at `71d5470` and `b7af8d3`, and the stash at `de9f494`. The workflow excludes direct feature pushes.
- Rechecked the Oracle and Atlas references in the cost table. One 1 OCPU, 4 GB A1 for 744 hours uses 744 OCPU-hours and 2,976 GB-hours. A 50 GB boot disk plus 50 GB private volume uses 100 GB. USD 0/month is conditional on unused allowances, eligible networking, free M0 and existing independent encrypted backup space. No account quote was available. Compare Mumbai and Singapore in the [Atlas region list](https://www.mongodb.com/docs/atlas/reference/amazon-aws/) against the actual OCI home region before selection.
- Resume with existing authorized access. Verify eligibility, live shape capacity, remaining quotas, M0 availability, stable outbound IP, restricted SSH source and the complete zero-charge estimate without credits. Confirm the backup destination and the operator responsible for MFA, keys, recovery and alerts. Stop for verification, payment or owner-only steps.
- Local Windows checks passed with Node 24.13.0, both builds and lint checks, both npm audits (zero findings), and a fresh 45-file release with a local SHA-256 list. The release stayed in ignored storage. Vite warned about output outside the frontend root. The builder creates a fresh directory each time, so no deletion is needed. No live IDE diagnostics were available.
- Isolated Chrome 159 and API regressions passed for authentication, all roles, moderation, uploads, search, favorites, history, booking races and cancellation, inquiries, messaging, notifications, CSRF and responsive layouts. The first Chrome process exited and a retry encountered the stale preview. A clean run passed after freeing port 5173. The interrupted fixtures were removed. One long task was observed in the successful local sample.
- Caddy 2.11.9 loopback HTTPS passed with a Node client for secure sessions, CORS, CSP, routing, readiness, private image persistence across listener restart and rate limiting. Disabled administration is intentional. The storage failure and throttling probes produced expected 503 and 429 responses.
- **No remote tests ran.** Repeat every functional and security check on staging, including browser cookies over TLS. Linux Arm dependencies, Atlas, SSH isolation, systemd, restart and reboot persistence, monitoring, independent backup, isolated restore and rollback remain unverified.

### 2026 දෙසැම්බර් 17 දින තත්ත්වය

නොමිලේ පෞද්ගලික පරීක්ෂණ පරිසරයක් සකස් කිරීමට කොන්දේසි සහිත අවසරය ලැබී ඇත. Oracle සහ Atlas ගිණුම්වලට මෙම සැසියෙන් පිවිසීමට නොහැකි වූ නිසා සේවාදායකයක් හෝ දත්ත සමුදායක් වෙන් කළේ නැත. ක්‍රියාත්මක වෙබ් ලිපිනයක් නැත. මෙවර වැඩ සඳහා අලුත් වියදමක් දැරුවේ නැත. මාසික ගාස්තුව ඩොලර් බිංදුවක් වන බව ගිණුම් මට්ටමින් තවම තහවුරු කර නැත.

දේශීය ශාඛාව හා GitHub හි සුරැකි අනුවාදය ගැළපුණි. 12 වන අදියරේ ස්වයංක්‍රීය පරීක්ෂණ තුනම සාර්ථක බව නැවත තහවුරු කළෙමු. GitHub හි develop ශාඛාවට PR #11 මගින් පෙර වෙනස්කම් දැනටමත් එක් කර තිබුණි. මෙවර ශාඛා ඒකාබද්ධ කළේ නැත. පැරණි Dark Cinematic උපස්ථය සහ අනුමත කොළ හා සුදු අතුරුමුහුණත වෙනස් කර නැත.

දේශීය ගොඩනැගීම්, කේත පරීක්ෂණ හා පැකේජ විගණන සමත් විය. Chrome පරීක්ෂණය මුලින් නතර වූ පසු තාවකාලික සේවාව වසා නැවත පරීක්ෂා කළෙමු. පිවිසුම, භූමිකා අනුව අවසර, ඡායාරූප, දැන්වීම් අනුමැතිය, සෙවීම්, ප්‍රියතම ලැයිස්තුව, එකවර කරන වෙන්කිරීම්, අවලංගු කිරීම්, පණිවිඩ හා දැනුම්දීම් සමත් විය. දේශීය HTTPS පරීක්ෂණයේදී ගබඩාව අහිමි වීම හා අධික ඉල්ලීම් නිවැරදිව හඳුනාගන්නා ලදී.

ඉදිරියට යාමට ගිණුම් හිමිකරුගේ ප්‍රවේශය, කලාපයේ ඉඩ, ගාස්තු රහිත සීමා, වෙනම සංකේතනය කළ උපස්ථ ගබඩාව සහ යතුරු හා අනතුරු ඇඟවීම් භාර පුද්ගලයා තහවුරු කළ යුතුය. සැබෑ Linux පරිසරයේ Atlas සම්බන්ධතාව, SSH ප්‍රවේශ සීමා, නැවත පණගැන්වීමෙන් පසු ගොනු පැවතීම, උපස්ථ ප්‍රතිසාධනය හා පෙර අනුවාදයට ආපසු යාම පරීක්ෂා කර නැත. මුල් දත්ත කිසිවක් පිටතට යවා නැත. මහජන ප්‍රවේශයට වෙනම අවසරයක් අවශ්‍යය.

## Historical checkpoint — 13 December 2026

**Development paused on 13 December 2026.** The deployment preparation is saved on [feature/production-deployment](https://github.com/Dhanuka2552/Bodima/tree/feature/production-deployment). The next decision is whether to authorize private staging. No cloud infrastructure, public DNS, public listener, subscription, deployment or data migration was created. The proposed cloud environments start empty. Never copy local MongoDB databases, accounts, user photos, verification directories, environment files or recovery bundles to either host.

## Resume Phase 13 from the original checkpoint

1. On the development machine, open PowerShell and check the checkpoint without discarding any work. Stop if the first status shows edits or if the two commit IDs differ. Inspect any divergence before switching or updating branches.

```powershell
Set-Location D:\BODIMA
git status --short --branch
git fetch origin
git rev-parse feature/production-deployment origin/feature/production-deployment
git switch feature/production-deployment
git log -1 --format="%H %s"
git status --short --branch
git stash list
```

2. Expect the checkpoint subject `feat: prepare phase 13 production deployment infrastructure`. Keep the Dark Cinematic stash untouched. Read this runbook and inspect the changes with `git diff --stat develop...HEAD`. Do not merge into develop or main as part of resuming.
3. The clean release builder, same-origin API, startup guards, storage checks, Caddy templates, systemd services, monitor and isolated HTTPS suite are complete locally. Both builds and both lint commands passed again at the pause checkpoint. The earlier Phase 13 regression, audit and HTTPS results are listed below. The checkpoint push does not establish hosted Phase 13 CI coverage.
4. Verify Node 24, local MongoDB, Chrome and Caddy availability. On a fresh checkout install locked dependencies. Repeat the checks in **Local verification and release assembly** before preparing a new release. The temporary Caddy executable and generated release directory are excluded from Git. On Windows use a trusted Caddy installation and set `$env:CADDY_BIN` to its executable if it is outside PATH.
5. Recheck provider terms, actual free capacity, region, hostname ownership, independent encrypted backups and who will receive alerts. Obtain explicit approval before creating any private staging resources. Use only disposable synthetic data. Linux service operation, ARM dependencies, Atlas, disk remounts, browser sessions over staging TLS and recovery must be verified before a separate production decision.

## Release baseline

Before branching, local and remote develop matched `9b37fb8d0167b492814f1b720156908dcf1d8a68` with a clean tree. [PR #10](https://github.com/Dhanuka2552/Bodima/pull/10) merged `f5f030c37e8e225c718900ab5048ed2fb7ca8191` into develop. GitHub reported success for [the feature PR](https://github.com/Dhanuka2552/Bodima/actions/runs/49093533059), [the develop push](https://github.com/Dhanuka2552/Bodima/actions/runs/49093723511) and [the updated develop PR](https://github.com/Dhanuka2552/Bodima/actions/runs/49093727159). [PR #9](https://github.com/Dhanuka2552/Bodima/pull/9) remained open. Remote main was still `b7af8d3`, local main `71d5470`, and the Dark Cinematic stash `de9f494` remained intact. Those hosted results cover Phase 12.

[Phase 12](phase-12.md) verified a Windows user-protected AES-GCM backup by isolated restore of five databases, 393 documents, 132 indexes and 27 files. Only three confirmed automated databases (308 documents), two generated images and their empty directories were retired. The remaining original and manual databases, 60 indexes, 85 documents and 25 files matched the private manifest. Keep the archive, Windows profile and verification copies private. The full five-database comparison intentionally cannot match the post-cleanup inventory.

The previously reproduced image error was a cancelled transfer. Express reported ECONNABORTED when the response or socket had already closed. Only confirmed disconnects are suppressed. Genuine I/O failures and missing images still propagate. The original untraced request cannot be identified conclusively. The owner's 15/15 manual report remains separate from the zero bookings in the retained manual snapshot. Fresh browser tests independently verified accepted and cancelled bookings in MongoDB. The earlier manual environment history remains uncertain.

## Recommended architecture and cost

Use a single Linux VM per environment, one Caddy instance and one Node 24 process per VM. One same-origin site serves the Vite assets and forwards /api unchanged. The only public entry point after future approval is Caddy. Atlas hosts only application documents and indexes. The private volume holds re-encoded WebP images outside the web root. The API verifies visibility and ownership on every photo request. No direct static upload route or public bucket is needed.

```text
Production client -> HTTPS app.<owned-domain> -> Caddy -> frontend/dist
                                                      -> /api -> 127.0.0.1:5000
                                                                  |-- TLS -> Atlas production
                                                                  |-- private mounted volume
Staging tester -> SSH tunnel -> https://localhost:8443 -> Caddy -> 127.0.0.1:5001
                                                                  |-- TLS -> Atlas staging
                                                                  |-- separate mounted volume
```

**Target USD 0/month for a small pilot**, conditional on actual region availability, staying inside all allowances and existing DNS, operator time and independent encrypted backup storage. No trial credits are counted. A domain purchase, renewal, tax, off-site storage, extra IPs, paid support and monitoring are outside this estimate. Inspect the final provider cost summary before any provisioning. Stop if a charge or upgrade is required. Set usage alerts and do not treat alerts as hard spending caps.

| Option | Published allowances and practical trade-offs |
| --- | --- |
| [Oracle Cloud Always Free](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm) | Home-region A1 Flex allowance of 1,500 OCPU-hours and 9,000 GB-hours per month, 200 GB combined boot and block storage, five volume backups. Two 1 OCPU / 4 GB Arm VMs for 744 hours consume 1,488 OCPU-hours and 5,952 GB-hours. Two 50 GB boot disks and two 50 GB data disks exhaust 200 GB. Verify existing usage first. Capacity can be unavailable. Seven-day low-utilization criteria allow reclamation. No request-based sleep while running, but a reclaimed VM requires recovery. |
| [Oracle terms](https://www.oracle.com/cloud/free/faq/) and [egress](https://www.oracle.com/cloud/networking/virtual-cloud-network/pricing/) | Card verification may be required. Always Free has no SLA. Public internet egress includes the first 10 TB/month. Paid accounts can incur charges outside quotas. Confirm IP, backup and regional pricing in the console. Use no paid load balancer, NAT gateway or upgrade. |
| [MongoDB Atlas Free](https://www.mongodb.com/pricing) and [limits](https://www.mongodb.com/docs/atlas/reference/free-shared-limitations/) | USD 0, one free cluster per project. Use separate projects if eligible. 0.5 GB including indexes, 500 connections, 100 operations/s, rolling seven-day limits of 10 GB in and 10 GB out. Zero connections for 30 days can pause the cluster. Throttling and shared capacity can delay requests. Do not depend on private-preview backups. Do not select a paid tier automatically. |
| [Cloudflare Pages Free](https://developers.cloudflare.com/pages/platform/limits/) | [Static requests](https://developers.cloudflare.com/pages/functions/pricing/) are free and unlimited, 500 builds/month, 20,000 files and 25 MiB/file. Good for Vite alone. A separate API domain requires extra proxy or cookie work. Pages is not the persistent Node process or upload volume. |
| [Render Free](https://render.com/docs/free) | 750 instance hours per workspace/month. Sleeps after 15 minutes without inbound traffic, with roughly one minute to wake. This exceeds the current 10-second account request timeout. The filesystem is ephemeral and free services cannot attach persistent disks. Builds and bandwidth are metered. Unsuitable for this upload implementation and background delivery. |
| [Cloudflare R2 Standard](https://developers.cloudflare.com/r2/pricing/) | Free monthly allowance of 10 GB-month, one million Class A and ten million Class B requests. Excess storage and operations are billable. A private object adapter, authorization, cleanup and independent recovery tests would be required. No R2 code or account is enabled. |
| [DigitalOcean Droplet](https://www.digitalocean.com/pricing/droplets) plus [volume](https://docs.digitalocean.com/products/volumes/details/pricing/) | Paid fallback only. One 2 GiB / 1 vCPU VM with 50 GiB SSD and 2,000 GiB transfer is USD 12/month. A separate 10 GiB volume at USD 0.10/GiB adds USD 1. USD 13/month per host or USD 26 for two before extras. Requires separate approval. |

Prices and quotas were checked against provider documentation on the preparation date. The zero-cost option fits a pilot with tolerable interruptions. No uptime, regional capacity or card eligibility has been confirmed for this account. Do not use the free design for a promised production SLA.

## Local verification and release assembly

Run in a clean trusted checkout with Node 24, npm, local MongoDB, Chrome and [Caddy](https://github.com/caddyserver/caddy/releases). Keep the original applications off the test ports 5173 and 8443. Commands assume a POSIX shell. On Windows use npm.cmd and the ESLint .cmd shim.

```sh
npm ci --prefix backend
npm ci --prefix frontend
npm run build --prefix backend
npm run build --prefix frontend
npm run lint --prefix frontend
frontend/node_modules/.bin/eslint --config frontend/eslint.config.js backend/src
npm audit --prefix backend
npm audit --prefix frontend
(cd backend && PHASE9_CHROME=/usr/bin/google-chrome node test/phase-9.mjs --isolated --phase-10 --phase-12 --browser)
(cd backend && CADDY_BIN=/usr/bin/caddy node test/phase-13.mjs)
node backend/deploy/build-release.mjs
```

Each test uses a unique local fixture database and generated upload path and removes only its own fixtures. The proxy test uses production Express middleware, a local synthetic MongoDB connection, a temporary private CA and an explicit test client trust anchor. It does not disable certificate verification or install a system CA. Production configuration parsing is tested separately without contacting Atlas.

The release builder emits a **new** directory under the ignored backend/dist tree. It runs TypeScript and Vite in fresh output paths with a restricted child environment and the same-origin API setting. It checks public asset names and the development endpoint. Inspect the exact printed folder, generate a release SHA-256 file list and verify it again after any later transfer. Only that folder plus the reviewed deployment templates are eligible. Never ship the parent dist directory, repository root, developer node_modules, .env files, backup manifests or local upload directories. Install runtime packages on the target architecture. No automated deployment workflow is enabled.

## Configuration contract

| Setting | Private staging | Production |
| --- | --- | --- |
| Backend template | [staging](../backend/deploy/staging.env.example) | [production](../backend/deploy/production.env.example) |
| Proxy template | [Caddyfile.staging](../backend/deploy/Caddyfile.staging) | [Caddyfile.production](../backend/deploy/Caddyfile.production) |
| NODE_ENV / DEPLOYMENT_ENV | production / staging | production / production |
| HOST / PORT / TRUST_PROXY | 127.0.0.1 / 5001 / loopback | 127.0.0.1 / 5000 / loopback |
| APP_ORIGINS | https://localhost:8443 | One exact HTTPS origin matching the chosen production hostname |
| Database path in MONGODB_URI | /bodima_staging | /bodima_production |
| PROPERTY_UPLOAD_DIR | /srv/bodima-data/staging/uploads | /srv/bodima-data/production/uploads |
| VITE_API_BASE_URL | / | / |

- Keep development at localhost ports 5173 and 5000 with database bodima. The production profile requires the Atlas SRV scheme, a mongodb.net host, percent-encoded credentials and the exact database path. Allowed URI parameters are retryWrites=true, w=majority, authSource=admin and appName. TLS is forced and the pool is capped at 10 per server. Never use an insecure TLS override. Allow only the VM's stable egress address on the [Atlas IP access list](https://www.mongodb.com/docs/atlas/security/ip-access-list/). No global allowlist. Grant an independent user readWrite only on its target database. Verify index creation privileges before accepting traffic.
- Generate a fresh 32-byte cryptographically random hex JWT secret for each environment using a secret manager. Keep it and the database URI in a root-owned mode 0600 environment file outside the release or inject through a managed secret mechanism. Empty, malformed or short secrets fail startup. The production guard rejects obvious repeating patterns. It cannot prove entropy. Rotate by installing a new secret and restarting, which invalidates old signatures. No secrets belong in VITE variables, process arguments, source, tickets or logs.
- Use the identical public origin for browser and API. Retain host-only Secure, HttpOnly, SameSite=Strict cookies at /api/auth, eight-hour sessions, exact allowed origins and the mutation CSRF marker. Never combine staging and production origins. A separate pages.dev and onrender.com pairing breaks the same-site assumption. Staging should use an isolated browser profile because cookies are shared across ports.
- [Express](https://expressjs.com/en/guide/behind-proxies.html) trusts only loopback in this profile. [Caddy](https://caddyserver.com/docs/caddyfile/directives/reverse_proxy) is the sole trusted ingress, discards untrusted forwarded identity by default and strips Forwarded. Do not let other tenants run code on the same host. Do not place a CDN or additional proxy in front without revisiting IP trust. Keep 5000, 5001, 2019, 8443 and database ports off the public network. Keep staging bound to loopback.
- Limits include 10 failed logins and eight registrations per IP per 15 minutes, 40 property or booking mutations per respective owner or account limiter per 15 minutes and 20 messages per minute per configured limiter. Counters reset on restart. Add a shared rate store or trustworthy edge limits before horizontal scaling. Caddy caps request bodies at 26 MiB. Express validates up to six images of 4 MiB each and re-encodes them privately.

## Future deployment sequence — approval required

1. **Approve private staging first.** Confirm cloud account terms, home region availability, zero-cost estimate, owner-controlled hostname, jurisdiction, ownership of keys and acceptable downtime. Require MFA for operators. Choose the closest mutually available VM and Atlas regions by measured latency from Sri Lanka. Never silently substitute paid capacity.
2. **Prepare the host.** Use a patched Linux VM with systemd, Node 24 at /usr/bin/node and Caddy 2.11 or compatible. Verify arm64 compatibility of bcrypt and sharp on the actual target. Keep the firewall closed to the public. Restrict key-only SSH to the operator network. Create the matching non-login user and group bodima-staging or bodima-production. Use separate VMs and service identities. Retain Caddy state on durable storage and restrict its administrative interface to trusted local operators.
3. **Mount storage.** Attach the correct private block volume, mount by verified UUID at /srv/bodima-data and verify it with findmnt. Do not format any disk containing data. Configure persistent mounting and preserve the volume on instance replacement. Create the environment's uploads directory with mode 0700 and the API service user as owner. [The systemd unit](../backend/deploy/bodima@.service) requires a mount and confines application writes to that directory and private temporary storage. A writable path alone cannot prove persistence. Verify restart, reboot, remount and recovery using synthetic data.
4. **Prepare fresh Atlas projects.** Use synthetic staging data only. Create distinct database credentials, network allowlists and secrets. Place the chosen template under /etc/bodima/staging.env or /etc/bodima/production.env with real values supplied privately. The unit pins deployment identity, production mode and upload location by instance. Use a controlled one-time provisioning session for any future administrator. Never copy a local password, account or session or run the local demo seed against production.
5. **Install a verified release.** Place only the reviewed release folder under /opt/bodima/ENV/releases/RELEASE_ID. As an unprivileged builder run `npm ci --omit=dev` inside its backend folder and confirm the target native packages load. Make the release read-only to the API account. Give Caddy read access to frontend/dist only. Point /opt/bodima/ENV/current to the verified release via atomic symlink replacement. Keep the prior release for rollback.
6. **Configure Caddy.** Place the selected Caddyfile as /etc/caddy/Caddyfile and [site.caddy](../backend/deploy/site.caddy) beside it. Remove test-only STAGING_WEB_ROOT and STAGING_API_PORT overrides. Verify `caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile`. Staging uses an internal certificate with automatic trust installation disabled. Its admin endpoint is disabled, so use a controlled service restart rather than reload. Connect over `ssh -N -L 127.0.0.1:8443:127.0.0.1:8443 operator@staging-host`. Verify the CA fingerprint over a trusted channel and import only the public staging CA into a disposable test profile. Never transfer the CA private key. Browse https://localhost:8443 with the tunnel active.
7. **Install services.** Copy bodima@.service, bodima-ready@.service and bodima-ready@.timer from backend/deploy to /etc/systemd/system. Run systemd-analyze verify on the units, then systemctl daemon-reload. Start the staging API and Caddy on the private host. Record only the public staging CA certificate at /etc/bodima/staging-ca.crt, readable by the monitor. Configure /etc/bodima/staging-monitor.env with CHECK_ORIGIN=https://localhost:8443 and CHECK_CA_FILE=/etc/bodima/staging-ca.crt on separate lines. The production monitor uses only CHECK_ORIGIN set to the approved HTTPS origin and the system trust store. Do not give the monitor application secrets.
8. **Verify staging.** Run `systemctl enable --now bodima@staging.service bodima-ready@staging.timer` and `systemctl start bodima-ready@staging.service`. Inspect status and journal output. Rehearse login, logout, role denial, upload and moderation, direct SPA links, private photo permissions, conflicting and adjacent bookings, messages, notifications and restore. Reboot and retest with new sessions. Resolve all failures and approve the evidence before requesting production activation.
9. **Separate public launch decision.** Replace app.example.com in the production proxy and environment with the exact owned hostname. Review the production settings independently, including DNS, host key, firewall and TLS. After explicit launch authorization only, publish DNS A and a working AAAA if applicable, enable production units, permit TCP 80/443 to Caddy and verify redirects, certificate renewal and HSTS. [Caddy automatic HTTPS](https://caddyserver.com/docs/automatic-https) supports automated certificates. [Let's Encrypt](https://letsencrypt.org/about/) issues free certificates. Keep a tested recovery path before advertising long-lived HSTS. Verify public readiness from outside the VM. The production hostname is still undecided.

### Monitoring and operations

- /api/health reports the database connection state. /api/ready returns 200 for a connected database, a successful bounded ping and accessible production storage, or 503 on failure. It does not guarantee free disk space, actual write throughput or notification delivery. Serve probes through HTTPS.
- [The timer](../backend/deploy/bodima-ready@.timer) runs [the local TLS probe](../backend/deploy/check-ready.mjs) every minute. It connects to loopback with the requested certificate hostname and reports a nonzero exit on TLS, status or body failure. It cannot detect an external routing failure or a powered-off VM. Configure independent uptime alerts before launch.
- Keep journald retention bounded. Investigate repeated 429 or 5xx responses, responses longer than two seconds, outbox retry warnings, service restarts and failed timer runs. Alert on two consecutive readiness failures, disk usage above 80%, Atlas usage above 75% of quota, backup failures and expiring certificates. These thresholds are proposed operator policy. External alerts are not connected.
- Production API logs include status and duration for slow, throttled or failed responses. Never enable unrestricted header, cookie, body or query logging. Restrict proxy and OS error logs and review redaction and retention. The outbox polls four collections every three seconds even while idle. Measure ongoing Atlas transfer, poll traffic and connection usage. Shut down with SIGTERM and allow 40 seconds for service stop.
- Remaining issues include account existence disclosure on duplicate registration, process-local rate budgets, single-host failure, non-shared files, free-tier throttling, the privacy of historical records and small local load samples. Agree on registration privacy, retention, account recovery, abuse response and recovery targets before accepting personal data.

## Backup and rollback runbook

1. Agree on retention, a recovery point and a recovery deadline. Proposed baseline is nightly and before each release, seven daily and four weekly copies. Confirm an independently funded or pre-existing encrypted destination with enough space. Provider volume snapshots alone do not capture Atlas or satisfy independent backup requirements.
2. Freeze writes and stop notification workers for the target environment. Record UTC time, namespace, release digest, counts, indexes and reference lists. Account for session TTL expiry. Use compatible [mongodump](https://www.mongodb.com/docs/database-tools/mongodump/) with credentials loaded from a protected config, restricted to the target application database, with --archive and --gzip. Encrypt the archive and coordinated upload copy on protected storage. Compression alone is insufficient. Keep recovery keys separately and avoid command-line secrets.
3. Record SHA-256 of archives and individual files, ordered BSON digests, counts, index definitions and property references. Verify an independent encrypted copy. Use [mongorestore](https://www.mongodb.com/docs/database-tools/mongorestore/) on a separate empty instance with unique target namespaces and separate upload directories. Never target an active database. Compare hashes and indexes, account for TTL changes, exercise image reads, role protection and booking uniqueness. Check for pending notification events before enabling any worker. Record the time and outcome.
4. On a failed release, stop writes, retain the failed state and switch the current link and proxy configuration back to the last verified compatible release. Restart the API and verify readiness, authentication, existing file access, booking history and message privacy. This phase adds no schema migration. Do not overwrite current data for an application-only rollback.
5. For actual data loss, freeze writers, preserve new records and obtain recovery authorization. Restore off-line first, reconcile subsequent writes and switch the verified database and matching files together. Invalidate restored sessions and rotate credentials before reopening. Resume workers only after reconciliation. The old Windows Phase 12 local backup is not a production migration source.

## Local test evidence and outstanding gates

| Check | Result |
| --- | --- |
| Frontend and backend production builds, both lint commands, both npm audits | Passed. Zero known audit findings. Fresh release assembly also passed. |
| Full isolated Phases 1–12 | Passed in Chrome 159 and Edge 159. Includes authentication, roles, JWT expiration, CSRF, uploads, owner moderation, search, booking races, outbox recovery, private messaging, notification polling, six viewport widths, keyboard and reduced motion. |
| Local production-mode safeguards | Invalid secret, host, proxy, origin, storage and database startup cases rejected. Cross-environment database selection and insecure URI options rejected. |
| Caddy 2.11.9 | Both configs adapted. Only the private loopback staging config ran. Verified TLS with the temporary CA, SPA and asset handling, CSP, API routing, allowed and denied origins, login/logout cookie attributes and session revocation. |
| Readiness and persistence | HTTPS monitor passed normally and failed with missing storage. Private WebP content matched after an API listener restart. The eleventh failed login was throttled even with varying forwarded addresses. Expected 429 and 503 responses were logged. |
| Local lab timings | Chrome FCP 156 ms, LCP 456 ms. Edge FCP 180 ms, LCP 688 ms. Both CLS about 0.00084 and no observed long tasks. These are isolated samples without production traffic. |

The HTTPS smoke test used a Node TLS client and synthetic data. The browser suites used the existing isolated preview harness. Real browser cookies behind public TLS, deployed Atlas connectivity and native Linux Arm dependencies still need staging evidence. No Linux systemd execution, real mounted-volume reboot, DNS change, public certificate issuance, off-host alert delivery, production restore, capacity benchmark or production traffic test occurred. Docker was not running and is not required for this native deployment. Firefox, Safari, physical iOS and Android devices, assistive technology, high-latency links and full accessibility compliance remain unverified.

**Stop before provisioning until the conditions in the latest review are met.** Public production launch and any existing-data migration require independent decisions.

## 2026 දෙසැම්බර් 13 දින සිංහල සාරාංශය

### වැඩ නතර කළ ස්ථානය සහ නැවත ආරම්භ කිරීම

2026 දෙසැම්බර් 13 දින 13 වන අදියරේ දේශීය සූදානම් කිරීම අවසන් කර වැඩ තාවකාලිකව නතර කළෙමු. වෙනස්කම් GitHub හි `feature/production-deployment` ශාඛාවේ සුරැකේ. වැඩ නතර කිරීමට පෙර ඉදිරිපස සහ පසුපස යෙදුම් නැවත ගොඩනැගූ අතර කේත පරීක්ෂණ දෙකම සමත් විය. සජීවී සේවාවක් ආරම්භ කර නැත.

නැවත වැඩ ආරම්භ කරන විට ඉහත **Resume Phase 13** කොටසේ PowerShell විධාන අනුගමනය කරන්න. මුලින්ම සුරැකී නැති වෙනස්කම් තිබේදැයි බලන්න. දේශීය ශාඛාවේ සහ GitHub ශාඛාවේ අවසන් commit අංක දෙක සමාන බව තහවුරු කරන්න. වෙනසක් තිබේ නම් දත්ත ඉවත් නොකර හේතුව සොයා බලන්න. Dark Cinematic උපස්ථය එලෙසම තබන්න.

මීළඟ තීරණය වන්නේ පෞද්ගලික පරීක්ෂණ පරිසරයක් සකස් කිරීමට අවසර දීමයි. නොමිලේ ලැබෙන සම්පත්, කලාපය, වසම් නාමය, උපස්ථ ගබඩාව සහ අනතුරු ඇඟවීම් භාරගන්නා පුද්ගලයා නැවත තහවුරු කරන්න. අනුමැතියෙන් පසු කෘත්‍රිම දත්ත පමණක් භාවිත කරන්න. සජීවී සේවාව විවෘත කිරීම සහ පවතින දත්ත මාරු කිරීම සඳහා වෙන වෙනම තීරණ අවශ්‍ය වේ.

### 12 වන අදියර සහ දත්ත ආරක්ෂාව

12 වන අදියරේ වෙනස්කම් PR #10 මගින් develop ශාඛාවට එක් කළ බවත් GitHub Actions පරීක්ෂණ තුනම සාර්ථක වූ බවත් නැවත තහවුරු කළෙමු. PR #9 තවම විවෘතව ඇත. main ශාඛාව සහ Dark Cinematic උපස්ථය වෙනස් කර නැත. මුල් දත්ත සමුදාය සහ අතින් පරීක්ෂා කිරීමට භාවිත කළ දත්ත සමුදාය පෞද්ගලික උපස්ථ ලැයිස්තුව සමඟ සැසඳිණි. පෙර ඉවත් කළ තාවකාලික දත්ත සමුදා තුන නැවත නිර්මාණය කර නොමැත.

හිමිකරු අතින් පරීක්ෂා කළ කාණ්ඩ 15 ම සමත් බව තහවුරු කළද එම පරීක්ෂණ දත්ත සමුදායේ වෙන්කිරීම් වාර්තා නොතිබුණි. එදා ඉල්ලීම් යොමු කළ පරිසරය නිශ්චිතව තහවුරු කළ නොහැක. වෙනම ස්වයංක්‍රීය පරීක්ෂණවලදී පිළිගත් සහ අවලංගු කළ වෙන්කිරීම් සුරැකෙන බව තහවුරු විය. ඡායාරූප බාගැනීම අවලංගු කරන විට ඇති වූ දෝෂය සඳහා පෙර යෙදූ නිවැරදි කිරීමද නැවත පරීක්ෂා කළෙමු.

### යෝජිත සේවා සහ වියදම

කුඩා අත්හදා බැලීමක් සඳහා Oracle Cloud Always Free සේවාවේ Linux පරිගණකයක්, Caddy, Node.js 24 සහ MongoDB Atlas Free යෝජනා කෙරේ. පරීක්ෂණ සහ සජීවී පරිසර සඳහා වෙන වෙනම පරිගණක, දත්ත සමුදා, රහස් අගයන් සහ ගොනු ගබඩා භාවිත කළ යුතුය. සාමාන්‍ය භාවිතයේදී එකම HTTPS ලිපිනයෙන් වෙබ් අඩවිය සහ API සේවාව ලබාදෙන නිසා පිවිසුම් කුකී සඳහා දැනට ඇති ආරක්ෂක සීමා පවත්වාගත හැක.

සේවා සපයන්නාගේ කලාපයේ ඉඩ තිබේ නම්, නොමිලේ දෙන සීමා ඉක්මවා නොයන්නේ නම් සහ දැනටමත් වසම් නාමයක් හා වෙනම උපස්ථ ගබඩාවක් තිබේ නම් මූලික මාසික වියදම ඇමෙරිකානු ඩොලර් 0 ක් විය හැක. එය සහතික කළ මිලක් නොවේ. Oracle ගිණුම තහවුරු කිරීමට කාඩ්පතක් අවශ්‍ය විය හැක. භාවිතය අඩු පරිගණක නැවත ලබාගැනීමට සේවා සපයන්නාට හැකියාව ඇති අතර අඛණ්ඩ සේවා සහතිකයක් නැත. පරිගණක දෙකට යෝජිත ගබඩා ප්‍රමාණය නොමිලේ ලැබෙන 200 GB සීමාව සම්පූර්ණයෙන්ම භාවිත කරයි.

Atlas Free හි දත්ත හා දර්ශක සඳහා එක් පොකුරකට 0.5 GB සීමාවක් ඇත. ඡායාරූප වෙනම ස්ථිර ගබඩාවක තැබිය යුතුය. Render Free නැවත ආරම්භ කිරීමේදී දේශීය ගොනු අහිමි විය හැකි අතර නිෂ්ක්‍රීය කාලයකින් පසු පළමු ඉල්ලීමට ප්‍රමාදයක් ඇති වේ. එම නිසා දැනට පවතින ඡායාරූප හා දැනුම්දීම් ක්‍රමයට එය තෝරාගෙන නැත. ගාස්තුවක් ඇති වුවහොත් අනුමැතිය නොමැතිව ඉදිරියට නොයන්න.

### පරීක්ෂණ, උපස්ථ සහ ඉදිරි පියවර

ඉදිරිපස හා පසුපස යෙදුම් සාර්ථකව ගොඩනැගුණු අතර කේත පරීක්ෂණ සහ npm විගණන සමත් විය. Chrome සහ Edge මත භූමිකා අනුව ප්‍රවේශය, ඡායාරූප, ගැටෙන වෙන්කිරීම්, පණිවිඩ, දැනුම්දීම් සහ විවිධ තිර පළල පරීක්ෂා කරන ලදී. දේශීය HTTPS පරීක්ෂණයේදී අනවසර මූලාශ්‍ර අවහිර වීම, පිවිසුම් සැසිය අවසන් කිරීම, ගොනු ගබඩාව අක්‍රිය වූ විට අනතුරු ඇඟවීම සහ අධික පිවිසුම් උත්සාහ සීමා කිරීම තහවුරු විය. අනුමත කොළ සහ සුදු වර්ණ, Poppins අකුරු රටාව සහ සජීවී ශීර්ෂය වෙනස් කර නැත.

සැබෑ Linux සේවාදායකය, Atlas සම්බන්ධතාවය, DNS, පොදු TLS සහතිකය, ජංගම උපාංග, Firefox, Safari, තිර කියවනය සහ අධික පරිශීලක බර යටතේ ක්‍රියාකාරීත්වය තවම පරීක්ෂා කළ යුතුය. සජීවී සේවයට පෙර දත්ත සහ ඡායාරූප එකම කාලයකදී සංකේතනය කර උපස්ථ ගෙන වෙනම පරිසරයක ප්‍රතිසාධනය කළ යුතුය. SHA-256 අගයන්, දර්ශක සහ ගොනු සම්බන්ධතා සැසඳීමෙන් පසුව පමණක් ප්‍රතිසාධනය පිළිගන්න. යෙදුමේ පමණක් දෝෂයක් ඇති විට දත්ත වෙනස් නොකර පෙර සාර්ථක අනුවාදයට ආපසු යන්න.

මීළඟ පියවර වන්නේ කෘත්‍රිම දත්ත පමණක් භාවිත කරන පෞද්ගලික පරීක්ෂණ පරිසරයක් සඳහා අනුමැතිය ලබාගැනීමයි. කිසිදු සේවාවක් මිලදී ගෙන නැත. දේශීය ගිණුම්, රහස් අගයන් හෝ ඡායාරූප පිටතට යවා නැත. වෙබ් අඩවිය මහජනතාවට විවෘත කර නැත.

</details>
