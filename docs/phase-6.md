# Phase 6 administration

## Create a local administrator

Use the existing `bodima` database. Follow the README to configure the backend environment and start MongoDB. In PowerShell from the repository root, run:

```powershell
$env:BODIMA_ADMIN_NAME = Read-Host 'Administrator full name'
$env:BODIMA_ADMIN_EMAIL = Read-Host 'Administrator email'
$env:BODIMA_ADMIN_PHONE = Read-Host 'Administrator phone'
$adminPassword = Read-Host 'Administrator password (at least 12 characters)' -AsSecureString
try {
  $env:BODIMA_ADMIN_PASSWORD = [System.Net.NetworkCredential]::new('', $adminPassword).Password
  npm.cmd run admin:create --prefix backend
} finally {
  Remove-Item Env:BODIMA_ADMIN_NAME, Env:BODIMA_ADMIN_EMAIL, Env:BODIMA_ADMIN_PHONE, Env:BODIMA_ADMIN_PASSWORD -ErrorAction SilentlyContinue
  $adminPassword.Dispose()
}
```

The script creates a new bcrypt-hashed administrator account. It refuses duplicate emails and leaves existing accounts intact. Public registration accepts tenant and property owner only. Sign in using the regular login page and open `/admin`.

## Admin API

All routes are relative to `/api/auth/admin` and require an active administrator session. Reviews also require the same trusted Origin and CSRF header as owner writes. Unauthenticated requests return 401 and other roles receive 403. Authenticated responses use `Cache-Control: no-store`.

| Method and path | Behavior |
| --- | --- |
| `GET /stats` | Returns user totals, property status totals, and availability counts |
| `GET /properties` | Lists properties, with `page` and optional `status` of `pending`, `approved`, `rejected`, `draft`, or `archived` |
| `GET /properties/:id` | Returns property details, its current revision, photos, and owner profile when present |
| `GET /properties/:id/images/:filename` | Serves an upload attached to that property |
| `PATCH /properties/:id/review` | Accepts `action` of `approve` or `reject` and the current integer `revision`. Rejection also requires a `reason` of 1–500 characters. |
| `GET /users` | Lists users with `page`, optional `role`, and optional literal `search` across name, email, and phone |

List endpoints return up to 20 records per page. Statistics include the demo properties. The approved status maps to the existing database status `published`. Reviews record the administrator and review time and apply only once to a current pending owner submission. A stale or already reviewed submission returns 409. User and owner responses contain profile data only.

## Listing visibility

Owners see the current review status and any rejection reason on their dashboard. Editing listing details, photo selection, or photo order sends an approved or rejected listing back to pending and clears its previous decision. Updating availability alone preserves the review decision. The public APIs and marketplace show only approved, available listings. The six original demo listings remain approved and visible.

## Manual check

1. Run both apps. As a property owner, submit a new test listing with a photo and confirm that it is pending and absent from public search.
2. Sign into a separate browser profile as an administrator. Open **Properties**, filter for pending listings, and open the listing to review the contact details and photo.
3. Reject it with a reason. On the owner dashboard, confirm the rejected status and reason. Edit the listing details and verify that it returns to pending.
4. Approve the updated listing. Verify that it appears in public search while available, disappears when marked occupied, and stays approved after an availability-only change. Change the rent and verify that the listing returns to pending.
5. Open **Users**, search for the test account, and filter by role. Try opening `/admin` as the test owner or a tenant and confirm that the admin interface stays inaccessible.
