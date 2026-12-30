# Pressly — Apartment Publication Subscription Management Platform

<img src="apartment-subscription-tracker/frontend/public/pressly-icon.png" alt="Pressly logo" width="160" />

A full-stack web application for managing newspaper and magazine subscriptions across residential apartment communities. Pressly provides dedicated workflows for administrators, residents, and publication vendors, with apartment-level subscription management, vendor analytics, and secure role-based access.

**Live application:** [https://pressly.duckdns.org](https://pressly.duckdns.org)  
**Source code:** [GitHub Repository](https://github.com/vaishnavim2001/newspaper-subscription-tracker)

---

## Table of Contents

1. Overview
2. Features
3. Technology Stack
4. Application Architecture
5. Project Structure
6. Prerequisites
7. Local Installation and Setup
8. Environment Variables
9. Running and Testing the Application
10. Database Design
11. Production Deployment
12. CI/CD and Automation
13. Security Considerations
14. Troubleshooting
15. License

---

## 1. Overview

Pressly simplifies publication subscription management within residential apartment communities.

Instead of managing subscriptions individually, Pressly organizes subscriptions at the apartment level. Residents can browse available publications, subscribe, cancel subscriptions, and view subscription history and monthly billing information.

Publication vendors can manage their catalogs, monitor subscription activity, and export analytics. Administrators oversee user registrations, publications, and apartment subscriptions across the community.

The application supports three roles:

- **Administrator:** Manages users, publications, and subscriptions.
- **Resident:** Browses publications and manages apartment subscriptions.
- **Vendor:** Manages publications and monitors subscription analytics.

---

## 2. Features

### Administrator

- Review, approve, or reject resident registrations.
- Review, approve, or reject vendor registrations.
- View and manage publications across vendors.
- Manage apartment-level subscription records.
- Monitor subscription activity across the community.

### Resident

- Register and access the resident dashboard after approval.
- Browse newspapers and magazines available to their apartment.
- Subscribe to available publications.
- Cancel active subscriptions.
- View apartment-level subscription information and history.
- View monthly subscription bills.

### Vendor

- Register and access the vendor dashboard after approval.
- Create and edit newspaper and magazine listings.
- Archive publications instead of permanently deleting them.
- View publications belonging only to their vendor account.
- Access subscription analytics.
- Export publication subscription information as CSV.

### Authentication and Authorization

- Role-based access control for administrators, residents, and vendors.
- Password hashing using bcrypt.
- JWT-based authentication with short-lived access tokens.
- HTTP-only cookies for refresh-token handling.
- Automatic access-token refresh.
- Redis-backed refresh-session management.
- Logout and session invalidation.
- Server-side authorization checks for protected operations.

### Subscription Management

- Apartment-level subscription records.
- Monthly subscription billing calculations.
- Subscription cancellation and history tracking.
- Duplicate active subscription prevention.
- Publication availability and subscription-date validation.
- Vendor-level data isolation and apartment-level access restrictions.
- Archived publications cannot be newly subscribed to.

---

## 3. Technology Stack

| Component | Technologies |
|---|---|
| Frontend | React 19, Vite |
| Routing | React Router |
| HTTP Client | Axios |
| Backend | Node.js, Express 5 |
| Database | PostgreSQL, Neon |
| Session Management | Redis |
| Authentication | JWT, bcrypt, HTTP-only cookies |
| API Architecture | REST APIs |
| Web Server / Reverse Proxy | Nginx, Caddy |
| Containerization | Docker, Docker Compose |
| Cloud Hosting | AWS EC2 |
| HTTPS | Let's Encrypt |
| Version Control | Git, GitHub |
| Development Assistance | GitHub Copilot, Claude Code |

---

## 4. Application Architecture

Pressly uses a containerized frontend and backend architecture.

### Production Architecture

- **Caddy:** Handles incoming HTTP/HTTPS traffic, obtains and renews TLS certificates, and reverse-proxies requests.
- **Frontend:** React application served through Nginx.
- **Backend:** Node.js and Express REST API.
- **Redis:** Stores refresh-session information.
- **Neon PostgreSQL:** Managed relational database for users, apartments, publications, and subscriptions.
- **AWS EC2:** Hosts the Docker Compose application.

The frontend communicates with the backend through the `/api` reverse-proxy route. Backend and Redis services are not directly exposed to the public internet.

### Authentication Flow

1. Users authenticate with their credentials.
2. The backend validates credentials and issues a short-lived JWT access token.
3. Refresh-session information is maintained using Redis.
4. Refresh tokens are handled through HTTP-only cookies.
5. The frontend can request a new access token when the existing token expires.
6. Logout invalidates the refresh session.

---

## 5. Project Structure

```text
newspaper-subscription-tracker/
│
├── apartment-subscription-tracker/
│   ├── backend/
│   │   ├── migrations/
│   │   ├── .env.example
│   │   ├── Dockerfile
│   │   ├── package.json
│   │   ├── package-lock.json
│   │   └── server.js
│   │
│   ├── database/
│   │   └── schema.sql
│   │
│   ├── frontend/
│   │   ├── public/
│   │   ├── src/
│   │   │   ├── components/
│   │   │   ├── pages/
│   │   │   ├── services/
│   │   │   └── ...
│   │   ├── .env.example
│   │   ├── Dockerfile
│   │   ├── nginx.conf
│   │   └── package.json
│   │
│   ├── Caddyfile
│   ├── docker-compose.yml
│   ├── docker-compose.ec2.yml
│   └── README.md
│
└── .gitignore
```

*Note: This is a representative structure. Additional source files and configuration files may exist.*

---

## 6. Prerequisites

For local development, install:

| Software | Purpose |
|---|---|
| Node.js 22 or compatible version | JavaScript runtime |
| npm | Dependency management |
| PostgreSQL 16+ | Relational database |
| Redis | Session management |
| Git | Version control |
| Docker and Docker Compose | Containerized development and deployment |

Verify installations:

```bash
node --version
npm --version
psql --version
redis-server --version
git --version
docker --version
docker compose version
```

---

## 7. Local Installation and Setup

### Step 1: Clone the repository

```bash
git clone https://github.com/vaishnavim2001/newspaper-subscription-tracker.git
cd newspaper-subscription-tracker/apartment-subscription-tracker
```

### Step 2: Set up PostgreSQL

Ensure PostgreSQL is running.

Create the application database:

```bash
createdb apartment_tracker
```

Apply the baseline schema:

```bash
psql -d apartment_tracker -f database/schema.sql
```

Verify table creation:

```bash
psql -d apartment_tracker -c "\dt"
```

**Important:** `database/schema.sql` is the canonical baseline schema and already includes the changes introduced by the historical migrations. Do not run those migrations again when initializing a fresh database from this schema.

### Step 3: Configure the backend

```bash
cp backend/.env.example backend/.env
```

Update `backend/.env` with your local PostgreSQL and Redis configuration.

Never commit the actual `.env` file.

### Step 4: Configure the frontend

```bash
cp frontend/.env.example frontend/.env
```

Set the local API URL:

```env
VITE_API_BASE_URL=http://localhost:5001/api
```

### Step 5: Start Redis

Start Redis locally:

```bash
redis-server
```

Alternatively, use the Redis service in the local Docker Compose configuration.

### Step 6: Install and start the backend

```bash
cd backend
npm install
npm run dev
```

The backend runs at:

```text
http://localhost:5001
```

### Step 7: Install and start the frontend

Open a second terminal:

```bash
cd frontend
npm install
npm run dev
```

The frontend runs at:

```text
http://localhost:5173
```

Open the frontend URL in a browser to access Pressly.

---

## 8. Environment Variables

### Backend

| Variable | Description | Example |
|---|---|---|
| `PORT` | Backend port | `5001` |
| `NODE_ENV` | Runtime environment | `development` |
| `DATABASE_URL` | PostgreSQL connection string, when configured | Provider connection URL |
| `DB_USER` | PostgreSQL username | `postgres` |
| `DB_HOST` | PostgreSQL host | `localhost` |
| `DB_NAME` | Database name | `apartment_tracker` |
| `DB_PASSWORD` | PostgreSQL password | Local password |
| `DB_PORT` | PostgreSQL port | `5432` |
| `REDIS_URL` | Redis connection URL | `redis://localhost:6379` |
| `JWT_SECRET` | JWT signing secret | Long random secret |
| `FRONTEND_URL` | Allowed frontend origin | `http://localhost:5173` |

The backend supports a `DATABASE_URL` connection string as well as individual database configuration variables.

Example local configuration:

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

### Frontend

| Variable | Description | Example |
|---|---|---|
| `VITE_API_BASE_URL` | Backend API base URL | `http://localhost:5001/api` |

Vite exposes variables prefixed with `VITE_` to frontend code. Never put database credentials, JWT secrets, or other sensitive information in frontend environment variables.

---

## 9. Running and Testing the Application

### Local Development

The application requires PostgreSQL, Redis, the backend, and the frontend to be running.

### Frontend Build

```bash
cd frontend
npm run build
```

### Frontend Linting

```bash
cd frontend
npm run lint
```

### Production Preview

```bash
cd frontend
npm run preview
```

### Docker Compose — Local Environment

From the application root:

```bash
docker compose up -d --build
```

Check running services:

```bash
docker compose ps
```

View logs:

```bash
docker compose logs -f
```

Stop services:

```bash
docker compose down
```

The local Docker Compose configuration uses the local development environment and should not be confused with the EC2 production configuration.

---

## 10. Database Design

PostgreSQL stores account information, apartment details, publications, and subscription records.

### Main Tables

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

### Schema and Migrations

Canonical baseline schema:

```text
database/schema.sql
```

Historical migrations:

```text
backend/migrations/
```

For a new installation, use the canonical schema as described in the setup instructions. For an existing populated database, review its current state before applying any schema changes.

---

## 11. Production Deployment

Pressly is deployed on AWS EC2 using Docker Compose.

### Production URL

[https://pressly.duckdns.org](https://pressly.duckdns.org)

### Deployment Components

| Component | Deployment |
|---|---|
| Cloud Hosting | AWS EC2 |
| Frontend | React served by Nginx |
| Backend | Node.js and Express |
| Database | Neon PostgreSQL |
| Session Store | Redis container |
| Reverse Proxy | Caddy |
| HTTPS | Let's Encrypt |
| Orchestration | Docker Compose |
| Domain | DuckDNS |

### EC2 Deployment Configuration

The production configuration is maintained in:

```text
docker-compose.ec2.yml
```

The production Compose file defines four services:

1. Caddy
2. Frontend
3. Backend
4. Redis

Caddy listens on public ports 80 and 443, manages HTTPS certificates, and forwards requests to the frontend. The frontend proxies `/api` requests to the backend.

The backend connects to Neon PostgreSQL using the production database connection string and to Redis using the internal Docker network.

### Production Environment

The backend production environment uses:

```env
NODE_ENV=production
FRONTEND_URL=https://pressly.duckdns.org
```

Production secrets and connection strings are stored in the EC2 environment configuration, not in the Git repository.

### Deployment Commands

From the application directory on EC2:

```bash
docker compose -f docker-compose.ec2.yml up -d --build
```

Check container status:

```bash
docker compose -f docker-compose.ec2.yml ps
```

View service logs:

```bash
docker compose -f docker-compose.ec2.yml logs --tail=50
```

Restart services:

```bash
docker compose -f docker-compose.ec2.yml restart
```

Stop the application:

```bash
docker compose -f docker-compose.ec2.yml down
```

Do not use `docker compose down -v` unless you intentionally want to remove the associated Docker volumes, including persistent Redis data.

---

## 12. CI/CD and Automation

### Current Deployment Workflow

The application is currently deployed manually to AWS EC2 using Docker Compose.

The current process involves:

1. Updating the application code.
2. Building Docker images.
3. Connecting to the EC2 instance.
4. Pulling or updating the source code.
5. Rebuilding and restarting the Docker services.

### GitHub Actions

Automated GitHub Actions CI checks and continuous deployment are planned improvements. They are not currently configured as an automated deployment pipeline.

Potential future CI checks include:

- Installing frontend dependencies.
- Running ESLint.
- Building the frontend.
- Installing backend dependencies.
- Running backend syntax checks and automated tests.
- Building Docker images to validate container configurations.

A future CD pipeline could automate deployment to AWS EC2 after successful CI checks.

---

## 13. Security Considerations

- Passwords are hashed using bcrypt.
- JWT secrets and database credentials remain private.
- Refresh tokens are handled using HTTP-only cookies.
- Access tokens are short-lived.
- Redis maintains refresh-session information.
- Protected backend routes enforce role-based authorization.
- Vendor operations are restricted to publications owned by the authenticated vendor.
- Apartment subscription operations enforce apartment-level access restrictions.
- Duplicate active subscriptions are prevented.
- Archived publications cannot be newly subscribed to.
- Backend and Redis services are not directly exposed to the public internet in the EC2 deployment.
- HTTPS is configured through Caddy and Let's Encrypt.
- Environment files containing secrets are excluded from version control.

Never commit:

- `backend/.env`
- Database passwords or connection strings
- JWT secrets
- Private API keys
- Cloud credentials
- Private SSH keys

Only environment-variable templates such as `.env.example` should be committed.

---

## 14. Troubleshooting

### Backend cannot connect to PostgreSQL

Check that:

- PostgreSQL is running and reachable.
- The database exists.
- Database connection variables are correct.
- The database schema has been applied.

### Backend cannot connect to Redis

Check that:

- Redis is running.
- `REDIS_URL` is correct.
- The Redis service is reachable.

For local Redis:

```bash
redis-cli ping
```

A successful response is:

```text
PONG
```

### Frontend cannot reach the backend

Check that:

- The backend is running.
- The API base URL is correct.
- The frontend has been rebuilt after changing build-time environment variables.
- The Nginx reverse-proxy configuration is correct.

### Docker services are not running

Check:

```bash
docker compose -f docker-compose.ec2.yml ps
```

Inspect logs:

```bash
docker compose -f docker-compose.ec2.yml logs --tail=100
```

### Database tables are missing

For a new, empty local database:

```bash
psql -d apartment_tracker -f database/schema.sql
```

Do not apply the baseline schema over an existing populated database without reviewing its state first.

---

## 15. License

This project is maintained as a personal portfolio project.