# BODIMA

**Find your second home.**

See [final zero-cost completion](docs/final-completion.md) for account security, support, moderation, current limitations and the private staging gate. Run `node test/completion.mjs` from `backend` after building with local MongoDB available. Recovery codes are delivered only to an isolated test mailbox. No live email provider is configured.

Start with the [English and Sinhala project handbook index](docs/index.md), [API reference](docs/api.md) and [Phase 14 launch handbook](docs/phase-14.md). The current public launch gate is closed. Phase 14 production uses the dedicated Linux service and isolated Cloudinary storage. Older deployment notes are historical.

BODIMA is a Sri Lankan boarding accommodation marketplace for university students and working professionals. The homepage loads public listings from an Express API backed by MongoDB. Property owners can manage their own submissions and photos. Tenants can update their profiles, save properties, and revisit recently viewed listings.

## Requirements

- Node.js 24 and npm
- Git for version control
- A running local MongoDB Community Server on port 27017

## Install and configure

From the repository root in PowerShell:

```powershell
npm ci --prefix frontend
npm ci --prefix backend
if (-not (Test-Path backend/.env)) { Copy-Item backend/.env.example backend/.env }
npm.cmd run seed --prefix backend
```

The example URI connects to `mongodb://127.0.0.1:27017/bodima`. The seed adds missing demo listings and can be rerun safely. Keep `backend/.env` local. The development frontend uses `http://localhost:5000`. Production builds default to same-origin API requests. Use `VITE_API_BASE_URL=/` to override an existing local value for release builds. Never publish local databases, uploads or an existing development build directory.

Phase 13 staging targets a single Render Free web service with managed TLS, a staging access challenge, Atlas M0 and authenticated Cloudinary images. See the [Phase 13 runbook](docs/phase-13.md) before using the [Render template](backend/deploy/render.yaml). Deployment requires separate approval. After both builds, run `node test/render.mjs` from `backend` with local MongoDB for the isolated staging tests.

Generate a local JWT signing secret and set `JWT_SECRET` in `backend/.env` before starting the backend.

```powershell
node -p "require('node:crypto').randomBytes(32).toString('hex')"
```

## Run locally

Start each app in a separate terminal from the repository root:

```powershell
npm run dev --prefix frontend
```

```powershell
npm run dev --prefix backend
```

Open [the marketplace homepage](http://localhost:5173) and [the API health endpoint](http://localhost:5000/api/health). When MongoDB is connected, the health response is `{"status":"ok","service":"bodima-api","database":"connected"}`. The frontend can start independently and displays a retry option if the API is unavailable.

Search by property name, location, or nearby university. Open **Filters** to set a monthly rent range, room type, gender preference, or amenities. The results support sorting and pagination, and you can copy the URL to share your search.

Register or sign in as a **Tenant**, then open [the tenant dashboard](http://localhost:5173/tenant) from **My Account**. Select a listing title to open its details and record the view. Use the heart on a listing to add or remove it. **Saved** opens your full collection, which is restored after you sign back in.

On an approved, available listing managed by a property owner, tenants can choose **Request Booking** or **Ask a question**. The tenant dashboard shows the request status and any inquiry response. Owners can review incoming bookings and respond to inquiries from [the owner dashboard](http://localhost:5173/owner). Demo listings are browse-only.

The signed-in navigation bell shows unread notifications for bookings, inquiries, messages, and property reviews. Open **Messages** from the tenant or owner dashboard to revisit an inquiry and exchange private follow-ups after the first reply. The notification history is available at [Notifications](http://localhost:5173/notifications).

To try property management, register with the **Property owner** account type, open [the owner dashboard](http://localhost:5173/owner), and add a listing with at least one JPEG, PNG, or WebP photo. New listings and material edits go to the approval queue. The default local photo directory is `backend/uploads/properties/`. Set `PROPERTY_UPLOAD_DIR` in the backend environment to use a different writable directory.

To review submitted properties and view registered users, create an administrator with the [local provisioning steps](docs/phase-6.md#create-a-local-administrator), then sign in and open [the admin dashboard](http://localhost:5173/admin).

## Build

```powershell
npm run lint --prefix frontend
& frontend/node_modules/.bin/eslint.cmd --config frontend/eslint.config.js backend/src
npm run build --prefix frontend
npm run build --prefix backend
npm audit --prefix frontend
npm audit --prefix backend
```

The frontend and backend each produce a `dist/` directory. Run the compiled backend with `npm start --prefix backend`.

For the full isolated regression, stop Vite on port 5173, keep local MongoDB running on port 27017 and install Chrome. After both builds, run the following from the repository root. The suite creates and removes its own database and upload directory. Set `PHASE9_CHROME` to override the browser path.

```powershell
Push-Location backend
try { node test/phase-9.mjs --isolated --phase-10 --phase-12 --browser }
finally { Pop-Location }
```

## Project layout

- `frontend/` contains React, Vite, TypeScript, and Tailwind CSS.
- `backend/` contains Express, TypeScript, and Mongoose.
- `docs/` contains [Phase 1 architecture](docs/phase-1.md), [Phase 2 photo sources](docs/phase-2.md), and the [Phase 3 database and API reference](docs/phase-3.md).
- See the [Phase 4 authentication reference](docs/phase-4.md) for signup, roles, sessions, and API usage.
- See the [Phase 5 property management reference](docs/phase-5.md) for API requests, image storage, and manual checks.
- See the [Phase 6 administration reference](docs/phase-6.md) for permissions, property review, and manual testing.
- See the [Phase 7 search reference](docs/phase-7.md) for filter parameters, indexes, and manual testing.
- See the [Phase 8 tenant dashboard reference](docs/phase-8.md) for profile and favorites endpoints, MongoDB changes, verification, and manual testing.
- See the [Phase 9 booking and inquiry reference](docs/phase-9.md) for request rules, endpoints, and test instructions.
- See the [Phase 10 notifications and communication reference](docs/phase-10.md) for delivery recovery, message privacy, endpoints, and test instructions.
- See the [Phase 12 verification report](docs/phase-12.md) for CI, security checks, local benchmarks, backup verification, cleanup and production prerequisites.
