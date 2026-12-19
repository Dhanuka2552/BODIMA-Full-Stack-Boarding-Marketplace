# Phase 8 tenant dashboard and favorites

## Implementation

1. Fetched `origin`, confirmed the working tree was clean, and fast-forwarded local `develop` to `d6fc15f`. Verified that it contains Phase 7 commit `c54ffdc` and created `feature/tenant-dashboard`.
2. Added a tenant-only router under `backend/src/tenant/` and mounted it behind the existing session and role checks. Profile validation reuses registration rules for names, email addresses, and phone numbers.
3. Added the responsive `/tenant` dashboard and account navigation. The profile form displays the tenant's name, email, phone, and account type. Changing the login email requires the current password. The form reports validation errors, conflicts, and successful writes.
4. Connected listing hearts and the marketplace **Saved** link to the authenticated tenant's MongoDB data. The full Saved list includes properties from any search page, displays the saved count, and supports removal from either the marketplace or dashboard.
5. Added a public listing detail page at `/properties/:id` using the existing public detail endpoint. Opening an available listing while signed in as a tenant records the view. Search results and card impressions do not record views.

## Tenant API

All paths are relative to `/api/auth/tenant`. The server derives the account from the existing HttpOnly session cookie. A missing or expired session returns 401 and another role returns 403. POST, PATCH, and DELETE require a trusted frontend Origin and `X-Bodima-CSRF: 1`. Responses use `Cache-Control: no-store`.

| Method and path | Behavior |
| --- | --- |
| `GET /profile` | Returns `{ user }` with public account fields only. |
| `PATCH /profile` | Accepts JSON `fullName`, `email`, and `phone`. Include `currentPassword` to change the email. Returns the updated `{ user }`. Invalid fields return 400, failed password confirmation returns 403, and duplicate emails or concurrent changes to the stored email return 409. |
| `GET /activity` | Returns `{ favorites, recent }`. Each favorite has `{ id, property }`, with `property: null` when the listing is no longer public. Recent views contain public properties in newest-viewed order. |
| `POST /favorites/:id` | Saves a publicly visible property and returns 204. Repeating a save returns 204. A new save for a nonpublic or missing property returns 404. At 200 saved IDs, additional saves return 409 until an entry is removed. |
| `DELETE /favorites/:id` | Removes a favorite from the active tenant, including unavailable entries. Repeating a removal returns 204. |
| `POST /recent/:id` | Moves a public property to the top of the tenant's last 10 distinct views and returns 204. A nonpublic or missing property returns 404. |

Property IDs must be 24-digit hexadecimal MongoDB ObjectIds. Authentication and role checks apply before tenant actions. Profiles reject unexpected fields such as a target user ID, role, or password hash. The server validates and normalizes the permitted fields and rate-limits failed profile update attempts per tenant.

## Database and visibility

The existing `bodima.users` collection gains two optional ObjectId arrays, `favoriteProperties` and `recentlyViewedProperties`. Existing accounts without these fields read as empty. MongoDB's `$addToSet` and `$pull` update favorites atomically. A single update pipeline deduplicates and bounds recently viewed IDs. No migration, seed change, index, package, or environment variable is required.

The API uses the existing public listing predicate. Unpublished, occupied, and deleted listings appear as removable **Property unavailable** entries in Saved and are omitted from Recently viewed. The saved count includes these entries until removal. An approved listing appears again if it becomes available while its reference is still saved. Old browser-session hearts from Phase 7 had no durable storage.

## Errors and resolutions

- The sandbox initially blocked Git from writing `.git/FETCH_HEAD`. The approved fetch and local branch operations then completed.
- The first checks caught a widened role type in the tenant query and an obsolete heart icon import. The role now stays typed as `tenant` and the import was removed.
- The sandbox initially blocked the npm registry audit. Both lockfiles were audited successfully with approved registry access.
- The desktop browser check initially compared content width to the outer viewport, which includes the scrollbar. Comparing scroll width with the document's client width verified that the page did not overflow horizontally.
- If the dashboard cannot load activity, use **Try again** after the API is reachable. When saving fails, the UI shows the API message and reloads the saved state. If a view cannot be recorded, the detail page shows the error and reloading the listing attempts to record the view again.

## Manual testing

1. Start local MongoDB. Configure and start the frontend on port 5173 and the backend on port 5000 using the [README](../README.md). Seed demo listings if needed.
2. In a signed-out browser, open `/tenant` and confirm that it opens sign-in. From the homepage, verify that a listing heart offers sign-in and that listing details remain public.
3. Sign in as tenant A. Confirm **My Account** opens the dashboard. Edit the name and phone, save, and reload. Enter an invalid phone and confirm the form reports an error. Change the account email using the current password and confirm that the new email works at the next login.
4. Browse listings and save two properties. Change search filters or pages and open **Saved**. Confirm both properties appear and the count is two. Remove one from the dashboard, return to search, and confirm its heart is cleared.
5. Open listing A, then B, then A again. On the dashboard confirm that A appears before B and appears only once. Log out and back in and confirm that the profile, remaining favorite, and history persist.
6. Sign in as tenant B in a separate browser profile. Confirm that tenant A's profile, Saved list, and history are absent. Sign in as an owner or administrator and confirm `/tenant` returns to the account page.
7. Save an approved test property owned by a test owner. In separate sessions, mark it occupied, restore availability, edit it so it returns to pending, then delete the test listing. Reopen the tenant dashboard after each change. Confirm the unavailable entry can be removed and that hidden listing details stay private.
8. At 320 px and 390 px, check the profile form, hearts, listing cards, and removal buttons. Simulate an unavailable API in browser developer tools, then restore the connection and retry. Check the desktop layout and repeat the Phase 5–7 checks linked from the README.

## Verification results

| Check | Result |
| --- | --- |
| Frontend and backend builds and ESLint | Passed |
| npm audits | Zero known vulnerabilities reported for both lockfiles |
| Phase 8 API and MongoDB | Passed for normalized profile updates, email password checks, conflicts, CSRF, role boundaries, tenant isolation, concurrent duplicate saves, logout and login persistence, recent view ordering and limits, and deleted, occupied, or unpublished listings |
| Headless Chrome | Passed at desktop, 390 px, and 320 px widths. Verified profile editing, Saved across filters, hearts, details and recent views, account isolation, logout and login persistence, blocked activity requests and retry, and owner and admin route guards. |
| Phases 1–7 regression checks | Passed for API health, demo fixtures, public listings and filters, sorting and pagination, authentication, owner CRUD and photo access, admin review, and listing visibility |
| Data preservation | The final regression run used a disposable local database. Read-only document counts and BSON digests matched before and after for the existing `bodima.users` and `bodima.properties` collections. |
| Owner manual acceptance | The project owner confirmed that Phase 8 manual testing was completed successfully. |
| Final pre-commit review | Re-ran both builds, both lint checks, both dependency audits, tenant API verification, and the regression checks for Phases 1–7. Reviewed all 22 changed and new files. |

## සිංහල සාරාංශය

අටවැනි අදියරෙන් නවාතැන් සොයන පරිශීලකයන් සඳහා පුද්ගලික පාලක පුවරුවක් එක් කර ඇත. එහි නම, ඊමේල් ලිපිනය සහ දුරකථන අංකය බැලීමට සහ වෙනස් කිරීමට හැකිය. පුරනය වීමට භාවිත කරන ඊමේල් ලිපිනය වෙනස් කිරීමට වත්මන් මුරපදය අවශ්‍ය වේ.

නවාතැනක හෘද සලකුණ එබීමෙන් එය **Saved** ලැයිස්තුවට එක් කිරීමට හෝ ඉවත් කිරීමට හැකිය. එම ලැයිස්තුව MongoDB තුළ ගිණුමට අදාළව සුරැකෙන බැවින් ඉවත් වී නැවත පුරනය වූ පසුත් එය ලබාගත හැකිය. විස්තර පිටුව විවෘත කළ විට මෑතකදී බැලූ නවාතැන් ලැයිස්තුව යාවත්කාලීන වේ. තවදුරටත් ප්‍රසිද්ධියේ ලබාගත නොහැකි නවාතැන් **Saved** තුළ ඉවත් කළ හැකි සටහන් ලෙස පෙන්වයි.

පරීක්ෂා කිරීමට Tenant ගිණුමකින් පුරනය වී නවාතැන් දෙකක් සුරකින්න. ඒවායේ විස්තර පිටු විවෘත කර පාලක පුවරුවේ **Saved** සහ **Recently viewed** බලන්න. ඉවත් වී නැවත පුරනය වූ පසු දත්ත පවතින බවත් වෙනත් ගිණුමකට එම දත්ත නොපෙනෙන බවත් තහවුරු කරන්න.
