# 🏠 BODIMA — Find Your Second Home

A full-stack boarding and accommodation marketplace designed
to help university students and working professionals find
suitable accommodation in Sri Lanka.

## 🌐 Live Application

### [🚀 Public Demo — Explore BODIMA](https://bodima-staging.onrender.com/demo)

Explore BODIMA directly without registration or login.

- Browse accommodation listings
- Search and filter properties
- View property details and images
- Experience the responsive user interface

### [🔒 Full Application — Private Staging](https://bodima-staging.onrender.com)

Access the complete cloud-hosted BODIMA application, including
tenant, property owner and administrator functionality.

> The full application requires authorized staging credentials.
> Demonstration access is available on request.

**Cloud Infrastructure:** Render | MongoDB Atlas | Cloudinary

## ✨ Key Features

- Advanced property search and filtering
- Tenant, Property Owner and Admin dashboards
- JWT authentication and role-based access control
- Property management and administrator approvals
- Booking requests and availability management
- Favorites and recently viewed properties
- Private messaging and notifications
- User reporting and support management
- Responsive desktop and mobile interfaces

## 🛠️ Technology Stack

| Category | Technologies |
|---|---|
| Frontend | React, TypeScript, Vite, Tailwind CSS |
| Backend | Node.js, Express.js, TypeScript |
| Database | MongoDB, MongoDB Atlas |
| Image Storage | Cloudinary |
| Cloud Hosting | Render |
| CI & Version Control | GitHub Actions, Git |

## 🏗️ System Architecture

```mermaid
flowchart LR
    A[React Frontend] --> B[Express REST API]
    B --> C[MongoDB Atlas]
    B --> D[Cloudinary]
```

BODIMA uses a modular full-stack TypeScript architecture
with a React frontend and an Express backend.

MongoDB Atlas provides persistent database storage, while
Cloudinary manages property images.

The public demo uses a separate read-only frontend with
synthetic accommodation data.

## 🔐 Security

- Secure JWT authentication and session management
- Role-based access control
- HTTPS, CSP, HSTS and CSRF protection
- Persistent MongoDB-backed rate limiting
- Authenticated Cloudinary image storage
- Secure password management
- Encrypted database backup and recovery
- Isolated read-only public portfolio demo

## 🚀 Getting Started

### 1. Clone the repository

```bash
git clone https://github.com/Dhanuka2552/Bodima.git
cd Bodima
git switch develop
```

### 2. Install dependencies

```bash
npm ci --prefix backend
npm ci --prefix frontend
```

### 3. Configure the environment

Configure the local environment using the repository's
environment templates and documentation.

### 4. Run the application

Start the backend and frontend in separate terminals.

```bash
npm run dev --prefix backend
npm run dev --prefix frontend
```

**Frontend:** http://localhost:5173

**Backend:** http://localhost:5000

## ✅ Project Status

| Milestone | Status |
|---|---|
| Full-Stack Development | ✅ Completed |
| Functional Testing | ✅ Passed |
| Automated Regression Testing | ✅ Passed |
| GitHub Actions CI | ✅ Passed |
| Cloud Staging Deployment | ✅ Live |
| Public Portfolio Demo | ✅ Deployed |
| Encrypted Backup and Recovery | ✅ Verified |

BODIMA has successfully completed its major development
phases and private staging deployment.

Public commercial launch remains pending.

## 👨‍💻 Developer

### Dhanuka Neranjan Wijesuriya

**BSc (Hons) Information Technology Undergraduate**  
Horizon Campus, Sri Lanka

Aspiring Full-Stack Developer & Software Engineer

- [GitHub](https://github.com/Dhanuka2552)
- [LinkedIn](https://www.linkedin.com/in/dhanuka-neranjan-0309202a1/)
- [Portfolio](https://dhanu-portfolio-weld.vercel.app/index.html)

---

### ❤️ BODIMA — Find Your Second Home.
