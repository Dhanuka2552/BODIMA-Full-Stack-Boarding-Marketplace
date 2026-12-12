# Phase 10 notifications and communication

## Implementation

1. Fetched origin, verified a clean working tree, and fast-forwarded local `develop` to `cf42b6a`. Verified that Phase 9 commit `27b7bca` is included and created `feature/notifications-communication`.
2. Added persistent notifications and a background delivery worker in `backend/src/communication/`. Booking, inquiry, message, and property review writes include the notification event in the same document operation.
3. Added a bell with an unread badge and keyboard-accessible panel, plus paginated notification history. Booking notifications open the authorized booking on the recipient's dashboard, inquiry and message notices open their conversation, and property review notices open the owner's listing in the dashboard.
4. Used each Phase 9 inquiry as a conversation. The original question and owner's first reply remain on the inquiry. Follow-ups have their own indexed message records and reference the inquiry ID. Tenant and owner dashboards link to their inboxes and show unread message counts.
5. Added isolated integration and browser checks for notification delivery, replay, messaging, and the existing Phase 9 workflows.

## Notification events

| Event type | Recipient | Destination |
| --- | --- | --- |
| `booking_requested` | Property owner | Requested booking |
| `booking_accepted` | Tenant | Accepted booking |
| `booking_rejected` | Tenant | Rejected booking |
| `booking_cancelled` | Property owner | Cancelled booking |
| `inquiry_received` | Property owner | Inquiry conversation |
| `inquiry_replied` | Tenant | Inquiry conversation |
| `message_received` | Other participant | Inquiry conversation |
| `property_approved` | Property owner | Reviewed listing |
| `property_rejected` | Property owner | Reviewed listing |

Each event has a stable ID, recipient, type, title, description, internal link, and creation time. The notification also stores its read timestamp. Descriptions use listing titles and omit private message content. New activity creates notifications after Phase 10 starts. Existing bookings and inquiries remain accessible through their dashboards and conversation history.

## MongoDB and delivery recovery

| Collection | Fields and indexes |
| --- | --- |
| `notifications` | Event ID as the unique document ID, recipient ID, type, title, description, link, creation time, and optional `readAt`. Indexes support recipient history and unread counts. |
| `messages` | Inquiry ID, sender and recipient IDs, plain text, creation time, and optional `readAt`. Indexes support stable conversation pagination and recipient unread counts. |
| `bookings`, `inquiries`, `properties`, `messages` | Optional internal `notificationEvents` array with a sparse event ID index. The accepted business operation and event are durable together. |

The worker polls every three seconds. It upserts each notice by event ID and acknowledges the source event only after the notice is durable. If delivery fails or the process stops, the event remains on the source. If delivery succeeds before an interruption, replay finds the same notice and preserves any existing read timestamp. Concurrent workers can safely process the same event.

An owner deleting a listing first delivers any outstanding review events. If delivery is unavailable, the API returns 503 before deleting the listing. The delete also checks the property revision and that no pending review event remains. A deleted property can still have a historical review notification, which resolves to a message in the owner dashboard if the listing is gone. The existing database requires no data migration or runtime configuration changes.

## Messaging and privacy

An available, approved listing can receive a new inquiry through the existing Phase 9 form. The property owner can answer from the owner dashboard or the conversation. After that first reply, both participants can send plain-text follow-ups up to 2,000 characters. The API normalizes line endings, trims whitespace, rejects unsupported control characters and unexpected fields, and limits sends to 20 attempts per account per minute. React renders message content as text.

Existing participants can continue discussing a property while it is occupied or unpublished. Follow-ups stop once a property is deleted, and its conversation history remains visible privately. An owner can still send the first reply to an existing inquiry after deletion under the Phase 9 rules.

Conversation history is loaded in pages of 20 follow-ups, using creation time and message ID to resolve ties. Notifications and inboxes refresh about every 12 seconds. The latest conversation page refreshes about every eight seconds. Opening a conversation marks the displayed follow-ups addressed to the signed-in participant as read. Initial inquiry questions and replies use the notification read state.

## API

The endpoints below are under `/api/auth`. They require the existing session. Messaging is limited to the tenant and owner on the inquiry. Write requests use the existing trusted Origin and CSRF header. Responses are private and use `Cache-Control: no-store`.

| Method and path | Behavior |
| --- | --- |
| `GET /notifications?page=1` | Returns the current recipient's history, 15 per page, with unread and total counts. |
| `PATCH /notifications/:id/read` | Marks one owned notice as read. Repeating the action returns 204. |
| `PATCH /notifications/read-all` | Marks all of the current recipient's notices as read. |
| `GET /messages?page=1` | Returns up to 15 participant conversations with per-thread and aggregate unread counts. |
| `GET /messages/:id?before=<message-id>` | Returns a participant's inquiry, first reply, follow-up page, unread count, and previous-history cursor. Omit `before` for the latest page. |
| `POST /messages/:id/messages` | Sends JSON `{ text }` to the other participant. Returns 201 with the ID. |
| `PATCH /messages/:id/read` | Marks up to 20 displayed follow-ups as read using JSON `{ ids }`. Only messages addressed to the caller in that thread are updated. |
| `GET /{tenant,owner}/requests/bookings?booking=<id>` | Optional Phase 10 filter that loads an individual booking through the existing participant checks. |

The API returns 401 without a session, 403 for the wrong role or CSRF settings, and 404 for another participant's conversation or notification. It returns 400 for invalid data, 409 for follow-ups on closed threads, and 429 above the send limit.

## Automated verification

From the repository root, run both build and lint commands in the README, then run the MongoDB integration suite. The suite uses a disposable database and photo directory. It compares configured database document counts and BSON digests before and after. Add `--browser` for headless Chrome using the setup described in [Phase 9](phase-9.md).

```powershell
npm.cmd run build --prefix backend
Push-Location backend
try { node --env-file-if-exists=.env test/phase-9.mjs --phase-10 --browser } finally { Pop-Location }
```

| Check | Result |
| --- | --- |
| Frontend and backend builds, lint, and dependency audits | Passed. Both npm audits reported zero known vulnerabilities. |
| Notification events | All nine event types passed. Verified recipient isolation, booking deep links, pagination, individual and bulk read status, and persistence after sign-in. |
| Failure recovery | Simulated a delivery outage. Inquiry submission succeeded and left its event queued. Parallel retry and event replay delivered one copy and preserved its read time. |
| Messaging | Verified both participants, unauthorized access, input validation, plaintext rendering, pagination, unread counts, send limit, occupied and deleted listing behavior, and persistence. |
| Chrome | Passed at desktop, 390 px, and 320 px, including Escape and focus return, notification read actions, failed history request and retry, and a new message received by polling while the conversation was open. |
| Phases 1–9 and data preservation | Regressions passed. Before-and-after counts and BSON digests matched for configured users, properties, bookings, inquiries, notices, and messages. |
| Owner manual acceptance | The project owner confirmed that all 15 Phase 10 manual tests passed (15 passed, 0 failed). |
| Final pre-commit verification | Re-ran both builds, lint checks, dependency audits, and the complete API and browser suite. Read-only snapshots matched for the configured database and for all pre-existing temporary databases, including their collection counts and BSON digests. |

The first backend build rejected spreading Mongoose's typed nested schema definition into the notification model. Both models now share the underlying field definition. The first Chrome test opened the bell programmatically without moving keyboard focus. The test now focuses a link inside the panel before pressing Escape and verifies that focus returns to the bell.

## Manual testing

1. Start both apps and use separate browser profiles for a tenant, owner, and administrator. Submit a test listing as the owner. Reject it as administrator, edit it and resubmit as owner, then approve it. Confirm both notices link to the owner's listing.
2. Request a booking as the tenant. Confirm the owner receives a notice. Cancel a pending request, then try accepting and rejecting separate requests. Confirm the appropriate recipient receives each result and can open the relevant booking from the bell.
3. Send a property inquiry as the tenant. Open its notification as the owner and reply. In both profiles, send follow-ups and verify that they appear after a refresh or polling interval. Check that the inbox unread count falls when the recipient opens the conversation and that messages persist after a new login.
4. Use the notification history to mark one notice and then all notices as read. Refresh and check that the unread badge stays synchronized. Use Tab and Enter to open the bell and Escape to close it and return focus.
5. Open another participant's conversation URL from an unrelated account and verify it cannot read the thread. Send an empty message and try very long input. Mark the test listing occupied or unpublished, and check that the existing chat still works. If testing deletion, use a newly created disposable listing and verify that follow-up sending stops while history remains.
6. At 320 px, 390 px, and desktop widths, verify the bell panel, notice page, conversation, and dashboard sections. Block a history request in browser tools, restore it, and choose **Try again**.

## සිංහල සාරාංශය

දහවැනි අදියරෙන් වෙන්කරවා ගැනීමේ ඉල්ලීම්, විමසීම්, පිළිතුරු, නව පණිවිඩ සහ නවාතැන් අනුමත කිරීමේ තීරණ සඳහා යෙදුම තුළ දැනුම්දීම් එක් කර ඇත. සීනු සලකුණෙන් කියවා නැති දැනුම්දීම් ගණන පෙන්වයි. එක් දැනුම්දීමක් හෝ සියල්ලම කියවූ ලෙස සලකුණු කළ හැකි අතර, අදාළ ඉල්ලීම හෝ සංවාදය දැනුම්දීමෙන් විවෘත කළ හැකිය.

නවාතැනක් පිළිබඳ මුල් විමසීමට හිමියා පිළිතුරු දුන් පසු, දෙපාර්ශ්වයටම එම සංවාදය තුළ පුද්ගලික පෙළ පණිවිඩ හුවමාරු කළ හැකිය. පණිවිඩ සහ කියවීමේ තත්ත්වය MongoDB තුළ සුරැකේ. නවාතැන මකා දැමූ පසුවත් අදාළ පාර්ශ්වයන්ට සංවාද ඉතිහාසය බැලිය හැකිය.

පරීක්ෂා කිරීමට Tenant ගිණුමකින් විමසීමක් යවන්න. හිමියාගේ ගිණුමෙන් දැනුම්දීම විවෘත කර පිළිතුරු දෙන්න. දෙපාර්ශ්වයෙන්ම අමතර පණිවිඩ යවා, කියවා නැති ගණන වෙනස් වන බවත් වෙනත් ගිණුමකට එම පණිවිඩ නොපෙනෙන බවත් තහවුරු කරන්න.
