# 🏠 BODIMA — Find Your Second Home

A full-stack boarding and accommodation marketplace designed
to help university students and working professionals find
suitable accommodation in Sri Lanka.

## 🌐 Live Demo

[Visit BODIMA Website](https://bodima-staging.onrender.com)

Deployed on Render with MongoDB Atlas and Cloudinary.

> Live private staging — authorized access required.

## ✨ Features

- Advanced property search and filtering
- Tenant, Property Owner and Admin dashboards
- JWT authentication and role-based access control
- Property management and administrator approvals
- Booking requests and availability management
- Favorites and recently viewed properties
- Private messaging and notifications
- User reporting and support management
- Responsive desktop and mobile interfaces

## 🛠️ Tech Stack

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

## 🔐 Security

- Secure authentication and session management
- Role-based authorization
- HTTPS, CSP, HSTS and CSRF protection
- Persistent rate limiting
- Authenticated image storage
- Encrypted backup and recovery

## 🚀 Getting Started

```bash
git clone https://github.com/Dhanuka2552/Bodima.git
cd Bodima
git switch develop
npm ci --prefix backend
npm ci --prefix frontend
```

Configure the local environment using the repository
configuration templates.

Start the backend and frontend in separate terminals.

```bash
npm run dev --prefix backend
npm run dev --prefix frontend
```

Frontend: http://localhost:5173

## ✅ Project Status

- Full-stack development — Completed
- Automated and manual testing — Passed
- Private cloud staging deployment — Live
- GitHub Actions CI — Passed
- Encrypted backup and recovery — Verified

Public commercial launch remains pending.

## 👨‍💻 Developer

**Dhanuka Neranjan Wijesuriya**

BSc (Hons) Information Technology | Horizon Campus

[GitHub](https://github.com/Dhanuka2552) |
[LinkedIn](https://www.linkedin.com/in/dhanuka-neranjan-0309202a1/) |
[Portfolio](https://dhanu-portfolio-weld.vercel.app/index.html)

---

**BODIMA — Find Your Second Home.**
