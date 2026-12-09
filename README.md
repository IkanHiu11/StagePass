# StagePass — Event Ticketing System

StagePass is a full-stack, production-minded Event Ticketing System built with React, TypeScript, Tailwind CSS, Node.js, Express, Prisma ORM, and PostgreSQL.

## Technology Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v3, React Router, Axios, Lucide Icons, Vitest + React Testing Library
- **Backend:** Node.js, Express 4, TypeScript, Prisma ORM 6, Zod, bcrypt, JSON Web Tokens (HTTP-only cookies), Multer, QRCode, Vitest + Supertest
- **Database:** PostgreSQL 16 (via Docker Compose or local PostgreSQL)

## Project Structure

```text
EventTicketing/
├── client/                  # React + Vite + Tailwind frontend
│   ├── public/
│   ├── src/
│   │   ├── components/      # Reusable UI & layout components
│   │   ├── contexts/        # Auth & shared state contexts (Phase 2+)
│   │   ├── hooks/           # Custom React hooks
│   │   ├── layouts/         # Public, User, and Admin layouts
│   │   ├── pages/           # Route pages
│   │   ├── services/        # Axios client and API service wrappers
│   │   ├── types/           # TypeScript domain & API types
│   │   └── utils/           # Formatting and UI helpers
│   └── tests/               # Frontend unit & component tests
├── server/                  # Express + Prisma REST API
│   ├── prisma/
│   │   ├── migrations/      # Versioned PostgreSQL SQL migrations
│   │   ├── schema.prisma    # Prisma data model
│   │   └── seed.ts          # Idempotent demo & admin seed script
│   ├── src/
│   │   ├── config/          # Environment & Prisma client setup
│   │   ├── controllers/     # HTTP request/response handlers
│   │   ├── middleware/      # Validation & centralized error handling
│   │   ├── routes/          # Express route modules
│   │   ├── services/        # Business logic & database operations
│   │   ├── utils/           # AppError and response helpers
│   │   └── validators/      # Zod request schemas
│   ├── tests/               # Supertest + Vitest API tests
│   └── uploads/             # Payment proof storage (gitignored)
├── docs/                    # Architecture, DB schema, and API docs
├── docker-compose.yml       # Local PostgreSQL 16 service
└── package.json             # Root orchestration scripts
```

## Prerequisites

- **Node.js** 20+ (tested on v24.15.0) and **npm**
- **Docker Desktop** (for `docker compose up -d postgres`) or a local **PostgreSQL 16** server

## Getting Started

### 1. Configure Environment Variables

Copy the example environment files if you want custom credentials:

```bash
cp .env.example .env
cp server/.env.example server/.env
cp client/.env.example client/.env
```

> Never commit `.env` files or real production secrets.

### 2. Install Dependencies

```bash
npm run install:all
```

### 3. Start PostgreSQL & Apply Migrations + Seed

With Docker Compose:

```bash
npm run db:up
npm run db:deploy
npm run db:seed
```

*(If using a local PostgreSQL installation instead of Docker, ensure a database matching `server/.env`'s `DATABASE_URL` is running, then run `npm run db:deploy` and `npm run db:seed`.)*

### 4. Start Backend & Frontend

In separate terminals:

```bash
# Terminal 1 — Backend API (http://localhost:5000)
npm run dev:server

# Terminal 2 — Frontend SPA (http://localhost:5173)
npm run dev:client
```

Verify the API health endpoint at `http://localhost:5000/api/health` or open `http://localhost:5173`.

## Verification Commands

```bash
npm run typecheck
npm run lint
npm run test
npm run build
```

## Implementation Phases

- **Phase 1 (Complete):** Monorepo architecture, TypeScript/Tailwind/Express setup, Prisma PostgreSQL schema, initial migration, idempotent seed script, health endpoint, and documentation.
- **Phase 2:** Authentication, registration, bcrypt password hashing, HTTP-only JWT cookies, and RBAC routes.
- **Phase 3:** Event discovery, search/filtering, event details, and admin event CRUD.
- **Phase 4:** Ticket selection, atomic booking creation, inventory control, and cancellation.
- **Phase 5:** Payment proof upload, admin verification, rejection, and inventory restoration.
- **Phase 6:** Transaction history, ticket generation, QR codes, and e-ticket downloads.
- **Phase 7:** Admin analytics dashboard, security hardening, full test suite, and final QA.
