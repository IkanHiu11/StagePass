# StagePass — Gemini Project Handover

**Prepared:** 2026-12-09
**Repository:** `C:\Users\Al\Downloads\EventTicketing`
**Status:** Partial academic verification; do not package or deploy yet.

This handover records the repository and local verification state inspected on the date above. It supersedes older statements in some documentation that say the isolated database was not created. No application code, database, migrations, or deployment settings were changed to prepare this handover. The only intended file change is this document.

## 1. Project overview

StagePass is an academic event-ticketing system. Users register, browse published events, reserve tickets, submit payment evidence, and receive QR e-tickets after an administrator verifies payment. Administrators manage users and events, review payments, and check in tickets.

### Original academic requirements and submitted design

The submitted design documents are external to this repository:

- `C:\Users\Al\Downloads\EVENT TICKETING SYSTEM PROJECT.docx`
- `C:\Users\Al\Downloads\EVENT TICKETING SYSTEM PROJECT (1).docx`

The `(1)` document was previously inspected. It contains the submitted analysis/design material, including use-case, activity, class, sequence, architecture/component/deployment, and UI diagrams/images. Its use-case actors and baseline use cases are:

- **User:** Register, Browse Event, Book Ticket, Cancel Booking, Payment.
- **Admin:** Manage Users (Edit User, Delete User), Manage Event (Add, Edit, Delete), Verify Payment.

The use-case diagram and other submitted diagrams are academic source material; they have not been redrawn or replaced. The code has additional ticketing, audit, QR, and operational features beyond the original three-model conceptual design. Consult `docs/academic-implementation-audit.md` for a fuller comparison.

### Stack and architecture

- **Client:** React 19, TypeScript, Vite, Tailwind CSS, React Router, Axios.
- **API:** Node.js, Express 4, TypeScript, Zod validation, layered routes/controllers/services/middleware.
- **Persistence:** PostgreSQL 16 and Prisma 6.
- **Authentication:** bcrypt password hashes and JWT in HTTP-only cookies; server-side role checks.
- **Other:** Multer upload handling, local or optional Supabase Storage configuration, QR generation, Vite `/api` proxy.

This is one Git repository with separate `client/` and `server/` packages, not a single Next.js app. The browser SPA talks to Express at `/api`; Express uses Prisma to access PostgreSQL. The documented design is in `docs/architecture.md`.

## 2. Implementation status

### Feature status

| Feature | Implementation state | Verification state |
|---|---|---|
| Registration, login, logout, current session | Implemented | Automated tests; Phase 13 live API; Phase 13 browser login/session/logout. Phase 14 registration UI not run. |
| Public event search/list/detail | Implemented | Automated tests and live API. Phase 14 real-browser list/detail captured. |
| Admin event create/edit/status/delete | Implemented with capacity/history safeguards | Automated tests and Phase 13 temporary-record API checks; Phase 14 browser CRUD not run. |
| Booking and cancellation | Implemented with server-side price calculation, inventory transaction, cancellation/refund-to-inventory behavior, and idempotency | Automated tests; no Phase 14 browser transaction was created. |
| Payment instructions and proof upload | Implemented; upload validation/storage and owner/admin access controls | Partial service/test evidence; no Phase 14 browser upload. |
| Admin payment review | Implemented; approve/reject, rejection reason, verification logging; approval issues tickets | Automated/service tests; Phase 14 end-to-end HTTP/browser review not run. |
| Transaction history/detail | Implemented with user ownership and admin views | Automated tests; seeded data exists; Phase 14 browser not run. |
| E-ticket and QR retrieval/download | Implemented; tickets generated after verified payment | Automated tests and seeded valid tickets; no Phase 14 browser capture. |
| QR/manual check-in | Implemented with admin authorization, rate limiting, single-use/concurrency checks | Automated tests; no Phase 14 browser check-in/replay test. |
| Admin user management | Implemented in current working tree: list/search/detail, allowlisted name/email edits, guarded deletion | New admin user API/UI tests pass; Phase 13 live API checks and limited browser view. Phase 14 CRUD browser not run. |
| Admin dashboard/health | Implemented | App health and API proxy verified in Phase 14. |

User deletion is deliberately guarded: no self-delete, no deleting the last admin, and no delete when transaction/payment verification/check-in history makes it unsafe. Never work around those guards to make test cleanup easier.

### Backend API

All paths below are relative to `/api`. API success/error response shapes and pagination are described in `docs/api-overview.md`.

| Method | Path | Access / purpose |
|---|---|---|
| `GET` | `/health` | Public health/database connectivity. |
| `POST` | `/auth/register` | Public registration; role is forced to `USER`. |
| `POST` | `/auth/login` | Public login; sets session cookie. |
| `POST` | `/auth/logout` | Clears session. |
| `GET` | `/auth/me` | Authenticated current user. |
| `GET` | `/events` | Public/optional-auth published event list, filters, pagination. |
| `GET` | `/events/:id` | Public/optional-auth event detail. |
| `POST` | `/events` | `ADMIN`: create event. |
| `PUT` | `/events/:id` | `ADMIN`: edit event. |
| `PATCH` | `/events/:id/status` | `ADMIN`: change event status. |
| `DELETE` | `/events/:id` | `ADMIN`: delete only when history/integrity rules allow. |
| `GET` | `/transactions/payment-instructions` | Authenticated demo payment instructions. |
| `GET` | `/transactions/payment-proofs/:proofId` | Authenticated proof retrieval, checked by owner/admin service policy. |
| `POST` | `/transactions/:id/payment-proof` | Authenticated owner submits proof (multipart upload). |
| `POST` | `/transactions` | Authenticated booking. |
| `GET` | `/transactions` | Authenticated user transaction list. |
| `GET` | `/transactions/:id` | Authenticated transaction detail, ownership enforced. |
| `PATCH` | `/transactions/:id/cancel` | Owner cancellation when status permits. |
| `GET` | `/tickets` | Authenticated ticket list. |
| `GET` | `/tickets/:id` | Authenticated ticket detail. |
| `GET` | `/tickets/:id/qr` | Authenticated QR retrieval. |
| `GET` | `/tickets/:id/download` | Authenticated ticket download. |
| `GET` | `/admin/status` | `ADMIN` authorization check. |
| `GET` | `/admin/users` | `ADMIN`: list/search/paginate users. |
| `GET` | `/admin/users/:id` | `ADMIN`: safe user detail. |
| `PATCH` | `/admin/users/:id` | `ADMIN`: edit only allowed profile fields (name/email). |
| `DELETE` | `/admin/users/:id` | `ADMIN`: guarded user deletion. |
| `GET` | `/admin/payments` | `ADMIN`: payment queue/filter. |
| `GET` | `/admin/payments/:transactionId` | `ADMIN`: payment review detail. |
| `PATCH` | `/admin/payments/:transactionId/verify` | `ADMIN`: approve payment. |
| `PATCH` | `/admin/payments/:transactionId/reject` | `ADMIN`: reject with required reason. |
| `GET` | `/admin/transactions` | `ADMIN`: transaction list. |
| `GET` | `/admin/transactions/:id` | `ADMIN`: transaction detail. |
| `POST` | `/admin/tickets/verify` | `ADMIN`: validate/check in ticket QR token. |
| `GET` | `/admin/tickets` | `ADMIN`: ticket list. |
| `GET` | `/admin/tickets/:id` | `ADMIN`: ticket detail. |

Route sources: `server/src/routes/{index,health,auth,event,transaction,ticket,admin}.routes.ts`. Validate current route files before extending the API.

### Frontend pages and components

Routes are defined in `client/src/App.tsx`; `ProtectedRoute` enforces client-side role navigation in addition to backend authorization.

- **Public/auth:** `/` Home, `/events`, `/events/:id`, `/login`, `/register`, `/unauthorized`, not-found.
- **Authenticated user:** `/dashboard`, `/bookings/:id/confirmation`, `/transactions`, `/transactions/:id`, `/tickets`, `/tickets/:id`.
- **Admin-only:** `/admin`, `/admin/users`, `/admin/events`, `/admin/transactions`, `/admin/transactions/:id`, `/admin/payments`, `/admin/check-in`.
- **Shared UI:** `client/src/components/` includes Navbar/Footer, protected routes, loading/empty states, confirmation modal, status badges, event cards/form/search, ticket selector/booking summary, and QR ticket card.
- **API clients and auth:** `client/src/services/`, `client/src/contexts/AuthContext.tsx`.

### Permissions and security

- Public registration always creates a `USER`; clients cannot self-assign `ADMIN`.
- Admin UI routes and admin APIs are role-protected. Backend authorization is authoritative.
- User-owned transaction/ticket operations check ownership. Admin access is explicitly supported where implemented.
- Passwords are bcrypt hashes; safe user list/detail responses do not expose hashes.
- Session token is in an HTTP-only cookie. App config includes CORS, Helmet, CSRF-origin validation, Zod request validation, rate limiting, and centralized errors.
- Prices/totals are computed from DB data; inventory changes are transactional.
- Payment proof is restricted and streamed through authorized API routes, not served as public static content.
- A passed UI guard is not a substitute for API authorization.

### Database models and relationships

Authoritative schema: `server/prisma/schema.prisma`. Enums: `Role`, `EventStatus`, `TransactionStatus`, `TicketStatus`.

- **User:** one-to-many `Transaction`; one-to-many payment review logs as administrator; one-to-many checked-in `Ticket`.
- **Event:** one-to-many `Transaction` and `Ticket`; includes price, total capacity, remaining inventory, lifecycle status, dates, location/category.
- **Transaction:** belongs to one `User` and one `Event`; includes quantity, unit/total price snapshots, lifecycle, attendee/payment data; has many `Ticket`, `PaymentProof`, and `PaymentVerificationLog`.
- **PaymentProof:** belongs to a `Transaction`; storage key, original filename, MIME type, size, timestamp; may be referenced by verification logs.
- **PaymentVerificationLog:** belongs to a `Transaction`; optionally references an administrator and proof; records old/new status, action, rejection reason, timestamp.
- **Ticket:** belongs to a `Transaction` and `Event`; unique ticket code and QR-token hash, QR image, status and optional check-in actor/time. Tickets are issued only on payment verification.

Foreign keys and delete policies protect history. See `docs/database-schema.md`; the current Prisma schema is more complete than that older summary.

## 3. Current database (read-only inspection)

The ignored local config `server/.env.academic-test` exists. Its secret values are not included here. A fresh read-only authenticated check was made by parsing that file in-process, validating the URL target before connecting, and querying only identity and counts:

- **Host/port:** `127.0.0.1:5432`
- **Database:** `stagepass_academic_test`
- **Environment:** local development; `STORAGE_DRIVER=local`
- **Migrations:** 3 applied (the three existing committed migrations)
- **Current counts:** 3 users, 6 events, 3 transactions, 2 tickets, 0 payment proofs, 0 payment verification logs.
- **Seed fixtures:** all 6 expected events and all 3 expected sample transactions are present.
- **Config safety:** `server/.env.academic-test` is ignored by Git; `server/.env` was not changed.

The local DB is not Supabase. Phase 14 verification used the local PostgreSQL target above; Supabase was not accessed. The existing `server/.env` may contain a separate/remote configuration and is explicitly off-limits. Do not inspect, print, source, alter, or connect to that remote configuration. Do not infer its current target from older docs.

The seeded rows are retained and are not disposable test records. Never mutate or delete them as part of E2E work. Any new temporary rows must be synthetic, individually tracked, and cleaned only if safe, after rechecking their references and after verifying the isolated target.

## 4. Testing and browser verification

### Automated and build checks

Most recent recorded Phase 14 results:

- Backend: **49 passed**.
- Frontend: **22 passed**.
- Total: **71 passed**.
- `npm run typecheck`: passed.
- `npm run lint`: passed.
- `npm run build`: passed.
- `git diff --check`: passed.

An initial test command launched concurrently with other checks ended with a Vitest worker `Channel closed`; a standalone `npm test` rerun passed all 71 tests. Some frontend tests print jsdom network-error diagnostics for intentionally unreachable API cases while still passing. Most backend tests mock Prisma, so those tests do not prove DB persistence.

### Actual Phase 14 browser evidence

Microsoft Edge headless via DevTools Protocol was used against the running local app. Backend health and frontend `/api/health` proxy returned HTTP 200 and indicated a connected database; `/api/events` returned six public events.

Authentic current screenshots in `docs/academic-screenshots/`:

1. `02-browse-event.png` — six seeded published event cards.
2. `02-browse-event-detail.png` — seeded StagePass Summit event detail.

These show seeded demo event data, not personal/user data. The event list and event detail are the only Phase 14 academic-use-case browser workflows completed and captured so far. Do not claim the rest passed based on unit tests or screenshots.

Phase 13 evidence is described in `docs/academic-screenshot-checklist.md`. Its old Admin Users screenshot is outside the submission folder and contains seeded demo-user names/emails; **do not submit it**.

### Pending browser workflows

Not yet performed in Phase 14:

- Register a synthetic user through the UI; verify USER role and authenticated session.
- Sign in as user; browse event list/detail is done, but not with a registered session.
- Book a ticket; inspect pending transaction/confirmation and server-calculated amount.
- Cancel only a newly created eligible temporary booking; verify cancelled status and inventory restoration.
- Submit an unmistakably fake payment proof for an isolated temporary booking; verify waiting status.
- Admin payment detail/review, including approval and rejection-with-reason. Approval should produce the expected tickets; rejection behavior/status and inventory should be checked.
- Admin Manage Users UI: list/search, edit a synthetic no-history user and verify persistence, delete only an eligible temporary no-history user. Never delete seeded users.
- Admin event UI: list, create a unique synthetic event, edit and verify persistence, then delete that same event only if it has no history.
- User transaction history, generated ticket list/detail/download and QR retrieval.
- Admin QR check-in using an actual temporary valid QR token; verify status/check-in metadata and replay rejection.
- Login session persistence across navigation/reload and logout in Phase 14.

Payment upload, approval/rejection, tickets and check-in are linked flows; plan a disposable, fully traceable synthetic booking and record generated IDs before attempting them. Do not repurpose seeded transactions or tickets. Preserve the DB fixtures, and avoid a workflow that creates history you cannot safely clean up.

### Screenshot checklist for each original use case

Use `docs/academic-screenshot-checklist.md` as the detailed checklist and preserve its filenames. Capture only genuine local browser results with privacy-safe synthetic data.

| Use case | Suggested evidence filename | Current status |
|---|---|---|
| Register | `01-register-success.png` | Pending |
| Browse Event | `02-browse-event.png`, `02-browse-event-detail.png` | **Captured** |
| Book Ticket | `03-book-ticket.png` | Pending |
| Cancel Booking | `04-cancel-booking.png` | Pending |
| Payment / proof submission | `05-payment-submitted.png` | Pending |
| Admin Manage Users/search | `06-admin-manage-users.png` | Pending Phase 14 |
| Admin Edit User | `07-admin-edit-user.png` | Pending |
| Admin Delete eligible temporary User | `08-admin-delete-eligible-user.png` | Pending |
| Admin Manage Events | `09-admin-manage-events.png` | Pending |
| Admin Add Event | `10-admin-add-event.png` | Pending |
| Admin Edit Event | `11-admin-edit-event.png` | Pending |
| Admin Delete eligible temporary Event | `12-admin-delete-eligible-event.png` | Pending |
| Admin Verify/Reject Payment | `13-admin-verify-payment.png` | Pending |

Additional feature evidence requested by the checklist: `14-transaction-history.png`, `15-ticket-generation.png`, `16-ticket-qr.png`, `17-admin-qr-check-in.png`, and `18-auth-session-and-logout.png`; all are pending Phase 14.

Do not show passwords, cookies, secrets, real payment details, or personal information. A screenshot alone does not establish persistence; reload the relevant page or verify corresponding API/DB state where safe.

## 5. Remaining tasks and release readiness

1. Continue Phase 14 E2E only on `stagepass_academic_test`; identity-check before each database write, and preserve the existing seed rows.
2. Complete and evidence every pending original use case and the additional ticket/QR/session features above. Update the checklist/audit with actual outcomes only.
3. Run/review payment approval and rejection with temporary synthetic records; verify approval generates the correct ticket quantity and rejection has a reason.
4. Check stale user-facing copy noted in `docs/academic-implementation-audit.md` (some Home/confirmation copy references early project phases or says payment upload is future work). Correct only if separately authorized.
5. Review and remediate dependency advisories before release; use a compatibility-tested upgrade, not a blind force-fix.
6. Review academic audit and installation docs for stale contradictory Phase 14 instructions. `docs/installation-guide.md` still contains an earlier section claiming the isolated DB was not created and contains Supabase-oriented setup instructions. It is not a safe runbook for this handover; follow the restrictions in this document instead.
7. Review the final screenshots for privacy, update the evidence ledger, rerun tests/typecheck/lint/build/diff check, then decide packaging readiness.
8. No archive currently exists. Do not create one until the E2E evidence and security review are complete and the owner explicitly requests packaging.

### Dependency security findings

The latest recorded `npm audit --omit=dev` for `server/` reported **5 high-severity findings** in the production dependency tree:

- `zod` (direct server dependency; advisory GHSA-mrhx-c7xc-m3w5, affected versions below 4.6.6).
- `deepmerge-ts` (transitive Prisma config dependency; GHSA-ggr8-5vv4-36mx).
- `effect` (transitive Prisma config dependency; GHSA-7589-6fvf-x4pw).
- `@prisma/config` / `prisma` dependency path affected through the above.

The audit's suggested Prisma upgrade was a major-version jump; assess Prisma 7 migration/config compatibility before choosing a fix. Zod 4 is also a major-version change from the server's current Zod 3 API. Rerun `npm audit` against the current lockfiles before release; do not upgrade without running the full suite and validating DB/runtime behavior. The current audit is a prior recorded result, not a claim that advisories were rechecked during this handover.

## 6. Project files and local commands

### Important paths

- `client/src/pages/`, `client/src/components/`, `client/src/services/`, `client/src/contexts/` — frontend.
- `server/src/routes/`, `controllers/`, `services/`, `middleware/`, `validators/`, `config/` — backend.
- `server/prisma/schema.prisma`, `server/prisma/migrations/`, `server/prisma/seed.ts` — data layer.
- `server/tests/`, `client/tests/` — automated tests.
- `docs/installation-guide.md` — Windows instructions (contains stale Phase 14 text; do not follow its Supabase examples for this task).
- `docs/architecture.md`, `docs/database-schema.md`, `docs/api-overview.md` — architecture/data/API docs.
- `docs/academic-implementation-audit.md`, `docs/academic-screenshot-checklist.md`, `docs/academic-screenshots/` — academic coverage/evidence.
- `server/.env.academic-test` — ignored isolated config; treat as secret. Never display it.
- `server/.env` — protected existing config; do not access or modify.
- Root `package.json` contains workspace-style convenience scripts; there is no monorepo build system.

### Install and run

Node.js 20+ and npm are required. Existing `node_modules` were present during verification; installation was not rerun for this handover.

Typical repository commands:

```powershell
npm run install:all
npm test
npm run typecheck
npm run lint
npm run build
```

**Safety caveat:** do not blindly run `npm run dev:server`, `npm run db:deploy`, or `npm run db:seed` in a shell that might load `server/.env`. The server's `dotenv` loader reads environment files, and older installation docs discuss Supabase. Start the server only with a process-scoped environment sourced from the approved `server/.env.academic-test`, after verifying the resolved target is exactly `127.0.0.1:5432/stagepass_academic_test`. Do not print the URL or its credentials. The previously verified local endpoints were:

- Frontend: `http://localhost:5173`
- Backend: `http://localhost:5000`
- Health: `http://localhost:5000/api/health`

For this handover request, no server restart, migration, seed, or DB write was performed.

## 7. Git status

Inspection on 2026-12-09:

- **Branch:** `main`.
- **HEAD:** `1bdaf4158ab008acc34831235ae31108e2549774` — `chore: prepare StagePass production deployment` (2026-12-09).
- `git status -sb` showed `## main...origin/main`, i.e. no ahead/behind indication at inspection; the recorded HEAD is aligned with `origin/main`.
- Existing working-tree edits are uncommitted. They have not been pushed. No commit or push was made for the handover.
- Remote is configured as `origin` (repository URL intentionally omitted here).
- `server/.env.academic-test` is ignored; its presence was checked without exposing contents.

Modified tracked files:

- `.gitignore`
- `README.md`
- `client/src/App.tsx`
- `client/src/components/layout/Navbar.tsx`
- `client/src/pages/AdminDashboardPage.tsx`
- `docs/api-overview.md`
- `server/src/routes/admin.routes.ts`

Untracked files:

- `client/src/pages/AdminUsersPage.tsx`
- `client/src/services/user.service.ts`
- `client/tests/AdminUsers.test.tsx`
- `server/src/controllers/user-management.controller.ts`
- `server/src/services/user-management.service.ts`
- `server/src/validators/user-management.validator.ts`
- `server/tests/admin-users.test.ts`
- `docs/academic-implementation-audit.md`
- `docs/academic-screenshot-checklist.md`
- `docs/academic-screenshots/` (two PNGs listed above)
- `docs/installation-guide.md`

Do not discard, stage, commit, or push these changes without explicit authorization. They are pre-existing user work, not changes made for this handover.

## 8. Safety rules for the next assistant

1. **Never access or modify Supabase** during this work; do not read or use `server/.env`.
2. **Never modify `server/.env`.** The isolated ignored config is `server/.env.academic-test`.
3. For any approved test DB work, use only `127.0.0.1:5432`, database `stagepass_academic_test`; verify authenticated host, port, current user, and current database before every write.
4. Preserve all existing seeded rows. Use uniquely tagged synthetic records for tests.
5. Never reset, drop, recreate, truncate, or broadly clean databases/tables. Never bypass FK/history safeguards.
6. Never expose passwords, JWT secrets, API keys, service-role keys, complete connection strings, session cookies, or sensitive screenshots.
7. Do not deploy, commit, push, package, or modify deployment configuration without explicit permission.
8. Do not claim an E2E workflow passed unless it was actually exercised; distinguish automated, API, browser, and persistence verification.
9. Before changing code, inspect the current diff and preserve the uncommitted work listed above.
