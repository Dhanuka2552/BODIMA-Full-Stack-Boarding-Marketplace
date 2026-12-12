# Phase 9 booking and inquiry system

## Implementation

1. Fetched origin, checked the working tree, and fast-forwarded local `develop` to `f7a07b4`. Verified that it includes Phase 8 commit `434364b` and created `feature/booking-inquiry`.
2. Added separate booking and inquiry models, validation, and role-scoped routes in `backend/src/requests/`. API startup waits for the collection indexes. Public property detail now includes a boolean `acceptsRequests` and omits the owner ID.
3. Added booking and inquiry forms to eligible property details. Bookings ask for a preferred move-in date, rental duration in months, and an optional message. Sending a request gives an in-page confirmation and links to the tenant dashboard.
4. Extended the tenant dashboard with **My Bookings** and **My Inquiries**. Added **Booking Requests** and **Property Inquiries** to the owner dashboard, with request counts and confirmation dialogs for booking actions. Both dashboards have paginated histories.
5. Added automated checks using the compiled API, real MongoDB indexes, temporary photo storage, and synthetic accounts. The optional browser suite runs against the same disposable database.

## Lifecycle and availability

| Current status | Actor | Allowed action |
| --- | --- | --- |
| Pending | Tenant who submitted the request | Cancel |
| Pending | Owner of the listing | Accept or reject |
| Accepted, Rejected, or Cancelled | — | Terminal in Phase 9 |

The API accepts move-in dates from today through 365 days ahead, using the Sri Lankan calendar date. Rental duration is 1–24 whole months. The end date uses the same day of the month where possible and the last day of the month otherwise. A booking reserves the move-in day through the day before the end date. Adjacent rentals can both be accepted.

A tenant may have one pending or unexpired accepted request per property. A past-due pending request can still be cancelled or rejected. An accepted rental frees the tenant's active-request slot after the end date. Acceptance also requires the move-in date to be current or in the future and the owner to still have an approved, available listing.

Only real, owner-managed, published and available listings can receive new bookings or inquiries. If a listing is occupied, unpublished, or deleted, new requests and acceptance are blocked after the visibility change. The owner can still reject pending requests and reply to existing inquiries, and tenants can cancel their pending requests. Both parties retain the listing title and request history.

Accepted bookings reserve dates through the booking collection and leave the owner's occupancy setting unchanged. Availability checks read the property at decision time. Listing edits and booking decisions are independent writes, so an owner changing a listing concurrently can still change its availability immediately after it was checked. The overlap and status-transition rules remain enforced by MongoDB.

## MongoDB

| Collection | Stored data and indexes |
| --- | --- |
| `bookings` | Property, owner, and tenant references, listing title snapshot, dates, duration, optional message, status, optional rejection reason, timestamps, internal active flag and reserved days. A partial unique index on tenant and property prevents duplicate active requests. A partial unique multikey index on property and reserved day prevents overlapping accepted bookings, including under concurrent acceptance. Both histories have participant and date indexes. |
| `inquiries` | Property, owner, and tenant references, listing title snapshot, message, response, reply timestamp, and creation/update timestamps. Participant and date indexes support each history. A conditional update records the first reply. |

MongoDB updates a booking only while its status is pending, so competing accept, reject, and cancel operations cannot overwrite each other. The design works with standalone MongoDB and requires no migration or runtime environment changes. Inquiry records provide stable IDs, participant references, and response timestamps for later notification work. Phase 9 provides one owner reply per inquiry and stores it in the application history.

## API

Tenant routes start at `/api/auth/tenant/requests`. Owner routes start at `/api/auth/owner/requests`. All routes require an active session and the matching role. Mutations require the existing trusted Origin and CSRF header. JSON writes have an 8 KB limit. Phase 9 writes are limited to 40 attempts per account per 15 minutes.

| Role | Method and path | Behavior |
| --- | --- | --- |
| Both | `GET /bookings?page=1` | Returns 12 entries per page, total, and counts for each status. |
| Tenant | `POST /bookings/:propertyId` | Accepts `moveIn` as YYYY-MM-DD, integer `durationMonths`, and optional `message` up to 1,000 characters. Returns 201 with the ID and pending status. |
| Tenant | `POST /bookings/:id/cancel` | Cancels the tenant's pending request and returns 204. |
| Owner | `PATCH /bookings/:id` | Accepts `action` of `accept` or `reject`. Rejection also accepts an optional `reason` up to 500 characters. Returns 204. |
| Both | `GET /inquiries?page=1` | Returns 12 inquiries per page with any recorded owner reply. |
| Tenant | `POST /inquiries/:propertyId` | Accepts `message` up to 2,000 characters and returns 201 with the ID. |
| Owner | `PATCH /inquiries/:id` | Accepts a first `response` up to 2,000 characters and returns 204. |

Invalid input returns 400, missing sessions return 401, and the wrong role or CSRF header returns 403. Out-of-scope IDs and listings unavailable for new requests return 404. Duplicate requests, overlapping accepted dates, stale decisions, and repeated inquiry replies return 409. Booking owners see the tenant's name and get their email only on accepted bookings. Inquiry histories contain the question and answer without direct contact details.

## Manual testing

1. Start MongoDB and both apps using the README. As an owner, add a test listing with a photo. As an administrator, approve it and confirm it is publicly available. Demo listings should offer neither booking nor inquiry actions.
2. Open the approved listing while signed out and verify the sign-in link. Sign in as tenant A and submit a booking with a future move-in date, duration, and message. Verify the confirmation and **Pending** status under **My Bookings**. Submit a second request for the same property and confirm it is refused.
3. Cancel the pending request using the confirmation dialog. Submit another request. As the owner, reject it with a reason. Check that the tenant sees the reason, then submit a new request.
4. In another browser profile, use tenant B to submit an overlapping request. As the owner, accept one and confirm accepting the other returns a conflict. Verify that the listing still says **Available** in the owner dashboard and the accepted booking is visible after logout and login.
5. Submit an inquiry as tenant A. As the owner, reply in **Property Inquiries**. Verify that tenant A sees the response and tenant B does not. Verify that a different owner cannot see either the booking or inquiry.
6. With a pending request, mark the test listing occupied. Verify public details become unavailable and the pending request cannot be accepted. Restore availability, then change a listing detail to move it to pending review. Verify acceptance remains blocked. Delete the test listing and confirm the booking and inquiry histories still appear.
7. At 320 px, 390 px, and desktop widths, check both forms and dashboard sections. Try invalid dates, duration outside 1–24 months, empty inquiry or reply, and dismissing a confirmation. Restore the API and use **Try again** after a simulated history load failure.

## Automated verification

From the repository root in PowerShell, build and run the integration suite. It writes to a randomly named local MongoDB database and a temporary uploads folder, then removes both. It reads the configured `bodima` database before and after to confirm the existing records match.

```powershell
npm.cmd run build --prefix backend
Push-Location backend
try { node --env-file-if-exists=.env test/phase-9.mjs } finally { Pop-Location }
```

Use `--browser` after the script path to include headless Chrome. It needs Chrome installed and port 5173 available on `127.0.0.1`. Set `PHASE9_CHROME` for a Chrome executable outside the standard Windows install path. The suite uses its own API port and Vite server.

| Check | Result |
| --- | --- |
| Builds and lint | Frontend and backend passed. |
| Dependency security | Both npm audits reported zero known vulnerabilities. |
| Booking concurrency | Concurrent duplicate submissions produced one booking. Concurrent overlap acceptance and cancel/reject races each produced one winner. Adjacent accepted dates succeeded. |
| Inquiry and access checks | Passed tenant and owner isolation, session and role checks, CSRF, input validation, hidden and deleted listing handling, and one reply under concurrent writes. |
| Phases 1–8 | Passed API health, demo setup, public listing and search behavior, sessions, owner property management and photo access, admin review, profile updates, favorites, and recently viewed persistence. |
| Headless Chrome | Passed at 1,366 px, 390 px, and 320 px. Verified sign-in and registration from a listing, booking confirmation and cancellation, owner acceptance, inquiry response, persisted tenant history, and successful retry after both history requests were blocked. |
| Data preservation | Existing users, properties, bookings, and inquiries had matching document counts and BSON digests before and after verification. Favorites and recently viewed data are part of the checked user records. |
| Owner manual acceptance | The project owner reported that all 15 Phase 9 manual tests passed. |
| Final pre-commit review | Reviewed all 16 changed and new files and reran builds, lint, dependency audits, MongoDB integration checks, Phases 1–8 regressions, and the browser suite. |

A read-only inventory found a possible manual-test group consisting of one published listing, three bookings, and one answered inquiry. A separate Phase 8 disposable database was also present before the final suite. The verification left these existing records in place for owner review.

The first backend checks flagged a route parameter type that could allow an array at the type boundary and a lint rule for control characters. ID validation now checks for a string before parsing, and message validation checks Unicode control characters while allowing line breaks and tabs.

The first browser run attempted to open the owner dashboard before the sign-in redirect settled. The browser test now waits for the account screen and follows the owner dashboard link.

## සිංහල සාරාංශය

නවවැනි අදියරෙන් අනුමත කර ඇති, දැනට ලබාගත හැකි නවාතැනක් සඳහා වෙන්කරවා ගැනීමේ ඉල්ලීමක් හෝ විමසීමක් යැවීමට හැකිය. ඉල්ලීමේදී පදිංචියට පැමිණීමට කැමති දිනය, මාස ගණන සහ අවශ්‍ය නම් පණිවිඩයක් ඇතුළත් කළ හැකිය. පරිශීලකයාට **My Bookings** තුළ ඉල්ලීම් තත්ත්වය බැලීමටත් තවමත් තීරණය කර නැති ඉල්ලීමක් අවලංගු කිරීමටත් හැකිය.

නවාතැන් හිමියාට තම නවාතැන් සඳහා ලැබුණු ඉල්ලීම් පිළිගැනීමට හෝ ප්‍රතික්ෂේප කිරීමටත්, විමසීම්වලට පිළිතුරු දීමටත් හැකිය. එකම නවාතැන සඳහා එකිනෙකට අතිච්ඡාදනය වන දින පරාස දෙකක් පිළිගත නොහැකිය. ඉල්ලීම පිළිගැනීමෙන් නවාතැන පදිංචි වී ඇති බව ස්වයංක්‍රීයව සලකුණු නොවේ. එම තත්ත්වය වෙනස් කිරීම හිමියා සතුය.

පරීක්ෂා කිරීමට Tenant ගිණුමකින් ඉල්ලීමක් සහ විමසීමක් යවා, හිමියාගේ ගිණුමෙන් ඉල්ලීම පිළිගෙන විමසීමට පිළිතුරු දෙන්න. Tenant පාලක පුවරුවෙන් එම තත්ත්වය සහ පිළිතුර පෙනෙන බවත් වෙනත් ගිණුම්වලට ඒවා නොපෙනෙන බවත් තහවුරු කරන්න.
