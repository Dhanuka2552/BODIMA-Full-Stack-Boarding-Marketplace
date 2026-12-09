# BODIMA development guidelines

- Follow the approved phase scope. Phase 3 covers the marketplace homepage, the read-only property API, and MongoDB access limited to the `bodima` database. Authentication, payments, public write endpoints, and deployment require approval for a later phase.
- Keep frontend code in `frontend/`, backend code in `backend/`, and project documentation in `docs/`.
- Use React, Vite, strict TypeScript, and Tailwind CSS for the frontend. Use Express, strict TypeScript, and Mongoose for the backend.
- Preserve the brand identity with Poppins, the tagline “Find your second home.”, and the brand colors defined in `frontend/src/styles.css`.
- Keep credentials and connection strings in backend environment variables. Document new variables in `backend/.env.example` with safe defaults.
- Preserve local ports 5173 and 5000. Run both builds and check affected endpoints before handing off changes.
- Track dependency changes with npm lockfiles. Keep dependencies, compiled files, and local environment files out of Git.
