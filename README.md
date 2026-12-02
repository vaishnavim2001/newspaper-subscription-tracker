# Apartment Newspaper Subscription Tracker

A full-stack web application for managing newspaper and magazine subscriptions across households in an apartment complex. The application provides separate dashboards for administrators, residents, and publication vendors, with apartment-level subscription management, approval workflows, publication management, and subscription analytics.

This project is being developed as a portfolio project to demonstrate modern full-stack development practices, secure authentication, role-based authorization, database design, and API development using React, Node.js, Express, PostgreSQL, and Redis.

---

## Features

### Admin Dashboard

- View and manage apartment information.
- Manage newspaper and magazine publications.
- Create and manage subscriptions for apartments.
- View subscriptions associated with individual apartments.
- Cancel active subscriptions.
- View monthly subscription bill totals.
- Review resident and vendor registration requests.
- Approve or reject pending registrations.
- Manage vendor and publication-related administrative workflows.
- Exclude archived publications from new subscription creation.

### Resident Dashboard

- Register with an apartment selection.
- Log in securely after administrator approval.
- View available newspapers and magazines.
- Subscribe to available publications for their apartment.
- View active subscriptions.
- View monthly subscription bills.
- Track subscribed publications.
- Prevent duplicate active subscriptions to the same publication within an apartment.

### Vendor Dashboard

- Register as a publication vendor and await administrator approval.
- Add newspapers and magazines to the publication directory.
- Edit publications owned by the vendor.
- Archive or deactivate their own publications.
- View active subscription counts for their publications.
- View publication-level subscription analytics.
- Identify popular publications.
- Export vendor analytics and publication data as CSV.
- Access aggregate subscription information without exposing residents' personal information.

### Authentication and Authorization

- JWT-based access-token authentication.
- Refresh-token authentication.
- Secure, HTTP-only refresh-token cookies.
- Redis-backed session and refresh-token management.
- Automatic access-token refresh.
- Role-based access control for administrators, residents, and vendors.
- Registration approval workflow.
- Database-backed role and account-status verification for protected requests.
- Production cookies configured with the `Secure` attribute when running in production.

### Subscription Management

- Apartment-level subscription tracking.
- One active subscription per apartment/publication combination.
- PostgreSQL transaction-level advisory locking to prevent concurrent duplicate subscription creation through the application.
- Subscription cancellation while preserving historical subscription records.
- Active and archived publication handling.

---

## Tech Stack

### Frontend

- React
- Vite
- React Router
- Axios
- JavaScript
- CSS

### Backend

- Node.js
- Express.js
- REST API
- JavaScript

### Database

- PostgreSQL
- Relational database design
- Foreign-key constraints and indexes
- SQL transactions

### Authentication and Security

- JSON Web Tokens (JWT)
- Access and refresh tokens
- HTTP-only cookies
- bcrypt password hashing
- Role-based authorization
- Registration approval checks
- Input validation
- CSV formula-injection protection

### Caching and Session Management

- Redis
- Server-side session and refresh-token management

### Development and Deployment Tools

- Git and GitHub
- npm
- Vite development server
- ESLint
- Vercel and Render as deployment targets

---

## Project Structure

The repository contains the application inside the `apartment-subscription-tracker/` directory.

```text
newspaper-subscription-tracker/
│
├── apartment-subscription-tracker/
│   │
│   ├── frontend/
│   │   ├── src/
│   │   │   ├── components/
│   │   │   ├── context/
│   │   │   ├── pages/
│   │   │   └── services/
│   │   ├── package.json
│   │   └── vite.config.js
│   │
│   ├── backend/
│   │   ├── migrations/
│   │   ├── server.js
│   │   ├── package.json
│   │   └── .env
│   │
│   ├── database/
│   │   └── schema.sql
│   │
│   └── README.md
│
└── .gitignore
```

*Note: The structure above highlights the main application directories and files; individual source files and configuration files may be omitted for brevity.*

---

## Database Design

The application uses PostgreSQL with four primary relational tables.

### 1. apartments

Stores apartment and unit information, including unit numbers and floor details.

### 2. users

Stores user account information, including:

- Email and password hash.
- User role (`admin`, `resident`, or `vendor`).
- Associated apartment for resident accounts.
- Registration approval status (`pending`, `approved`, or `rejected`).

### 3. publications

Stores newspaper and magazine information, including:

- Publication name and type.
- Description and language.
- Monthly subscription price.
- Active/archive status.
- Vendor ownership through `vendor_id`.

Legacy or administrator-managed publications can have a null vendor owner.

### 4. subscriptions

Maps apartments to publications and stores subscription information, including:

- Apartment ID.
- Publication ID.
- Subscription start date.
- Active/inactive status.

The application follows an apartment-level subscription model: an apartment can have only one active subscription to a particular publication at a time.

---

## Authentication and Registration Workflow

1. A user registers as a resident or vendor.
2. The registration is stored with a pending approval status.
3. An administrator reviews the registration.
4. The administrator approves or rejects the request.
5. Only approved accounts can log in and access their role-specific functionality.
6. Access tokens authenticate protected API requests.
7. Refresh tokens are stored in HTTP-only cookies and managed through Redis-backed session handling.
8. Access tokens can be refreshed without requiring the user to log in again while the session remains valid.

The backend also verifies the current account role and approval status against the database when authenticating protected requests.

---

## REST API

The Express backend exposes REST endpoints organized around the following functional areas:

| Area | Functionality |
|---|---|
| Authentication | Registration, login, token refresh, logout, and current-user information |
| Apartments | Apartment listing and apartment-related information |
| Users | Registration approval and administrative user management |
| Publications | Publication listing and publication management |
| Subscriptions | Subscription creation, listing, and cancellation |
| Vendor | Vendor-owned publication management and analytics |

All protected operations enforce the appropriate authentication and role-based authorization rules.

---

## Getting Started

### Prerequisites

Install the following before running the application:

- Node.js and npm
- PostgreSQL
- Redis
- Git

### 1. Clone the repository

```bash
git clone https://github.com/vaishnavim2001/newspaper-subscription-tracker.git
cd newspaper-subscription-tracker
```

### 2. Set up the backend

```bash
cd apartment-subscription-tracker/backend
npm install
```

Configure the backend `.env` file with the required PostgreSQL connection settings, Redis connection settings, authentication secrets, and other environment-specific configuration.

Do not commit `.env` files or expose authentication secrets.

Start the backend using the development script configured in `backend/package.json`:

```bash
npm run dev
```

The local backend development server uses port `5001` by default unless overridden by the `PORT` environment variable.

### 3. Set up the frontend

Open another terminal from the repository root:

```bash
cd apartment-subscription-tracker/frontend
npm install
npm run dev
```

The Vite development server runs on port `5173` by default.

### 4. Run frontend checks

From the frontend directory:

```bash
npm run lint
npm run build
```

---

## Database Migrations

Database migrations are maintained in:

```text
apartment-subscription-tracker/backend/migrations/
```

The vendor-role migration is:

```text
002_add_vendor_role.sql
```

It introduces vendor role support, publication ownership, publication metadata and availability fields, and supporting indexes and constraints.

Before applying migrations to an existing database, inspect its current schema and migration state. The vendor migration's schema changes have already been applied to the development database used during this project's implementation. Do not reapply or modify an existing database without first checking its current state.

For a fresh database, review the migration and apply it once using the PostgreSQL connection settings configured for the backend.

---

## Validation and Testing

The project currently includes the following development checks:

- Backend JavaScript syntax validation using `node --check`.
- Frontend linting using ESLint.
- Frontend production build validation using Vite.
- Git diff validation using `git diff --check`.

The frontend lint and production build checks have passed after the latest code changes.

Full automated backend integration testing and comprehensive database-backed end-to-end testing remain areas for improvement.

---

## Planned Improvements

- Automated backend unit and integration tests.
- End-to-end testing across admin, resident, and vendor workflows.
- Email notifications for registration approvals and subscription updates.
- Subscription billing history and reports.
- Docker-based development and deployment.
- GitHub Actions CI/CD.
- Production deployment and environment configuration.
- Additional UI/UX improvements.
- Database-level enforcement of subscription uniqueness.

---

## Learning Objectives

This project demonstrates practical experience with:

- React and component-based frontend architecture.
- RESTful API design using Express.js.
- PostgreSQL schema design and relational data modeling.
- JWT authentication and refresh-token workflows.
- Redis-backed session management.
- Role-based authorization.
- Secure cookie configuration and password hashing.
- Multi-role application architecture.
- SQL transactions and concurrency control.
- Input validation and data security.
- Git-based version control and collaborative development workflows.

---

## License

This project is intended for educational and portfolio purposes.