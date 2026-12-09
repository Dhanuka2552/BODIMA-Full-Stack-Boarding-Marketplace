# Phase 1 architecture

The React welcome page runs at `http://localhost:5173`. The Express API runs at `http://localhost:5000`. The welcome page is static and can run independently of the API.

## Backend environment

| Variable | Default | Purpose |
| --- | --- | --- |
| `HOST` | `localhost` | API listening address |
| `PORT` | `5000` | API listening port |
| `MONGODB_URI` | Empty | Optional MongoDB Atlas connection string |

The API starts without a database when the URI is empty. With a URI configured, it connects through Mongoose before accepting requests and exits with a sanitized error if the connection fails.

`GET /api/health` checks whether Express is responding. It performs no database query.

Git and GitHub support version control. Vercel and Render are future deployment targets.
