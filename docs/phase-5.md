# Phase 5 property management

See [Phase 6](phase-6.md) for the current approval workflow and availability-only edits.

The dashboard at `/owner` uses the existing property-owner account role and MongoDB database. The `bodima.properties` collection now accepts an owner ID, address, structured contact details, and disk filenames for owner images. Existing demo records and user accounts need no migration.

Owners can create, edit, and delete their own listings. Every submission and edit sets the listing to pending approval. The public property API returns only published, available listings. The dashboard counts all owned listings, splits them into available and occupied, and reports pending approval as a separate count that can overlap availability. Exact addresses and contact details are returned by the authenticated owner API.

## Owner API

All routes below are under `/api/auth/owner/properties`. They require the existing authenticated property-owner session. Writes also require the trusted frontend Origin and `X-Bodima-CSRF: 1`. A missing session returns 401, a tenant account returns 403, and an ID outside the signed-in owner's properties returns 404.

| Method and path | Behavior |
| --- | --- |
| `GET /` | Returns the owner's properties and dashboard counts |
| `GET /:id` | Returns one owned property |
| `POST /` | Creates a pending property and returns 201 |
| `PATCH /:id` | Replaces editable details and returns the updated pending property |
| `DELETE /:id` | Deletes the owned record and removes its stored photos, then returns 204 |
| `GET /:id/images/:filename` | Streams an image associated with the owned property |

Create and update accept multipart form data. The `details` field is a JSON object with `title`, `description`, `address`, `location`, `monthlyRent`, `securityDeposit`, `roomType`, `genderPreference`, `amenities`, `nearbyUniversities`, `contact` (`name`, `phone`, optional `email`), and `isAvailable`. Rent and deposit are whole LKR amounts. Attach new photos as repeated `images` parts. For updates, optionally send a JSON array of existing filenames in `retain`. Omitting `retain` keeps all existing images. Concurrent writes against the same loaded version can return 409.

## Development image storage

Each property must have one to six images. Uploads accept still JPEG, PNG, and WebP files up to 4 MB and 16 megapixels each. The API checks the decoded format and re-encodes to WebP with generated filenames. Files are stored in the ignored `backend/uploads/properties/` directory by default. `PROPERTY_UPLOAD_DIR` overrides that location and is resolved from the backend process's working directory.

Pending photos are available to the owning account through the authenticated image endpoint. If a listing later becomes published and available, its photo may be retrieved through `GET /api/properties/:id/images/:filename`. Filenames are checked against the property record and the directory is served through those routes. Keep the upload directory alongside the MongoDB data if you move a development instance.

## Manual checks

1. Start the backend and frontend with the commands in the README. Register or log in as a property owner.
2. Open the owner dashboard and add a listing. Choose two images, check both previews, and submit. Confirm the dashboard shows the property and the pending count increases.
3. Reload the page, edit the listing, mark it occupied, and replace one photo while keeping the other. Confirm that the change is reflected in the statistics and survives a reload.
4. Open the public marketplace and confirm that the pending listing is absent. Try the dashboard with a tenant account and confirm that you return to the account page.
5. Return as the owner and delete only the test property. Confirm it disappears from your dashboard and that the six marketplace demo listings remain available.
