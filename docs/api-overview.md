# StagePass REST API Overview

Base URL: `/api`

## Phase 1 — Implemented

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Returns API uptime, environment, and PostgreSQL connectivity status |

## Planned Endpoints (Phases 2–7)

### Authentication (Phase 2)
- `POST /api/auth/register` — Register a new `USER` account
- `POST /api/auth/login` — Authenticate and set HTTP-only JWT cookie
- `POST /api/auth/logout` — Clear authentication cookie
- `GET /api/auth/me` — Get current authenticated user profile

### Events (Phase 3)
- `GET /api/events` — List/search/filter published events with pagination
- `GET /api/events/:id` — Get single event details
- `POST /api/events` — Create event (`ADMIN`)
- `PUT /api/events/:id` — Update event (`ADMIN`)
- `DELETE /api/events/:id` — Cancel or delete event (`ADMIN`)

### Bookings & Payments (Phases 4–5)
- `POST /api/bookings` — Reserve tickets and create `PENDING_PAYMENT` transaction
- `GET /api/bookings/my` — List authenticated user's transactions
- `GET /api/bookings/:id` — View booking details (owner or `ADMIN`)
- `PATCH /api/bookings/:id/cancel` — Cancel eligible booking and restore inventory
- `POST /api/payments/:transactionId/proof` — Upload payment receipt (`WAITING_VERIFICATION`)
- `GET /api/payments/:transactionId/proof` — Securely download/view proof (owner or `ADMIN`)

### Admin Management (Phases 5–7)
- `GET /api/admin/transactions` — List all transactions with filters (`ADMIN`)
- `GET /api/admin/transactions/:id` — View transaction details (`ADMIN`)
- `PATCH /api/admin/transactions/:id/verify` — Verify payment & generate QR tickets (`ADMIN`)
- `PATCH /api/admin/transactions/:id/reject` — Reject payment & restore inventory (`ADMIN`)
- `GET /api/admin/users` — Search and paginate safe user profiles (`ADMIN`)
- `GET /api/admin/users/:id` — View safe profile and protected-history counts (`ADMIN`)
- `PATCH /api/admin/users/:id` — Update name/email only; role/password fields are rejected (`ADMIN`)
- `DELETE /api/admin/users/:id` — Delete only users without transaction/audit/check-in history; blocks self and last-admin deletion (`ADMIN`)

### Tickets (Phase 6)
- `GET /api/tickets/my` — List verified e-tickets owned by the user
- `GET /api/tickets/:id` — View e-ticket details and QR code
- `GET /api/tickets/:id/download` — Download printable/renderable e-ticket payload
