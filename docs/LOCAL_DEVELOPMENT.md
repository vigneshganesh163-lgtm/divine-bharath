# Divine Bharat Release 1 — Local Development Guide

This guide covers running the Divine Bharat **Public Website**, **Backend API**, **Admin Portal**, and **PostgreSQL** locally.

---

## 1. Prerequisites

- **Node.js:** `>= 20.x` (verified on `v22.20.0`)
- **npm:** `>= 10.x` (npm workspaces)
- **PostgreSQL:** `16.x` (local Homebrew PostgreSQL `16.16`)

---

## 2. Local PostgreSQL Setup

```bash
# Start Homebrew PostgreSQL 16 (if stopped)
brew services start postgresql@16

# Verify PostgreSQL is accepting connections
pg_isready -h 127.0.0.1 -p 5432

# Create local dev & test databases (only once; never resets existing DBs)
createdb -h 127.0.0.1 -p 5432 divine_bharat_dev
createdb -h 127.0.0.1 -p 5432 divine_bharat_test
```

---

## 3. Environment Configuration

Copy the templates without committing `.env` files:

```bash
cp backend/.env.example backend/.env
cp admin/.env.example admin/.env
```

Update `DATABASE_URL` and `ADMIN_JWT_ACCESS_SECRET` in `backend/.env`.

---

## 4. Database Migrations, Seed & Super Admin Bootstrap

```bash
# Install dependencies & generate Prisma Client
npm install
npm run prisma:generate

# Apply versioned Prisma migrations (never use db push in production)
npm run prisma:migrate:deploy

# Seed permissions (39), Super Admin role, and all 11 official services (idempotent)
npm run prisma:seed

# Bootstrap a Super Admin account explicitly (no default credentials exist)
BOOTSTRAP_ADMIN_EMAIL="admin@divinebharat.in" \
BOOTSTRAP_ADMIN_NAME="Divine Bharat Super Admin" \
BOOTSTRAP_ADMIN_PASSWORD="<strong-12+-char-password>" \
npm run bootstrap:super-admin
```

*(In an interactive terminal, running `npm run bootstrap:super-admin` without env vars prompts interactively with masked password input and never prints the password.)*

---

## 5. Run & Validate Commands

| Task | Command | URL / Output |
|---|---|---|
| Existing Public Website | `npm start` *(or `npm run dev:public`)* | `http://localhost:3000` |
| Backend API (watch mode) | `npm run dev:backend` | `http://localhost:4000/api/v1/health` |
| Admin Portal (Vite dev) | `npm run dev:admin` | `http://localhost:5173` |
| Automated Backend & DB Tests | `DATABASE_URL=postgresql://gayathri@127.0.0.1:5432/divine_bharat_test npm test` | Runs Vitest + PostgreSQL constraint & API tests |
| TypeScript Checks (All) | `npm run typecheck` | Verifies `backend` and `admin` |
| Build All (Public + BE + Admin) | `npm run build` | `dist-public/`, `backend/dist/`, `admin/dist/` |
