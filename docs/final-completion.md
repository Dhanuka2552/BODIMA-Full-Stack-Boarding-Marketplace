# Final zero-cost completion · අවසාන වියදම් රහිත අදියර

**Scope.** Portfolio release candidate for private staging. The application continues to support Sri Lankan boarding searches, reviewed listings, reservations, participant conversations and notifications. No payment facility, external email delivery or public launch is included. This chapter updates the [handbook](index.md), [API](api.md), [policy drafts](launch-policies.md) and [production runbook](phase-14.md). Retain Phases 1–14 as dated evidence.

**අරමුණ.** පෞද්ගලික පරීක්ෂණ සඳහා සකස් කළ මෙම සංස්කරණයට ගිණුම් ආරක්ෂාව, පැමිණිලි, සහාය ඉල්ලීම් සහ ප්‍රතිපත්ති කෙටුම්පත් එක් කර ඇත. මහජන සේවාවක් ලෙස දියත් කිරීමට වෙනම තීරණයක් අවශ්‍යයි.

## 1. Source and architecture · කේත සැලැස්ම

- Phase 13 PR #12 established private staging. Phase 14 [PR #13](https://github.com/Dhanuka2552/Bodima/pull/13) merged at `1f047bc5c33ed5c59059353f2af4bd4e7cccc32b`. The final branch `feature/final-zero-cost-completion` started there after fetch, clean-tree and stash checks. Review the [branch comparison](https://github.com/Dhanuka2552/Bodima/compare/1f047bc5c33ed5c59059353f2af4bd4e7cccc32b...feature/final-zero-cost-completion) and [workflow history](https://github.com/Dhanuka2552/Bodima/actions) for the integration record. No release to main is part of this workflow.
- Frontend React routes are in [Site](../frontend/src/Site.tsx). [Account security](../frontend/src/auth/Security.tsx), [support](../frontend/src/Support.tsx) and [policies](../frontend/src/Policies.tsx) use the existing account client, dashboard, accessible labels and BODIMA styles. The existing frontend data, tenant, owner, requests, communication and admin directories own their respective views and API calls.
- Backend Express starts in [index](../backend/src/index.ts). [Authentication](../backend/src/auth/router.ts) runs origin and CSRF validation before [security actions](../backend/src/auth/security.ts) and [support cases](../backend/src/support.ts). The server rechecks the session, role, identity and permissions independently of navigation. Mongoose initializes indexes before listening.
- The browser uses same-origin HTTPS on staging. The Render Basic gate remains separate from application authentication. Atlas stores documents. Cloudinary stores authenticated originals. Reports reference existing listings or conversations and do not copy message histories or accept files.

ඉදිරිපස React අතුරුමුහුණත භාවිත කරයි. පසුපස Express සේවාව සැසිය, භූමිකාව සහ දත්ත ප්‍රවේශය පරීක්ෂා කරයි. වාර්තාවක් යැවීමෙන් පරිපාලකයාට මුළු පෞද්ගලික සංවාදයම පිටපත් නොකෙරේ.

## 2. Account lifecycle · ගිණුම් ආරක්ෂාව

1. Sign in → Your account → Change password. Enter the current password and confirm a different new password. Passwords require at least 12 characters and at most 72 UTF-8 bytes. An atomic hash replacement increments the user's hidden credentialVersion, consumes any pending recovery and invalidates earlier JWTs across devices. Legacy accounts default to version zero. Old session rows cannot authenticate with stale tokens and expire by TTL. Log in again after a successful change.
2. Login → Forgot password opens /recovery. Without approved delivery, the capability is false and the interface explains that no email will be sent. There is no public token retrieval route, fallback password, emailed code in logs or environment switch that exposes codes. An operator cannot reset a stranger's password through support.
3. The local integration test injects a memory-only mailbox under NODE_ENV test, with no deployment profile. Run `node test/completion.mjs` from backend after building with a loopback MongoDB service. It generates synthetic users and passwords. A valid request sends the same 202 response before account lookup. Only eligible non-admin users get a 256-bit random code through the injected mailbox. Only its SHA-256 digest and a 15-minute deadline go into the user document. An atomic, expiry-checked update prevents replay and concurrent redemption. Changing email invalidates pending codes. Expired metadata may persist until the next update. Never put a TTL deletion index on users.
4. Live email is **blocked** pending verified ownership, an approved delivery channel, secure retry handling, sender setup and an abuse review. Keep the test adapter restricted. Do not send codes to an address supplied in a support case. Duplicate registration still discloses an existing email and needs review before public release.
5. Administrator sessions last 30 minutes, including a maximum age check on earlier sessions. Other sessions last eight hours. Admin self-registration, self-service email recovery and self-deletion requests are excluded. Case decisions need a current password and reject the reviewer’s own cases. Administrative MFA and independent emergency recovery remain launch requirements.

මුරපදය වෙනස් කළ පසු පැරණි සියලු සැසි අවලංගු වේ. අලුත් කේතය විනාඩි 15ක් ඇතුළත එක් වරක් පමණක් භාවිත කළ හැකිය. එය දැනට දේශීය පරීක්ෂණයකට සීමා වේ. සැබෑ ඊමේල් පණිවිඩ යැවීම සක්‍රිය කර නැත. පරිපාලක සැසිය විනාඩි 30කින් අවසන් වේ.

## 3. Support, reporting and deletion · සහාය සහ වාර්තා

| Action | Follow-up |
|---|---|
| Footer → Support and reports | Signed-in users submit a private support request, describe an incident or report a listing by ID. View your own history and the decision there. Guests can read guidance and sign in. There is no approved external contact address. |
| Property → Report this listing | The server verifies the listing is published and available. If it has disappeared, submit a general support request with the relevant details. |
| Conversation → Report this user | The server derives the other participant from a conversation the requester belongs to. No client-supplied subject is trusted. A free-text user report is also possible without a thread. |
| Your account → Request account deletion | Confirm intent and current password. One open deletion request per user. Withdraw an open request through Support. No account, reservation or history is erased. |
| Admin → Support and reports | Inspect a case, verify the evidence, enter a requester-visible reply and confirm the decision with the current password. Resolved, declined or referred cases leave the open queue. A deletion request may only be referred or declined. Referral is a handoff, not confirmation of erasure. |

Treat replies as visible to the requester. Do not include internal evidence, credentials or other users' contact details. A decision records a status, reviewer and time. It does not automatically hide listings, suspend people or execute deletion. Arrange assigned human follow-up for referrals and appeals before public use. Establish identity checks, retention, linked booking and conversation handling, session revocation, image removal and backup re-deletion rules separately.

**Database change.** support_cases stores requester, kind, optional details, propertyId, inquiryId, subject, status, response, reviewer, decidedAt and timestamps. Four indexes include the primary ID, requester chronology, queue chronology and a partial unique requester index for open deletion requests. Case updates require open status. The requester sees a restricted projection. Reports and replies are rendered as text. No account migration is needed. User credential fields are optional for old records and excluded from normal queries.

**Quota update.** In addition to the Phase 14 table, per 15 minutes allow four recovery requests and eight resets per IP group, six password/deletion actions, ten case submissions or withdrawals and six review attempts per relevant account. Twelve scopes now cap counter slots at 196,608, about 96 MiB at the earlier planning allowance of 512 bytes each. Review at least 100 MiB of free storage plus business growth before expanding use. This is an estimate and does not bound the number of support records. Monitor queue depth, case storage and abuse. No silent case purge is enabled.

වාර්තා යැවීමට ගිණුමට පිවිසෙන්න. දැන්වීමකින් හෝ සංවාදයකින් අදාළ වාර්තාව ආරම්භ කළ හැකිය. යැවූ ඉල්ලීම සහ පිළිතුර සහාය පිටුවේ බලන්න. ගිණුම මකා දැමීමට ඉල්ලීමක් යැවූ පමණින් දත්ත ඉවත් නොවේ. විවෘත ඉල්ලීම ආපසු ගත හැකිය. මකා දැමීමට පෙර වෙන්කිරීම් සහ අදාළ දත්ත සම්බන්ධයෙන් වෙනම සමාලෝචනයක් අවශ්‍යයි.

## 4. Verification register · පරීක්ෂණ

- **PASS locally.** Frontend and backend TypeScript builds, both lint checks, zero reported npm audit vulnerabilities, release packaging, production isolation, startup diagnostics, mocked Render gate and image checks. Isolated security tests cover disabled delivery, uniform responses, expiration, a simultaneous single-use race, throttling, CSRF, invalidation on two devices, admin lifetime and exclusion, reporting scope, password-confirmed decisions, duplicate and withdrawn deletion requests and retained booking and inquiry records.
- **PASS locally.** Isolated application regression and Chrome widths 320, 390, 768, 1280, 1440 and 1920. Existing keyboard, mobile, navigation, retry and reduced-motion checks and new policy routes, recovery notice, form labels, listing report, withdrawal and admin resolution. The CI browser test additionally checks the support textbox and button names through Chrome's accessibility tree.
- **Prior evidence reused.** Phase 13 live rate-window persistence, real image recovery, staging security and Phase 14 authenticated restoration. No extra live quota or production load tests.
- **NOT TESTED.** This release on Render, live email and provider delivery, Safari, Firefox, actual screen readers, physical device coverage for the new forms and independent off-device recovery. Check real reading order, zoom, focus, form errors, mail delivery and suspended-session behavior before a public launch.
- **BLOCKED for commercial operation.** Owner approval of policies and support contacts, staffed abuse/deletion processes, independent backup custody, monitoring and capacity evidence, administrator MFA, verified recovery delivery and approval for production infrastructure. No subscription or paid resource was added.

දේශීය පරීක්ෂණ සඳහා කෘත්‍රිම ගිණුම් පමණක් භාවිත කළෙමු. සැබෑ තිර කියවනයක්, නව සංස්කරණය සජීවීව සහ වෙනත් උපාංගයකින් ප්‍රතිසාධනය තවම පරීක්ෂා කර නැත.

## 5. Backup handoff · උපස්ථය

Both original archive hashes matched their sidecars and recorded values. The Phase 14 snapshot is 351,976 bytes. Expected SHA-256 is `cf2088cbacbd9d24202ab4dea5e5a99cbb963ca509fc402cee27ab67dc4a0f76`. The earlier authenticated restore recovered 15 durable records, 30 durable indexes, 15 links and two WebP originals. The counter collection was rebuilt empty with two indexes. The original protected utility passed syntax review. Its prior successful restore evidence was reused. No passphrase was requested.

**Use the matching utility.** Keep Phase14-acb5c21-01 for the earlier schema. Use the private Final-Support-01 utility for the deployed schema including support_cases. See section 7 for the verified recovery point. Never point these utilities at production. Keep them out of the repository.

1. Obtain explicit approval for a physically separate encrypted device. No approved destination was identified. Do not count a second partition on the same machine.
2. In a fresh versioned directory on that device, copy only snapshot.bd13 and snapshot.bd13.sha256. Set the file manager to refuse overwrites. Keep the passphrase in a separate password manager. Do not include the archive or any password in the PDF, GitHub or chat.
3. On the destination run `Get-FileHash -Algorithm SHA256 -LiteralPath .\snapshot.bd13`. Compare every character against the independent expected value above and the sidecar. If anything differs, stop and keep both copies.
4. Read the copy back into a new operator-only recovery folder with the matching reviewed scripts and prerequisites from Phase 14. Confirm the snapshot is present before starting the masked launcher in that folder so it selects restore. Run only against an isolated machine with the required local MongoDB binary and trusted dependencies. Check authenticated readback, record and index totals, links, image hashes, restore success and scratch cleanup. Log date, custody and result. Eject and store separately. Do not overwrite the source on failure.

වෙනම සංකේතනය කළ උපාංගයක් අනුමත කළ පසු පැරණි ගොනු නොලියා නව ෆෝල්ඩරයකට පිටපත් කරන්න. මුරපදය වෙනම තබන්න. SHA-256 සසඳා, එම පිටපතෙන් හුදෙකලා පරිසරයකට ප්‍රතිසාධනය කරන්න. දැනට වෙනත් උපාංගයකට පිටපත් කර නැත.

## 6. Private Render approval gate · පෞද්ගලික පරීක්ෂණ සේවාව

**Wait for explicit operator approval.** Verify the exact merged SHA from the successful develop push run and compare it to the release handoff. Never substitute the latest branch tip.

1. Open [Bodima-staging](https://dashboard.render.com/web/srv-dchuhaks728c7383q8p0). Confirm service ID srv-dchuhaks728c7383q8p0, deployed baseline acb5c21, repository, Free plan, available usage and auto-deploy off. Preserve Basic authentication, Atlas and Cloudinary. No new environment variable or email service is required. Confirm a current recovery point and an idle test window.
2. After approval use [Manual Deploy → Deploy a specific commit](https://render.com/docs/deploys#deploying-a-specific-commit). Paste the full approved merge SHA. Check the displayed commit before Deploy Commit. If Render rejects the SHA on its linked branch, stop and request a separate configuration decision. Do not switch branches or alter settings automatically.
3. Verify both builds, MongoDB and index startup including support_cases, Live and the exact SHA. Confirm health 200, anonymous challenge 401, authenticated readiness 200, disallowed origin 403, CSP, HSTS and noindex. Do not force quota failures.
4. With dedicated disposable accounts, test login, search and authorized images. Check recovery unavailable without code disclosure. Sign into two sessions, change the test password, expect both old sessions to fail and the new password to work. Submit a listing report and a participant report. Another tenant cannot read them or open the admin queue. Review one as admin and check the requester's reply. Submit and withdraw a deletion request and verify history is unchanged. Review the draft notices at small and desktop widths and log out. Do not alter existing users or business records.
5. Record metrics and run the matching post-release encrypted backup and restore before ongoing use. No live verification is implied by this checklist.
6. If startup, isolation or session safety fails, stop testing and restrict access. Preserve sanitized evidence. Obtain approval to return only the application to `acb5c21d6773ecc1851de3831268e27e78ce7651`. Leave the new collection and user fields intact. **Older code ignores credentialVersion.** Before exposing the older application, arrange separately approved session invalidation, for example a JWT secret rotation, or keep access restricted through expiry of all prior sessions. Verify the gate, health, image ownership, session invalidation and data counts. Never restore over live data or roll back automatically.

නව සංස්කරණය යෙදවීමට පෙර වෙනම අනුමැතිය ලබාගන්න. නිවැරදි commit අංකය පරීක්ෂා කරන්න. පරීක්ෂණ පිවිසුම් ආරක්ෂාව අක්‍රිය නොකරන්න. පෙර සංස්කරණයට යන විට පැරණි සැසි නැවත ක්‍රියාත්මක නොවන ලෙස පළමුව ආරක්ෂා කරන්න. මහජන භාවිතයට විවෘත කිරීම අනුමත කර නැත.

## 7. Private live verification · 2026-12-19

The operator reported a successful 65-second Render deployment of `8398f15f3ded094b1899be9dc790caa97d5fd6e6` to Bodima-staging, including build, MongoDB connection, index initialization, port 10000 and Live status. The earlier deployment instructions are historical for this release. The HTTP checks below verify behavior. They do not independently attest the running Git SHA.

| Check | Observed result |
|---|---|
| Gate and headers | PASS. Public health 200, anonymous readiness 401 with Basic challenge, authenticated readiness 200. Health and challenge carried restrictive CSP, one-year HSTS and noindex/nofollow. |
| Origin | PASS. Anonymous health remained public and protected readiness challenged first. Authenticated GET /api/properties with an unapproved origin returned 403 with CSP, HSTS and noindex, without Access-Control-Allow-Origin. |
| Listing and history | PASS for sampled records. Title search returned the existing property. Its owner fetched a 255,760-byte WebP, matching the previous size. Tenant access to that private URL returned 403. One existing booking and one inquiry compared equal before and after testing. |
| Credentials | PASS. A new synthetic tenant changed its password. Both old sessions returned 401 and a new login succeeded. Recovery availability was false and the request returned only the disabled-delivery error (503), without token or session cookie. |
| Requests | PASS. The disposable tenant submitted and withdrew a confirmed deletion request and retained account access. No erasure. Property and inquiry-linked user reports were absent from another tenant's history. Tenant queue access and review attempts returned 403. Admin reviewed and resolved both synthetic cases and the reporter saw resolved status. Test sessions logged out. |
| Chrome | PASS after correcting a test helper scope error. /privacy, /terms and /guidelines displayed draft notices. Authenticated /support displayed its form. All four had an h1 and no horizontal overflow at widths 390, 768 and 1440. Chrome's accessibility tree exposed the What happened? textbox and Send request button. |

### Recovery point

The private Final-Support-01 exporter ran in a new directory after the API checks, before the final browser login. The source stability check passed. The new 354,088-byte encrypted archive includes support_cases. Its independently recomputed SHA-256 matched the sidecar.

```text
279196296c399b2e977443569e7f288b0c5229739e601e7d3de28641a9f8bcd3
```

Authenticated readback and isolated MongoDB restoration passed, including index checks, 26 links and two images totaling 255,840 bytes. Transient counters were regenerated empty with TTL cleanup. The utility removed its isolated scratch directory. Earlier archives remain separate. No live database restore occurred. Use the independent copy procedure above with this new archive and checksum. Keep its passphrase separate.

**Scope.** No additional expenditure. The synthetic account, withdrawn request and resolved reports remain in staging. Sampled history and restore checks do not establish byte equality for every earlier record. Physical screen readers, Safari, Firefox and commercial load were not tested. Independent off-device storage, recovery email delivery, policy approval and production capacity remain outstanding. This evidence covers a private portfolio deployment only.

**සිංහල සාරාංශය** — පෞද්ගලික පරීක්ෂණ සේවාවේ පිවිසුම් ආරක්ෂාව, මුරපදය වෙනස් කළ පසු පැරණි සැසි දෙක අවලංගු වීම, පැමිණිලි විසඳීම සහ ගිණුම මකා දැමීමේ ඉල්ලීම ඉවත් කිරීම තහවුරු විය. පරීක්ෂා කළ වෙන්කිරීම සහ විමසීම වෙනස් වී නැත. තිර පළල තුනකදී පිටු හතර පරීක්ෂා කළෙමු. නව සංකේතනය කළ උපස්ථයේ SHA-256 අගය ගැළපුණු අතර හුදකලා ප්‍රතිස්ථාපනය සාර්ථක විය. වෙනත් උපාංගයක පිටපතක් තැබීම සහ විද්‍යුත් තැපෑලෙන් ගිණුම් ප්‍රතිසාධනය තවමත් අවශ්‍යයි. මහජන භාවිතයට විවෘත කර නැත.
