# Phase 3 database and API

See [Phase 7](phase-7.md) for advanced filters and the optional paginated response. Existing array responses and the `budget` filter are still supported.

The backend connects to the `bodima` database before starting the HTTP server. Mongoose explicitly selects `bodima` for both the API and the seed. Set the server URI in `backend/.env` and keep it out of Git. The frontend only needs the public API base URL.

## Collection

`bodima.properties` stores title, description, location, monthly rent and security deposit in LKR, room type, gender preference, amenities, images with alternative text, nearby universities, availability, listing status, demo indicator, and creation and update timestamps.

The seed uses a unique sparse `demoSeedKey` index and insert-only upserts for six demo listings. Existing documents are retained, including edits to prior seeds. The seed key is internal and absent from public responses. Deposits and descriptions on seeded records are illustrative.

## Read-only endpoints

| Endpoint | Response |
| --- | --- |
| `GET /api/health` | HTTP 200 when MongoDB is connected, HTTP 503 if the running API loses the connection |
| `GET /api/properties` | Array of published, available properties. An empty result is HTTP 200 with an empty array. |
| `GET /api/properties/:id` | One published, available property. An invalid ObjectId gives HTTP 400 and a missing or nonpublic property gives HTTP 404. |

The list endpoint accepts these optional query parameters together.

| Parameter | Accepted value |
| --- | --- |
| `location` | Exact case-insensitive location name |
| `budget` | Positive whole-number maximum monthly rent in LKR, inclusive |
| `roomType` | `Private room`, `Shared room`, or `Studio` |
| `genderPreference` | `Women only`, `Men only`, or `Any gender`. A restricted preference also includes rooms accepting any gender. |

Unknown, repeated, or invalid filters return HTTP 400. Errors use a JSON object with an `error` message. Browser requests are allowed from `http://localhost:5173` and `http://127.0.0.1:5173`. Requests without an Origin header are supported for local command-line checks.

The homepage requests a new result set on search and offers a retry when loading fails. Favorites remain in React state and are tracked by MongoDB document ID.
