# BODIMA API · සේවා අතුරුමුහුණත

## Final account and support endpoints · ගිණුම් ආරක්ෂාව සහ සහාය

Paths in this table start at `/api/auth`. Deployed recovery delivery is disabled. All POST and PATCH requests require the normal allowed origin and CSRF header. Send JSON bodies including an empty object for withdrawal.

| Method and path | Access and expected result |
|---|---|
| GET /recovery | Public capability flag available. No account lookup. |
| POST /recovery/request | email. Isolated tests return the same 202 for eligible, missing and admin addresses. Disabled delivery returns 503. |
| POST /recovery/reset | email, token, password and confirmPassword. One-time reset returns 204. Invalid or expired code returns 400. Disabled delivery returns 503. |
| POST /security/password | Authenticated. currentPassword, password and confirmPassword. Returns 204 and invalidates previous sessions. |
| POST /security/deletion | Non-admin session, currentPassword and boolean confirm. Returns 201 with id or 409 for an open duplicate. No erasure. |
| GET /cases?page=1 | Requester's own items, total, page and pageSize. No internal reviewer or subject identifiers. |
| POST /cases | kind support, property or user, details (1–1,500 characters), reference for a property ID or optional participant conversation ID. Returns 201 with id. |
| PATCH /cases/:id/withdraw | Requester's open deletion request only. Returns 204 or 409. |
| GET /admin/cases?page=1 | Admin-only open queue, ten rows per page. |
| PATCH /admin/cases/:id | Admin currentPassword, response (1–1,000 characters) and status resolved, referred or declined. Returns 204 or 409 on conflict. Deletion may only be referred or declined. |

පරිශීලකයාට තමන් යැවූ ඉල්ලීම් සහ ලැබුණු පිළිතුරු පමණක් දැකිය හැකිය. පරිපාලක තීරණයට නැවත මුරපදය තහවුරු කළ යුතුය. මුරපද ප්‍රතිසාධන කේත යැවීම දේශීය පරීක්ෂණ සඳහා පමණි.

Use HTTPS and the same origin as the UI in deployed environments. Development uses the configured frontend origin and port 5000. Render staging additionally requires the operator-managed Basic gate. Never put credentials in documentation, URLs or browser bundles.

Session endpoints use the HttpOnly, SameSite Strict cookie scoped to /api/auth with Secure on deployments. Send the exact permitted Origin and `X-Bodima-CSRF: 1` for POST, PATCH and DELETE. Use application/json except for multipart property submissions and bodyless actions. Login, registration and logout expect JSON. Logout accepts an empty object. IDs below are placeholders. An error normally contains an `error` string. A proxy or gate can return text.

සැසි කුකිය බ්‍රවුසරය මඟින් යවයි. දත්ත වෙනස් කිරීමේදී අවසර ලත් මූලාශ්‍රය සහ CSRF ශීර්ෂය අවශ්‍ය වේ. තමාට අදාළ දත්ත පමණක් ලබාගන්න. රහස් තොරතුරු සබැඳිවල නොදමන්න.

## Public paths under /api · පොදු සේවා

| Method and path | Result |
|---|---|
| GET /health | Connection state. Render exempts this minimal endpoint from its gate. |
| GET /ready | Database ping and upload configuration checks. Does not prove provider read/write access. |
| GET /properties | Published, available listings. Use page and limit (1–50) for items, total and page metadata. Without these the legacy response is an array. |
| GET /properties/amenities | Available amenity choices. |
| GET /properties/:id | Public detail and request eligibility. |
| GET /properties/:id/images/:filename | Referenced WebP for a public listing. |

Search supports q, location, budget, minRent, maxRent, roomType, genderPreference, amenities and sort (newest, price-low, price-high). Example `GET /api/properties?location=Malabe&maxRent=35000&page=1&limit=6`.

## Paths under /api/auth · ගිණුම් හා අවසර

| Role | Method and path | Inputs and outcome |
|---|---|---|
| Guest | POST /register | fullName, email, phone, role (tenant or property_owner), password, confirmPassword. Creates a session and returns 201. |
| Guest | POST /login | email and password. Returns user and a session cookie. |
| Session | GET /me, GET /owner, POST /logout | Current identity, owner-only identity, or end the current session (204). |
| Tenant | GET or PATCH /tenant/profile | fullName, phone, email and currentPassword when changing email. |
| Tenant | GET /tenant/activity, POST or DELETE /tenant/favorites/:id, POST /tenant/recent/:id | Read activity, save/remove a listing or record a recent view. |
| Owner | GET or POST /owner/properties | List own listings or submit multipart details JSON and images. Use 1–6 JPEG, PNG or WebP files of at most 4 MiB each. |
| Owner | GET, PATCH or DELETE /owner/properties/:id | Read, edit using details and retain JSON plus optional images, or remove own listing. Material edits require review. |
| Owner or admin | GET /owner/properties/:id/images/:filename or /admin/properties/:id/images/:filename | Private image route for the matching role and scope. |
| Admin | GET /admin/stats, /admin/users, /admin/properties, /admin/properties/:id | Review dashboard, account list and listing review details. |
| Admin | PATCH /admin/properties/:id/review | Submit current revision, action approve or reject and rejectionReason on rejection. |

## Requests and communication · ඉල්ලීම් හා පණිවිඩ

All paths below also start at /api/auth. Replace :role with tenant or owner. The server verifies membership.

| Method and path | Contract |
|---|---|
| GET /:role/requests/bookings or /:role/requests/inquiries | Scoped paged history. |
| POST /tenant/requests/bookings/:propertyId | moveIn as YYYY-MM-DD within the next 365 days, durationMonths 1–24, optional message. |
| POST /tenant/requests/bookings/:id/cancel | Cancel an eligible request. |
| PATCH /owner/requests/bookings/:id | action accept or reject, optional reason on rejection. |
| POST /tenant/requests/inquiries/:propertyId | message up to 2,000 characters. |
| PATCH /owner/requests/inquiries/:id | Initial response, once. |
| GET /messages, /messages/:id | Participant threads and individual conversation. Use before for earlier messages. |
| POST /messages/:id/messages, PATCH /messages/:id/read | Send text after the initial reply or mark received messages read. |
| GET /notifications, PATCH /notifications/:id/read, PATCH /notifications/read-all | Recipient-only list, one read or all read. |

Example booking body

```json
{"moveIn":"2027-01-15","durationMonths":2,"message":"Is the room available?"}
```

Choose a valid future date when testing. Check 400 input, 401 authentication, 403 permission/origin, 404 absent or inaccessible record, 409 conflict, 413 size, 415 media type, 429 quota and 5xx availability failures. Respect Retry-After and check state before retrying a write. Source of truth is the [backend routers](../backend/src).

දින ගැටුමක් ඇති විට නැවත තොරතුරු බලන්න. සීමාව ඉක්මවූ විට දක්වා ඇති කාලය ඉන්න. ජාල දෝෂයකින් පසු නැවත ඉල්ලීම යැවීමට පෙර පළමු ඉල්ලීම සුරැකී තිබේදැයි පරීක්ෂා කරන්න.
