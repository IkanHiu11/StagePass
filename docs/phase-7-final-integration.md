# StagePass — Phase 7: Final Integration & Production Readiness

## 1. Architecture Overview

StagePass is a full-stack Event Ticketing System organized as a decoupled monorepo:

- **Frontend (`client/`):** React 19 + TypeScript + Vite SPA styled with Tailwind CSS v3. Uses Axios (`withCredentials: true`) and React Router v7 with role-protected routes (`USER`, `ADMIN`).
- **Backend (`server/`):** Node.js + Express 4 + TypeScript REST API structured into routes, Zod validators, controllers, services, and centralized error middleware.
- **Database (`server/prisma/`):** PostgreSQL 16 accessed via Prisma ORM 6 (`User`, `Event`, `Transaction`, `PaymentProof`, `PaymentVerificationLog`, `Ticket`).

## 2. Database Configuration & P1000 Diagnosis

- **Service:** Windows service `postgresql-x64-16` (`C:\Program Files\PostgreSQL\16\bin\pg_ctl.exe`) is `Running` and listening on `localhost:5432`.
- **Auth Method:** `C:\Program Files\PostgreSQL\16\data\pg_hba.conf` enforces `scram-sha-256` on `127.0.0.1/32` and `::1/128`.
- **Configured Target (`server/.env`):** Host `localhost:5432`, database `stagepass_db`, role `stagepass`.
- **Blocker:** `npx prisma migrate status` and `npx prisma migrate deploy` fail with `P1000: Authentication failed against database server, the provided database credentials for stagepass are not valid.` Because `postgres` superuser credentials are not stored in the workspace, automated database role creation or migration execution was halted safely without mutating PostgreSQL.

## 3. Migration & Seed Status

All 3 migrations exist and pass `prisma validate`:
1. `20261209000000_init` — `User`, `Event`, `Transaction`, `Ticket`, enums (`Role`, `EventStatus`, `TransactionStatus`).
2. `20261210000000_payment_verification` — `PaymentProof`, `PaymentVerificationLog`.
3. `20261210120000_ticket_qr_checkin` — `TicketStatus` enum (`VALID`, `USED`, `CANCELLED`), `event_id`, `qr_token_hash`, `status`, `issued_at`, `checked_in_at`, `checked_in_by_id`.

**Status:** Pending live PostgreSQL role/database setup. None of the 3 migrations or `seed.ts` have been applied to a live PostgreSQL instance yet.

## 4. Phase 6 Security Hardening Applied

- **Prisma `P2034` Handling:** Added `P2034` handling in `server/src/middleware/error.middleware.ts` to map `Serializable` transaction write conflicts to `409 Conflict` (`CONCURRENCY_CONFLICT`) rather than `500 INTERNAL_ERROR`.
- **Event Check-In Policy:** `verifyAndCheckInTicket()` permits check-in when `event.status === PUBLISHED` (before or during the event until an admin marks it `COMPLETED` or `CANCELLED`).
- **QR Security:** Raw 256-bit QR tokens are hashed with SHA-256 (`qrTokenHash`); `qrCode` DataURLs are stored in `tickets.qr_code` for cross-session retrieval behind owner-or-`ADMIN` authorization.

## 5. Verification & Test Results

- **Mocked Backend Unit/API Tests (`vitest run`):** **38/38 passed** across 5 files (`health`, `auth`, `event`, `transaction`, `ticket`).
- **Mocked Frontend Component Tests (`vitest run`):** **17/17 passed** across 5 files (`App`, `Auth`, `Events`, `Bookings`, `Tickets`).
- **Live PostgreSQL Integration & E2E Tests:** **Not executed** due to PostgreSQL `P1000` authentication blocker.

## 6. Local Startup & Database Resolution Instructions

1. Connect to PostgreSQL 16 via pgAdmin or `psql -U postgres` and ensure the `stagepass` role and `stagepass_db` database exist with credentials matching `server/.env`:
   ```sql
   CREATE USER stagepass WITH PASSWORD 'your_configured_password';
   CREATE DATABASE stagepass_db OWNER stagepass;
   ```
2. Apply migrations and seed demo data:
   ```powershell
   npm run db:deploy
   npm run db:seed
   ```
3. Start backend (`http://localhost:5000`) and frontend (`http://localhost:5173`):
   ```powershell
   npm run dev:server
   npm run dev:client
   ```

## 7. Production Deployment Checklist

- [ ] Provision managed PostgreSQL 16 with automated daily backups and TLS (`sslmode=require`).
- [ ] Set strong unique `JWT_SECRET` (≥ 64 random chars), `NODE_ENV=production`, and HTTPS `CLIENT_URL`.
- [ ] Configure real bank/payment instruction environment variables (`PAYMENT_BANK_NAME`, `PAYMENT_ACCOUNT_HOLDER`, `PAYMENT_ACCOUNT_NUMBER`, `PAYMENT_INSTRUCTIONS`).
- [ ] Store uploaded payment proofs in encrypted private object storage (S3/GCS) instead of local disk if running multiple backend replicas.
- [ ] Add rate limiting (e.g., `express-rate-limit`) on `/api/auth/login`, `/api/auth/register`, and `/api/admin/tickets/verify`.
- [ ] Consider encrypting `tickets.qr_code` at rest if database-dump confidentiality for QR images is required.
