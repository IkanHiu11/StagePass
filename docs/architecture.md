# StagePass System Architecture

## Overview

StagePass uses a clean, decoupled client-server monorepo architecture:

1. **Client (`client/`)**: React + TypeScript + Vite single-page application styled with Tailwind CSS. Communicates with the backend over `/api` using Axios configured with `withCredentials: true` for HTTP-only cookie authentication.
2. **Server (`server/`)**: Node.js + Express + TypeScript REST API organized into layered responsibilities:
   - `routes/`: Endpoint definitions and middleware wiring.
   - `validators/`: Zod schemas validating `body`, `query`, and `params`.
   - `controllers/`: Thin HTTP adapters parsing requests and returning standard JSON responses.
   - `services/`: Business logic, atomic Prisma transactions, and domain rules.
   - `middleware/`: Auth, RBAC, upload handling, request validation, and centralized error handling.
3. **Database (`server/prisma/`)**: PostgreSQL 16 accessed via Prisma ORM 6 with UUID primary keys, `Decimal(12, 2)` monetary columns, and indexed query paths.

## Standard API Response Format

### Success

```json
{
  "success": true,
  "message": "StagePass API is healthy",
  "data": {}
}
```

Paginated endpoints include an optional `meta` block (`page`, `limit`, `total`, `totalPages`).

### Error

```json
{
  "success": false,
  "message": "Human-readable error description",
  "code": "ERROR_CODE"
}
```

## Security & Integrity Principles

- **Password Security:** Passwords are hashed using `bcrypt` before persistence; plain-text passwords are never stored.
- **Session Handling:** JWT tokens are issued in `HttpOnly`, `SameSite=Lax` cookies.
- **Role Enforcement:** Public registration always creates `USER` accounts; `ADMIN` access is strictly verified on the backend.
- **Inventory & Price Integrity:** Ticket prices and totals are computed server-side from the database `Event.price`, and ticket reservations/restorations execute inside atomic database transactions.
- **Payment Proof Protection:** Payment proofs are stored outside public static directories and streamed only to the transaction owner or an authorized `ADMIN`.
