# Phase 4 authentication

Use `http://localhost:5173` for the frontend and `http://localhost:5000` for the API. Set a random hex-encoded `JWT_SECRET` of at least 32 bytes in the ignored `backend/.env`.

| Method and path | Behavior |
| --- | --- |
| `POST /api/auth/register` | Creates a tenant or property owner and starts a session. Returns 201, or 409 if the normalized email already exists. |
| `POST /api/auth/login` | Validates email and password and starts a session. Returns 200 or 401. |
| `POST /api/auth/logout` | Revokes the session in MongoDB, clears the cookie, and returns 204. |
| `GET /api/auth/me` | Returns the signed-in account, or 401. |
| `GET /api/auth/owner` | Requires a property owner. Returns 401 for a missing session and 403 for a tenant. |

Registration expects `fullName`, `email`, `phone`, `password`, `confirmPassword`, and `role` (`tenant` or `property_owner`). Login expects `email` and `password`. Passwords must have at least 12 characters on registration and fit within bcrypt's 72-byte limit. Authenticated responses include the account ID, name, email, phone, and role.

The API stores user profiles and bcrypt hashes in `bodima.users`, whose email index enforces uniqueness. `bodima.auth_sessions` stores revocable session IDs with expiry and a TTL index. The eight-hour JWT is sent in an HttpOnly, SameSite=Strict cookie scoped to the auth API. With `NODE_ENV=production` the cookie also requires HTTPS. Client-side JavaScript receives only the public account fields.

Auth POSTs require a trusted local frontend Origin, `Content-Type: application/json`, and `X-Bodima-CSRF: 1`. The browser must pass a CORS preflight for the custom header. Registration is limited to eight requests per IP per 15 minutes and login to ten failed attempts per IP per 15 minutes. These counters live in memory in the current single API process. [OWASP CSRF Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html)

The frontend provides `/login`, `/register`, `/account`, and the owner-only `/owner` route. Property browsing remains public.
