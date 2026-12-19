# BODIMA development guidelines

- Follow the approved phase scope. Phase 10 adds persistent in-app notifications and private inquiry conversations while preserving bookings, property review, owner-managed occupancy, public search, and tenant accounts. External messaging services, payments, and deployment remain outside this phase.
- Keep frontend code in `frontend/`, backend code in `backend/`, and project documentation in `docs/`.
- Use React, Vite, strict TypeScript, and Tailwind CSS for the frontend. Use Express, strict TypeScript, and Mongoose for the backend.
- Preserve the brand identity with Poppins, the tagline “Find your second home.”, and the brand colors defined in `frontend/src/styles.css`.
- Keep credentials and connection strings in backend environment variables. Document new variables in `backend/.env.example` with safe defaults.
- Preserve local ports 5173 and 5000. Run both builds and check affected endpoints before handing off changes.
- Track dependency changes with npm lockfiles. Keep dependencies, compiled files, and local environment files out of Git.
