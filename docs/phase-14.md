# Phase 14 — Production readiness and launch handbook

**Decision on 18 December 2026: private development integration candidate. Public launch is blocked.** No new service, permission, plan, domain, migration, staging deployment or public launch was performed. Use [the bilingual handbook index](index.md), [API reference](api.md), [draft policies](launch-policies.md) and [Phase 13 evidence](phase-13.md) with this runbook.

## Verified baseline and release boundary

Fetched origin, verified clean develop at `9b831814eddaa9f6eb15bc62775ff59058d38af1` after [PR #12](https://github.com/Dhanuka2552/Bodima/pull/12), retained the existing stash and created `feature/final-production-readiness`. Starting main refs were local 71d5470 and remote b7af8d3. They intentionally differ. Do not synchronize or push main. Check the [Actions history](https://github.com/Dhanuka2552/Bodima/actions) for the final integration SHA and results.

Private Bodima-staging remains at `acb5c21d6773ecc1851de3831268e27e78ce7651`. Local changes have not reached Render. A successful develop merge authorizes neither staging nor production deployment.

## Changes and technical review

- The deployment database guard requires a separate Atlas SRV hostname pin, TLS, an exact bodima_production path and restricted query options. Reject staging hosts. The seed command now refuses deployment and nonlocal targets before connecting. Use only the documented local bodima URI for seeding.
- Production uses a separate Linux service, loopback proxy, a single exact HTTPS origin and authenticated Cloudinary IDs under bodima/production/properties. Staging IDs remain under bodima/staging/properties. The production profile rejects Render, staging passwords, onrender.com origins, a local upload path and the reserved example.com origin. Never convert the private Render service into a public service. Use separate provider accounts or environments and scoped credentials. A path prefix alone cannot limit an API key.
- Production rejects a mismatched Host before API routing. An anonymous wrong-host local Render fixture now explicitly verifies 403, no Basic challenge, noindex and baseline headers. The three earlier valid same-origin live variants reached the gate (401). Proxy normalization is possible but unproven. The separate origin denial is live verified. Do not use unrelated hosts to try to force a rejection.
- Preserved Poppins, brand colors, layout and “Find your second home.” Added a same-origin favicon, route titles and production noindex headers for private paths. The release packager allows the named icon. Keep staging noindex and authentication. Before launch verify the canonical domain, crawler handling for expired or unknown listings, search previews, sitemap and canonical URLs. The SPA still serves a shell for deep links. No server-rendered listing metadata is claimed.
- Verified bcrypt and password byte limits, role checks, eight-hour signed sessions backed by revocable records, logout, strict secure cookies, CSRF, exact origins and denial headers. Registration discloses duplicate accounts. No verified email, password recovery, administrator MFA, abuse case system or end-user deletion flow exists. Resolve these risks or document owner-approved mitigations before public traffic.
- Owner listing mutations require ownership. Material changes return to review. Admin decisions match pending status and revision. Accepted date conflicts use partial unique day indexes and pending-state updates. Availability is independently owner managed. Participant and recipient filters protect communications. Uploads are limited to six still JPEG, PNG or WebP files, 4 MiB per file and 16 million pixels, decoded and re-encoded. One cloud upload request per process is admitted. Audit failed cleanup by reference before any removal.
- Search uses text, rent, date and amenities indexes. Request and message history use scoped sort indexes. Deep skip, exact location matching, unpaginated legacy lists, counts, polling and image buffering need representative tests. Capture sanitized explain plans for common filters before public scale. No throughput guarantee follows from local timings.
- Logging review found fixed startup diagnostics and route status logs. Restrict operator access. Never record bodies, full URLs, cookies, authorization, database strings, signed links or passwords. Image reconciliation IDs are internal. Keep recovery artifacts outside Git.

### Rate policy

| Scope | Quota |
|---|---|
| Failed staging challenges | 20 per 15 minutes per IP group |
| Registration and failed login | 8 and 10 respectively per 15 minutes per IP group |
| Failed profile edits | 10 per tenant per 15 minutes |
| Owner changes and booking/inquiry changes | Separate budgets of 40 per 15 minutes per account |
| Conversation sends | 20 per minute per account |

Keep the in-memory guard before atomic Atlas updates. The instance budget bursts to 32 then refills at 10/s, plus successful refunds. Database and budget failures return 503. Enforced quotas return 429. Observe Retry-After. Seven keyed partitions of 16,384 slots cap growth at 114,688 documents (about 56 MiB at 512 bytes including indexes as a planning estimate). Collisions can cause conservative denials. Server time resets expired windows even before asynchronous TTL removal. Review multi-instance aggregate load and unprotected public reads before scaling. Limit abuse at the trusted edge without accepting client-supplied forwarding chains.

## Recovery evidence and procedure

**PASS for the current staging snapshot.** The protected, versioned Phase14-acb5c21-01 exporter is outside Git beside the earlier utility. The old 351,506-byte archive still matches its Phase 13 SHA-256. The new exporter checks an exact eight-collection inventory, the two counter index definitions including expiresAt TTL zero, durable index counts and key integrity constraints. It excludes counter rows and rejects unexpected collections. It compares two reads of durable BSON, indexes and Cloudinary metadata. This detects drift but does not provide a transactional cross-provider snapshot. Pause writes during a real backup window.

| Evidence | Observed |
|---|---|
| New encrypted archive | 351,976 bytes, AES-256-GCM with scrypt and fresh salt and nonce |
| SHA-256 | `cf2088cbacbd9d24202ab4dea5e5a99cbb963ca509fc402cee27ab67dc4a0f76` |
| Durable documents / indexes | users 6/2, properties 2/8, bookings 1/6, inquiries 1/4, notifications 5/3, messages 0/4, auth_sessions 0/3 |
| Recovery comparison | 15 documents, 30 original indexes, 15 checked links, two WebP originals totalling 255,840 bytes. The extra tenant is the authorized Phase 13 fixture. |
| Volatile state | Empty rate_counters regenerated with primary and TTL indexes. Preserve the schema, discard stale quotas. |
| Drill | Stable source reads, independent checksum comparison, authenticated readback, isolated authenticated loopback MongoDB restore, BSON and index comparison, image SHA checks and decoding passed. Temporary data removed. Empty collections prove structure only. |

The new archive was necessary to cover the additional tenant and tested counter schema. The local MongoDB localhost bootstrap rejected a narrower initial role. The existing disposable-server bootstrap was retained. No Atlas privileges changed. The measured encryption-through-restore check took 1.573 seconds for this tiny sample, excluding remote collection, user input and provisioning. Phase 13 additionally established signed retrieval and re-import in a temporary Cloudinary namespace. Provider-managed version restoration remains untested.

### Operator runbook

1. Restrict the local recovery directory to the operator, keep the independent passphrase in a separate password manager and keep the original copies immutable. Use Windows with the reviewed Node dependencies, MongoDB binary and the protected utility. From its own directory run the reviewed masked launcher. Existing snapshot selects restore. An empty, newly versioned folder containing only the reviewed scripts selects backup. Never change names to overwrite a previous snapshot. The scripts are staging-only.
2. Check available storage and provider quotas before each run. The exporter buffers data and has a 100 MiB asset safety ceiling. It verifies strict relationships. Legitimate retained references to deleted listings may require a reviewed history-aware reconciliation before backup. Never remove records to make a check pass.
3. For an independent copy, obtain approval for a physically separate encrypted drive or controlled encrypted vault. Create a new date-and-SHA folder. Copy ciphertext and checksum only. Compare source and destination with `Get-FileHash -Algorithm SHA256` against the independently recorded hash. Protect the recovery tools separately. Never colocate the passphrase. Disconnect, store off site and log custody. Authenticate and restore a readback copy on an isolated authorized machine before counting it as recoverable. **No external transfer or independently stored copy was verified.**
4. Production needs a separate reviewed exporter pinned to production hosts, IDs and image namespace, its own credentials and a larger streaming or managed backup method. Do not direct the staging script at production. Restore first to a new empty isolated target. Check all indexes, ownership, participants, accepted date uniqueness, notification recipients, orphan history, image references, hashes and signed access. Revoke restored sessions, rotate affected secrets and keep admission restricted through at least one full 15-minute quota window. Reapply approved deletion decisions before reopening.
5. Proposed objectives pending owner acceptance: nightly backups with a maximum 24-hour recovery point only after scheduled copies work, plus pre-change snapshots and monthly drills. Budget 15–30 minutes for application rollback and 2–4 hours for small data recovery and validation with available operators and infrastructure. Larger restores and provider outages may take longer. These are targets, not measured service guarantees. No automated backup schedule or retention policy was activated.

## Capacity, costs and monitoring

Phase 13 measured 5,519 data bytes plus 1,003,520 index bytes in the staging database (about 0.96 MiB). That is a historical database sample. Cluster-wide peaks are unknown. The new export verified the TTL schema and two original images. It does not measure peak connections, image delivery, transformations, CPU or uptime.

| Option | Monthly USD planning estimate | Decision |
|---|---|---|
| Existing private pilot | 0 incremental inside free allowances | Keep synthetic use limited. Render Free sleeps after 15 idle minutes and may need about a minute to wake. Local disk is ephemeral. Atlas M0 and Cloudinary are shared-quota services. |
| Dedicated application host and database | 12 for a 2 GiB Linux VM plus dedicated Atlas from 56.94, approximately 68.94 before extras | Baseline for validation, still a single application host. Separate image environment required. |
| Add Cloudinary Plus at monthly list price | 68.94 + 99 = 167.94 | Illustrative only. Confirm environment isolation, region, backups and current plan entitlements before approval. |

Prices exclude tax, domain, egress, monitoring, disks, backup storage, support and redundancy. No purchases or upgrades. Render paid compute is an alternative requiring its own reviewed production profile. Current production code rejects Render. Use [Render Free](https://render.com/docs/free), [Render pricing](https://render.com/pricing), [VM prices](https://www.digitalocean.com/pricing/droplets), [Atlas pricing](https://www.mongodb.com/pricing) and [Cloudinary plans](https://cloudinary.com/pricing) when budgeting.

### Single provider dashboard checklist

Record UTC range, region, peak, sustained value, quota and owner in a private operations log. Use 24-hour and seven-day views where available and the full plan accounting window for bills. Collect the missing readings before sizing. Never grant extra access for a chart.

1. [Render Dashboard](https://dashboard.render.com/) → workspace → Bodima-staging → [Metrics](https://render.com/docs/service-metrics/) → Application Metrics for memory and CPU, Network for outbound volume. Compare Events and Logs for starts, out-of-memory exits, health failures and first healthy response after idle. Check workspace Billing for compute hours, bandwidth and build minutes. Record unavailable charts explicitly.
2. Atlas → staging project → Database → Clusters → staging cluster → [Metrics](https://www.mongodb.com/docs/atlas/monitor-cluster-metrics/) → Logical Size, Connections, Opscounter and Network. Compare [M0 limits](https://www.mongodb.com/docs/atlas/reference/free-shared-limitations/) of 0.5 GB storage, 500 connections, 100 operations/s and 10 GB each direction per rolling seven days. Check totals rather than extrapolating a peak. Browse Collections → bodima_staging → rate_counters → Indexes. Confirm expiry TTL zero and inspect counts after quiet windows without exporting identifiers.
3. Cloudinary Console → select staging product environment → Dashboard → credit usage → Reports. Record storage including derivatives, delivery bandwidth and transformations for the plan window and check authenticated asset counts in Media Library. Free lists 25 monthly credits. Check combined consumption rather than treating credits as independent allowances.
4. Review daily and after releases. Investigate 70% usage, less than 60 MB Atlas headroom, CPU or memory over 75% for ten minutes, warm p95 above two seconds for five minutes, repeated 429s, unexpected 503s or growing expired rows. At 85% quota use, repeated restarts, two consecutive readiness failures or a failed backup, pause expansion and page the operator. Reduce polling, tune queries and cache only eligible public data. Require new budget approval and isolated load evidence before adding instances. Use the same host metrics on the eventual Linux service. No live load test or uptime claim.

## Deployment after separate approval only

The following is a proposed Linux deployment. Do not execute against staging. First approve the release SHA, provider budget, production domain, legal content, secrets custodian, backups, alerts and rollback contact.

1. Provision a separate patched Linux host, DNS and HTTPS endpoint, a dedicated Atlas cluster and separate Cloudinary environment. Allow only restricted operator administration and public HTTP/HTTPS at the edge. Keep Node loopback-only. Restrict database network access to the host's approved egress and give the application readWrite only on bodima_production with required index privileges. Start empty. Never seed, clone staging or copy synthetic users.
2. Install Node 24, npm and Caddy. Prepare a non-login bodima-production user and group. Create /opt/bodima/production/releases and /etc/bodima with restricted ownership. Use an independent unprivileged build account. From a clean checkout of the exact approved SHA run the following.

```sh
npm ci --prefix backend
npm ci --prefix frontend
npm audit --prefix backend
npm audit --prefix frontend
npm run lint --prefix frontend
frontend/node_modules/.bin/eslint --config frontend/eslint.config.js backend/src
node backend/deploy/build-release.mjs
```

3. Inspect the printed release directory and record a SHA-256 manifest. Transfer only that directory into /opt/bodima/production/releases/RELEASE_SHA. As an unprivileged installer run `npm ci --omit=dev --prefix backend` there. Verify sharp and bcrypt load on the target. Make the release read-only for the service, grant Caddy traversal and read access to frontend/dist only, record the prior current link, then atomically switch the current symlink using a new temporary link and `mv -T` on the same filesystem. Never overwrite a real directory.
4. Install /etc/bodima/production.env privately from [the template](../backend/deploy/production.env.example) with root-only permissions. Required names are NODE_ENV, DEPLOYMENT_ENV, HOST, PORT, TRUST_PROXY, APP_ORIGINS, PRODUCTION_ATLAS_HOST, MONGODB_URI, JWT_SECRET, CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET. Use a fresh random JWT secret of at least 32 bytes encoded as hex. Pin the production Atlas hostname independently and one exact HTTPS origin. Exclude Render settings, staging secrets, CLOUDINARY_URL and local upload paths. Never use Vite variables for secrets.
5. Install [bodima-production.service](../backend/deploy/bodima-production.service) in /etc/systemd/system. The older template unit requires local uploads and must not be used for this production profile. Install [site.caddy](../backend/deploy/site.caddy) beside the reviewed [production Caddyfile](../backend/deploy/Caddyfile.production) at /etc/caddy/Caddyfile, replacing the placeholder host. Validate with `caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile`. Keep external traffic restricted during validation. Run `systemctl daemon-reload`, `systemctl enable --now bodima-production.service` and reload the approved Caddy configuration. Confirm database and index startup before traffic.
6. For the first administrator use a one-time restricted process with independently verified production NODE_ENV, DEPLOYMENT_ENV, MONGODB_URI and PRODUCTION_ATLAS_HOST. Inject BODIMA_ADMIN_NAME, BODIMA_ADMIN_EMAIL, BODIMA_ADMIN_PHONE and BODIMA_ADMIN_PASSWORD from secure input. From the release backend run `node dist/admin/create-admin.js` once. Never use a shared shell history or pass secrets as arguments. Remove inputs, confirm the intended new identity, test logout and deny public role elevation. The CLI refuses an existing email. Plan supervised recovery and administrator MFA.
7. Install the existing bodima-ready@ service and timer templates with /etc/bodima/production-monitor.env containing CHECK_ORIGIN and only if necessary CHECK_CA_FILE. Verify the probe once, wire failure notification to the on-call operator and enable bodima-ready@production.timer after approval. Check health, database readiness and a real signed image separately. A timer alone does not alert anyone.

### Smoke tests and rollback

- With access restricted, check DNS, certificate chain, HTTP redirect, exact host denial, CSP, HSTS, noindex on private pages, public metadata, /api/health, /api/ready, sign-in and logout invalidation, CSRF and role denials. Use approved test identities isolated from business data. Verify listing review, non-owner denial, a signed image, search, availability, conflicting booking rejection, private inquiries and notifications. Do not exhaust shared quotas. Check mobile keyboard order, empty states and failed-request recovery.
- For a failed application release, stop admission, preserve sanitized evidence and confirm schema compatibility. With rollback authority point current back to the recorded known-good **production** release, restart bodima-production, verify readiness and repeat smoke tests. The first production release has no previous release. Keep it closed if it fails. Never use the staging SHA as an assumed production rollback.
- For data damage, freeze writes, capture a protected incident snapshot and restore into a separate clean target with operator approval. Reconcile changes after the recovery point before switching. Do not restore over live storage. For credential exposure revoke and rotate affected secrets, invalidate sessions, check access logs and involve the designated incident and privacy owners. Record UTC timeline, affected data, containment, owner-approved communications, corrective actions and a follow-up drill.

## Verification and approval register

| Status | Evidence |
|---|---|
| PASS | Both TypeScript builds, frontend and backend lint, npm audits with zero reported vulnerabilities, clean release packaging and Caddy configuration adaptation. |
| PASS | Isolated production profile and host guard, invalid startup secret redaction, mock Render/Cloudinary authorization, local HTTPS and session tests, MongoDB concurrency, restart, failure, expiry and physical TTL deletion. |
| PASS | Isolated API suite covered search, roles, upload errors, approval, favorites, bookings, overlapping decisions, conversation ownership, notification delivery and retries. Chrome initially disconnected in the sandbox. Added timeouts and disconnection handling. A fresh isolated run passed at 320, 390, 768, 1280, 1440 and 1920 pixels, including keyboard, reduced motion, mobile navigation, title, icon, booking persistence, messaging and history errors. |
| PASS, prior evidence | Phase 13 live staging gate, origin 403, encrypted recovery, ownership, authenticated Cloudinary re-import, persistent rate enforcement through restart and expiry, mobile and data persistence checks. No unnecessary live repetition. |
| NOT TESTED | Phase 14 on real hosting, production capacity, actual public TLS, real administrator creation, new production backup infrastructure, complete assistive technology audit, Safari and Firefox. |
| BLOCKED | Off-device recovery confirmation, complete provider metrics and final business, security and launch approvals. |

### Final owner checkpoint

- [ ] Confirm independent backup destination, restore proof, production backup scheduling, retention, RPO/RTO and recovery custodian.
- [ ] Complete the dashboard checklist, cost review, acceptable peak traffic, alert routing and response coverage.
- [ ] Approve and publish policies and actual contacts. Test reporting, moderation, deletion, account recovery and administrator access controls. Resolve screen-reader, keyboard and cross-browser findings.
- [ ] Authorize a separate protected staging candidate test before any public release. Verify the merged application on a reviewed build, without opening staging. For the production-only profile use an isolated rehearsal host and dedicated empty test resources.
- [ ] Approve the domain, DNS, production-only resources and credentials, Linux rehearsal, rollback target, smoke results and exact public release SHA in writing. No main merge or public launch is implied by development integration.

## සිංහල සාරාංශය

14 වැනි අදියරේදී නිෂ්පාදන දත්ත සමුදාය, වෙබ් ලිපිනය සහ ඡායාරූප ගබඩාව පරීක්ෂණ පරිසරයෙන් වෙන් කිරීමට පාලන එක් කළෙමු. පරීක්ෂණ දත්ත නිෂ්පාදන පරිසරයට ඇතුළත් කිරීම අවහිර කළෙමු. සංකේතනය කළ නව උපස්ථය වෙනම පරිසරයක ප්‍රතිසාධනය කර ලේඛන 15, මුල් දර්ශක 30, සම්බන්ධතා 15 සහ ඡායාරූප දෙක තහවුරු කළෙමු. තාවකාලික ගණක හිස්ව නැවත සෑදුවෙමු.

දේශීය පරීක්ෂණ හා Chrome පරීක්ෂණ සාර්ථක විය. නිෂ්පාදන සේවාව සැබෑ භාවිතයට ප්‍රමාණවත් බව තවම තහවුරු කර නැත. වෙනත් උපාංගයක උපස්ථය, සේවා භාවිත මිනුම්, සම්බන්ධතා, ප්‍රතිපත්ති, ගිණුම් ප්‍රතිසාධනය සහ අවසාන අනුමැතිය අවශ්‍යයි. නව ගෙවීම් සේවාවක් ආරම්භ කර නැත. මහජන භාවිතයට විවෘත කර නැත.
