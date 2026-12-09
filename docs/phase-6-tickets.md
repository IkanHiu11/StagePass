# StagePass Phase 6: E-Ticket & QR Code System

## Overview

Phase 6 implements automatic e-ticket issuance upon payment verification, cryptographically secure QR tokens, customer e-ticket viewing/downloading, and an administrator gate check-in workflow.

## 1. Database Changes

Additive migration: `server/prisma/migrations/20261210120000_ticket_qr_checkin/migration.sql`

- Added enum `TicketStatus`: `VALID`, `USED`, `CANCELLED`.
- Extended `tickets` table with:
  - `event_id` (UUID FK → `events.id`, `ON DELETE RESTRICT`)
  - `qr_token_hash` (`VARCHAR(64)`, `UNIQUE`)
  - `status` (`TicketStatus`, default `VALID`)
  - `issued_at` (`TIMESTAMP(3)`, default `CURRENT_TIMESTAMP`)
  - `checked_in_at` (`TIMESTAMP(3)`, nullable)
  - `checked_in_by_id` (UUID FK → `users.id`, `ON DELETE RESTRICT`, nullable)
  - Indexes on `event_id`, `status`, and `checked_in_by_id`.

## 2. Ticket Lifecycle & Issuance Rules

1. **Booking (`PENDING_PAYMENT`):** No tickets exist.
2. **Payment Proof Uploaded (`WAITING_VERIFICATION`):** No tickets exist.
3. **Payment Rejected (`REJECTED`):** No tickets are issued.
4. **Payment Verified (`VERIFIED`):** Inside the Serializable Prisma `$transaction` of `verifyPayment()`, `issueTicketsForVerifiedTransaction()` atomically creates exactly `transaction.quantity` `Ticket` records.
   - If ticket creation fails, the entire transaction rolls back so a `VERIFIED` transaction never exists without its tickets.
   - Retrying verification on an already-`VERIFIED` transaction recognizes existing tickets and never creates duplicates.
5. **Check-In (`VALID` → `USED`):** Gate verification atomically marks the ticket `USED` with `checkedInAt` and `checkedInById`.

## 3. QR Token Generation & Security Design

- **Opaque Token:** Each ticket receives a 256-bit cryptographically random token (`crypto.randomBytes(32).toString('base64url')`). No PII, passwords, payment details, or sequential database IDs are encoded in the QR payload.
- **Hash-at-Rest:** Only the SHA-256 hex digest (`qrTokenHash`) is stored in PostgreSQL; raw tokens are never persisted or logged.
- **Verification:** `POST /api/admin/tickets/verify` hashes the presented token with SHA-256 and looks up `Ticket.qrTokenHash`.
- **Anti-Reuse & Concurrency:** Check-in runs inside a Serializable `$transaction` using a conditional `ticket.updateMany({ where: { id, status: 'VALID' }, data: { status: 'USED', ... } })`, guaranteeing at-most-once admission even under simultaneous gate scans.
- **Access Control:** QR images are omitted for `USED`, `CANCELLED`, or unverified tickets, and `/api/tickets/:id*` endpoints enforce owner-or-`ADMIN` authorization.

## 4. API Endpoints

### User Endpoints (`/api/tickets`, `authenticate`)
- `GET /api/tickets` — List authenticated user's tickets with `status`, `eventId`, `search`, and pagination.
- `GET /api/tickets/:id` — Retrieve ticket details (owner or `ADMIN`; omits `qrCode` if not `VALID`/`VERIFIED`).
- `GET /api/tickets/:id/qr` — Retrieve active QR DataURL (owner or `ADMIN`; `409` if not active).
- `GET /api/tickets/:id/download` — Download printable HTML e-ticket attachment.

### Admin Endpoints (`/api/admin/tickets`, `authenticate` + `ADMIN`)
- `POST /api/admin/tickets/verify` — Validate QR token and atomically check in ticket.
- `GET /api/admin/tickets` — List all tickets with filters and pagination.
- `GET /api/admin/tickets/:id` — Inspect ticket and check-in audit metadata.

## 5. Verification & Outstanding Limitations

- **Schema & Builds:** `prisma validate`, `prisma generate`, backend/frontend `typecheck`, `lint`, `vitest` suites, and production builds all pass.
- **PostgreSQL Limitation:** Live PostgreSQL migrations (`20261209000000_init`, `20261210000000_payment_verification`, `20261210120000_ticket_qr_checkin`) and seeding remain unapplied due to the local `P1000` authentication error for role `stagepass`. All backend and frontend tests in Phase 6 run against mocked Prisma/API layers.

## 6. Manual Smoke-Test Instructions

1. Configure valid PostgreSQL credentials in `server/.env`, then run `npm run db:deploy` and `npm run db:seed`.
2. Start backend (`npm run dev:server`) and frontend (`npm run dev:client`).
3. Sign in as a user (`alex@stagepass.io` / `User@StagePass2026!`), open `/tickets`, and inspect/print/download a verified e-ticket.
4. Sign in as admin (`admin@stagepass.io` / `Admin@StagePass2026!`), open `/admin/check-in`, scan or paste a QR token to verify admission, and confirm a second scan rejects as already checked in.
