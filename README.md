# Apartment Newspaper Subscription Tracker

A full-stack web application for managing newspaper and magazine subscriptions across apartments in a residential complex. The platform provides separate functionality for administrators, residents, and publication vendors, with apartment-level subscription management.

---

## Table of Contents

1. [Overview](#overview)
2. [Features](#features)
3. [Technology Stack](#technology-stack)
4. [Project Structure](#project-structure)
5. [Prerequisites](#prerequisites)
6. [Local Installation and Setup](#local-installation-and-setup)
7. [Environment Variables](#environment-variables)
8. [Running the Application](#running-the-application)
9. [Account Registration and Approval](#account-registration-and-approval)
10. [Database Information](#database-information)
11. [Production Deployment](#production-deployment)
12. [Troubleshooting](#troubleshooting)
13. [Security Considerations](#security-considerations)

---

## 1. Overview

The Apartment Newspaper Subscription Tracker simplifies the management of newspaper and magazine subscriptions within residential apartment communities.

Instead of managing subscriptions individually, the application organizes subscriptions at the apartment level. Residents can view available publications, subscribe to them, cancel subscriptions, and track monthly bills.

Vendors can manage their publications and monitor subscription activity, while administrators oversee registrations, publications, and subscriptions across the residential community.

The application implements role-based access control to ensure that administrators, residents, and vendors can access only the functionality permitted for their roles.

---

## 2. Features

### Administrator

- Review and approve or reject resident registrations.
- Review and approve or reject vendor registrations.
- View and manage publications across vendors.
- Manage apartment subscription records.
- Monitor subscription activity.
- Access administrative management functionality.

### Resident

- Register and access the resident dashboard.
- View newspapers and magazines available to their apartment.
- Subscribe to available publications.
- Cancel active subscriptions.
- View apartment-level subscription information.
- View subscription history.
- View monthly subscription bills.

### Vendor

- Register and access the vendor dashboard after approval.
- Add new newspapers and magazines.
- Edit publication details.
- Archive publications instead of permanently deleting them.
- View only publications belonging to their vendor account.
- View subscription analytics, including the number of residents subscribed to publications.
- Export publication subscription information as CSV.

### Authentication and Authorization

- Role-based access control for administrators, residents, and vendors.
- Password hashing using bcrypt.
- JWT-based authentication.
- HTTP-only cookies for refresh-token handling.
- Automatic access-token refresh.
- Redis-backed session management.
- Logout and session invalidation.
- Server-side authorization checks for protected operations.

### Subscription Management

- Apartment-level subscriptions rather than individual resident-level subscriptions.
- Monthly subscription billing calculations.
- Subscription cancellation and history tracking.
- Duplicate active subscription prevention.
- Validation of publication availability and subscription dates.
- Protection against unauthorized access to another vendor's publications or another apartment's subscription information.

---

## 3. Technology Stack

| Component | Technologies |
|---|---|
| Frontend | React 19, Vite |
| Routing | React Router |
| HTTP Client | Axios |
| Backend | Node.js, Express 5 |
| Database | PostgreSQL |
| Authentication | JWT, bcrypt |
| Session Management | Redis |
| API Architecture | REST API |
| Version Control | Git and GitHub |

---

## 4. Project Structure

```text
apartment-subscription-tracker/
│
├── backend/
│   ├── migrations/
│   │   ├── 001_add_user_approval_status.sql
│   │   └── 002_add_vendor_role.sql
│   │
│   ├── .env.example
│   ├── package.json
│   ├── package-lock.json
│   └── server.js
│
├── database/
│   └── schema.sql
│
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── services/
│   │   └── ...
│   │
│   ├── .env.example
│   ├── package.json
│   └── package-lock.json
│
├── .gitignore
└── README.md
```

*Note: The structure above highlights the main project files. Individual source folders may contain additional components, pages, and modules.*

---

## 5. Prerequisites

Install the following tools before setting up the application.

| Software | Purpose |
|---|---|
| Node.js | Backend and frontend JavaScript runtime |
| npm | Dependency management |
| PostgreSQL 16+ | Relational database |
| Redis | Session management |
| Git | Version control |

Verify the installations:

```bash
node --version
npm --version
psql --version
redis-server --version
git --version
```

If a command is not recognized, install the corresponding software and ensure it is available in your system PATH.

---

## 6. Local Installation and Setup

### Step 1: Clone the repository

```bash
git clone https://github.com/vaishnavim2001/newspaper-subscription-tracker.git
```

Navigate to the application directory:

```bash
cd newspaper-subscription-tracker/apartment-subscription-tracker
```

### Step 2: Set up PostgreSQL

Ensure PostgreSQL is running.

Create the application database:

```bash
createdb apartment_tracker
```

Apply the database schema:

```bash
psql -d apartment_tracker -f database/schema.sql
```

The schema creates the tables, relationships, constraints, and indexes required by the application.

The current `database/schema.sql` represents the complete baseline schema, including changes introduced by the historical migrations.

**Important:** When setting up a fresh database using `database/schema.sql`, do not run the historical migrations `001_add_user_approval_status.sql` and `002_add_vendor_role.sql` again. Their changes are already included in the baseline schema.

To verify that the tables were created:

```bash
psql -d apartment_tracker -c "\dt"
```

To connect to the database interactively:

```bash
psql -d apartment_tracker
```

To exit the PostgreSQL shell:

```sql
\q
```

### Step 3: Configure the backend environment

From the project root, create the backend environment file:

```bash
cp backend/.env.example backend/.env
```

Open `backend/.env` and update the configuration with your local PostgreSQL and Redis credentials.

Refer to the [Environment Variables](#7-environment-variables) section for details.

**Never commit your actual `.env` file.**

### Step 4: Configure the frontend environment

Create the frontend environment file:

```bash
cp frontend/.env.example frontend/.env
```

The default local configuration is:

```env
VITE_API_BASE_URL=http://localhost:5001/api
```

This points the frontend to the local backend API.

### Step 5: Start Redis

Ensure that Redis is running and accessible using the URL configured in `backend/.env`.

For a local installation, you can start Redis using:

```bash
redis-server
```

Keep the Redis process running in its terminal.

If Redis is already running as a background service, you do not need to start another instance.

### Step 6: Install backend dependencies

Open a terminal from the application root:

```bash
cd backend
```

Install dependencies:

```bash
npm install
```

Start the backend development server:

```bash
npm run dev
```

The backend should start on:

```text
http://localhost:5001
```

The backend requires PostgreSQL and Redis to be accessible during startup.

### Step 7: Install frontend dependencies

Open a **second terminal** from the application root.

Navigate to the frontend:

```bash
cd frontend
```

Install dependencies:

```bash
npm install
```

Start the Vite development server:

```bash
npm run dev
```

The frontend should be available at:

```text
http://localhost:5173
```

Open the frontend URL in your browser to access the application.

---

## 7. Environment Variables

### Backend Configuration

The backend uses the following environment variables.

| Variable | Description | Local Example |
|---|---|---|
| `PORT` | Port on which the backend runs | `5001` |
| `NODE_ENV` | Application environment | `development` |
| `DB_USER` | PostgreSQL username | `postgres` |
| `DB_HOST` | PostgreSQL host | `localhost` |
| `DB_NAME` | PostgreSQL database name | `apartment_tracker` |
| `DB_PASSWORD` | PostgreSQL password | Your local password |
| `DB_PORT` | PostgreSQL port | `5432` |
| `REDIS_URL` | Redis connection URL | `redis://localhost:6379` |
| `JWT_SECRET` | Secret used to sign and verify JWTs | A long random secret |
| `FRONTEND_URL` | Allowed frontend origin for CORS | `http://localhost:5173` |

Example backend configuration:

```env
PORT=5001
NODE_ENV=development

DB_USER=your_postgres_username
DB_HOST=localhost
DB_NAME=apartment_tracker
DB_PASSWORD=your_postgres_password
DB_PORT=5432

REDIS_URL=redis://localhost:6379

JWT_SECRET=replace_with_a_long_random_secret

FRONTEND_URL=http://localhost:5173
```

Replace the example values with your actual local configuration.

### Frontend Configuration

The frontend uses:

| Variable | Description | Local Example |
|---|---|---|
| `VITE_API_BASE_URL` | Base URL of the backend API | `http://localhost:5001/api` |

Example:

```env
VITE_API_BASE_URL=http://localhost:5001/api
```

The frontend API service uses this environment variable and falls back to the local API URL if it is not provided.

**Important:** Vite exposes variables prefixed with `VITE_` to frontend code. Never put passwords, JWT secrets, database credentials, or other sensitive values in frontend environment variables.

---

## 8. Running the Application

To use the application locally, ensure the following services are running:

| Service | Address |
|---|---|
| PostgreSQL | `localhost:5432` |
| Redis | `localhost:6379` |
| Backend | `http://localhost:5001` |
| Frontend | `http://localhost:5173` |

### Recommended terminal arrangement

Keep three terminal sessions open:

**Terminal 1 — Redis**

```bash
redis-server
```

**Terminal 2 — Backend**

```bash
cd apartment-subscription-tracker/backend
npm run dev
```

**Terminal 3 — Frontend**

```bash
cd apartment-subscription-tracker/frontend
npm run dev
```

The backend and frontend should remain running while you use the application.

### Frontend build

To generate an optimized production frontend build:

```bash
cd frontend
npm run build
```

The generated files are placed in the `frontend/dist` directory.

To preview the production build locally:

```bash
npm run preview
```

### Frontend linting

To run the frontend ESLint checks:

```bash
cd frontend
npm run lint
```

---

## 9. Account Registration and Approval

The application supports three roles:

- Admin
- Resident
- Vendor

### Resident Registration

1. Open the application.
2. Select the resident registration option.
3. Provide the required registration information.
4. Submit the registration.
5. Wait for administrator approval.
6. Log in after approval.

### Vendor Registration

1. Open the application.
2. Select the vendor registration option.
3. Provide the required registration information.
4. Submit the registration.
5. Wait for administrator approval.
6. Log in after approval.

### Administrator Account

Public registration is restricted to resident and vendor accounts.

The initial administrator account must be provisioned through a controlled database setup process. Do not attempt to create an administrator through the public registration form.

Once an administrator account is available, the administrator can review pending resident and vendor registrations.

---

## 10. Database Information

The application uses PostgreSQL to store account information, apartment details, publications, and subscription records.

### Main Database Tables

| Table | Purpose |
|---|---|
| `apartments` | Stores apartment information |
| `users` | Stores administrator, resident, and vendor accounts |
| `publications` | Stores newspaper and magazine information |
| `subscriptions` | Stores apartment-level subscription records |

### Database Relationships

- Users can be associated with apartments.
- Vendors can own multiple publications.
- Publications are associated with vendors.
- Subscriptions connect apartments with publications.
- Subscription records preserve information needed for subscription history.

### Database Schema

The canonical database schema is maintained in:

```text
database/schema.sql
```

Historical migrations are maintained in:

```text
backend/migrations/
```

For a new installation, use the canonical schema file as described in the setup instructions.

---

## 11. Production Deployment

The application can be deployed using separate hosting services for the frontend, backend, PostgreSQL database, and Redis instance.

The following considerations apply before deploying.

### Backend Deployment

Configure the backend hosting environment with:

- `PORT`
- `NODE_ENV=production`
- `DB_USER`
- `DB_HOST`
- `DB_NAME`
- `DB_PASSWORD`
- `DB_PORT`
- `REDIS_URL`
- `JWT_SECRET`
- `FRONTEND_URL`

Use the hosting provider's environment-variable settings rather than committing production credentials.

The backend startup command is:

```bash
npm start
```

### Frontend Deployment

Configure the frontend build environment with:

```env
VITE_API_BASE_URL=https://your-backend-domain.com/api
```

Build the frontend:

```bash
npm run build
```

Deploy the generated `dist` directory using a static hosting provider.

### PostgreSQL Deployment

- Provision a production PostgreSQL database.
- Configure the backend with the production database connection details.
- Apply `database/schema.sql` to a new empty database.
- Use secure database credentials.
- Avoid exposing the database publicly unless required and properly secured.

### Redis Deployment

- Provision a production Redis instance.
- Configure `REDIS_URL` with the provider's connection URL.
- Ensure the backend can securely connect to Redis.

### Production Security

- Use HTTPS for both frontend and backend.
- Configure secure authentication cookies.
- Ensure CORS allows only the deployed frontend origin.
- Use strong, randomly generated JWT secrets.
- Keep credentials out of GitHub.
- Use appropriate database access permissions.
- Verify refresh-token and logout behavior in the deployed environment.

---

## 12. Troubleshooting

### Backend cannot connect to PostgreSQL

Check that:

- PostgreSQL is running.
- The database exists.
- `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_NAME`, and `DB_PORT` are correct.
- The database schema has been applied.

Check database connectivity:

```bash
psql -d apartment_tracker
```

### Backend cannot connect to Redis

Check that:

- Redis is running.
- `REDIS_URL` is correct.
- The Redis server is reachable.

Test Redis connectivity:

```bash
redis-cli ping
```

A successful response should be:

```text
PONG
```

### Frontend cannot reach the backend

Check that:

- The backend is running.
- The backend is listening on the expected port.
- `VITE_API_BASE_URL` points to the correct backend API URL.
- `FRONTEND_URL` matches the frontend origin.
- The frontend has been restarted after changing its environment variables.

### Port already in use

If a port is already occupied, identify the process using it and stop that process or configure the application to use another available port.

### Dependencies are missing

Run the following from the relevant application directory:

```bash
npm install
```

### Database tables are missing

Verify that the schema was applied:

```bash
psql -d apartment_tracker -c "\dt"
```

If the database is newly created and empty, apply:

```bash
psql -d apartment_tracker -f database/schema.sql
```

Do not apply the baseline schema over an existing populated database without first reviewing its state and planning the database changes.

---

## 13. Security Considerations

- Passwords are hashed using bcrypt before being stored.
- JWT secrets and database credentials must remain private.
- Refresh tokens are handled through HTTP-only cookies.
- Protected backend routes enforce role-based authorization.
- Vendor operations are restricted to publications owned by the authenticated vendor.
- Apartment subscription operations enforce apartment-level access restrictions.
- Duplicate active subscriptions are prevented.
- Archived publications cannot be newly subscribed to.
- Environment files containing secrets are excluded from version control.

Never commit:

- `backend/.env`
- `frontend/.env` if it contains local configuration
- Database passwords
- JWT secrets
- Production connection strings
- Private API keys

Only the `.env.example` templates should be committed.

---

## License

This project is maintained as a personal portfolio project.