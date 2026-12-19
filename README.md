# 🏠 BODIMA — Find Your Second Home

A full-stack boarding and accommodation marketplace designed
to help university students and working professionals find
suitable accommodation in Sri Lanka.

## 🌐 Live Demo

### [🚀 Launch BODIMA Live Demo](https://bodima-staging.onrender.com/demo)

Explore BODIMA directly without registration or login.

- Browse accommodation listings
- Search and filter properties
- View property details and images
- Experience the responsive user interface

**Cloud Deployment:** Render | MongoDB Atlas | Cloudinary

> The public demo is a read-only portfolio demonstration using synthetic data.
> The complete application remains protected in a private staging environment.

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

The full application uses a React frontend and an Express REST API,
with MongoDB Atlas for persistent data and Cloudinary for image storage.

The public demo uses a separate read-only frontend with synthetic
property data.

## 🔐 Security

- Secure authentication and session management
- Role-based authorization
- HTTPS, CSP, HSTS and CSRF protection
- Persistent rate limiting for the private application
- Authenticated image storage
- Encrypted backup and recovery
- Isolated read-only portfolio demo

## 🚀 Getting Started

### Clone the repository

```bash
git clone https://github.com/Dhanuka2552/Bodima.git
cd Bodima
git switch develop
```

### Install dependencies

```bash
npm ci --prefix backend
npm ci --prefix frontend
```

Configure the local environment using the repository
configuration templates.

### Run the application

Start the backend and frontend in separate terminals.

```bash
npm run dev --prefix backend
npm run dev --prefix frontend
```

Frontend: `http://localhost:5173`

Backend: `http://localhost:5000`

## ✅ Project Status

- Full-stack development — Completed
- Automated and manual testing — Passed
- Cloud staging deployment — Live
- Public portfolio demo — Deployed
- GitHub Actions CI — Passed
- Encrypted backup and recovery — Verified

Public commercial launch remains pending.

## 👨‍💻 Developer

### Dhanuka Neranjan Wijesuriya

BSc (Hons) Information Technology Undergraduate  
Horizon Campus, Sri Lanka

Aspiring Full-Stack Developer & Software Engineer

[GitHub](https://github.com/Dhanuka2552) |
[LinkedIn](https://www.linkedin.com/in/dhanuka-neranjan-0309202a1/) |
[Portfolio](https://dhanu-portfolio-weld.vercel.app/index.html)

---

### ❤️ BODIMA — Find Your Second Home.
