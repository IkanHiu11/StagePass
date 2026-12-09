# StagePass Installation Guide (Windows)

This guide is for a local development installation of the React/Vite client, Express API, and PostgreSQL database. The API uses Prisma. The frontend is available at `http://localhost:5173`; the backend is at `http://localhost:5000`.

> **Protect data:** Never run seed commands, migrations, or test transactions against a production/shared database. The checked-in seed script creates and upserts demo accounts/events and transaction records. Use a fresh disposable Supabase project/database for a fresh install. For a database that is already seeded, do not reseed it.

## 1. Prerequisites

- Windows 10/11 and PowerShell.
- Node.js 20 or later (Node 24 LTS is suitable) and npm.
- Git, or an extracted project folder.
- A PostgreSQL 16 database. For local-only development, Docker Desktop is included as an option. For Supabase, create/use a development project and obtain its PostgreSQL connection string from the Supabase dashboard.
- A Supabase database password and any service credentials kept in a password manager or environment secret store. Never paste them into source files, screenshots, support logs, or Git.

Check the installed versions:

```powershell
node --version
npm --version
```

## 2. Install dependencies

Open PowerShell in the repository root (the folder containing the root `package.json`):

```powershell
npm run install:all
```

This installs the server and client dependencies. The repository does not currently contain the `.env.example` files mentioned by the older README instructions; create the local configuration below instead.

In the Phase 13 workstation check, installation completed, but npm reported dependency security advisories (including high/critical advisories in the full dependency trees). The client production dependency audit reported no vulnerabilities; the server production dependency audit reported five high-severity findings. Review `npm audit` before deployment. Do not use `npm audit fix --force` blindly; npm indicated breaking major-version upgrades for some findings.

## 3. Configure the backend

Create `server\.env` locally. At minimum configure:

```dotenv
NODE_ENV=development
PORT=5000
DATABASE_URL=<Supabase PostgreSQL connection URI>
CLIENT_URL=http://localhost:5173
JWT_SECRET=<unique random value of at least 32 characters>
JWT_EXPIRES_IN=7d
COOKIE_NAME=stagepass_token
STORAGE_DRIVER=local
UPLOAD_DIR=uploads
```

The URI format is:

```text
postgresql://<database-user>:<URL-encoded-password>@<Supabase-database-host>:5432/postgres?sslmode=require
```

Use the Supabase dashboard’s current connection details rather than copying a credential from a document or shell history. URL-encode reserved characters in the password. Prefer the direct/session connection mode for Prisma schema/migration commands. If networking requires a Supabase pooler, follow Supabase’s current Prisma guidance and ensure the chosen pooler mode supports Prisma migration operations. Do not add connection parameters speculatively.

Generate a local signing secret in PowerShell without printing any database credential:

```powershell
[Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(48))
```

Copy the result into `JWT_SECRET`. Keep `server\.env` untracked and private. `server/src/config/env.ts` also supports payment-demo settings and optional Supabase Storage settings. Payment defaults are demonstration values, not real banking information. This project’s default is local receipt storage; setting `STORAGE_DRIVER=supabase` also requires `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and the configured bucket. Do not enable it unless the bucket and access policy have been deliberately prepared.

`DATABASE_URL` must point to the intended **development/test** database. A remote Supabase URL is not automatically a test database. Confirm project identity and environment in the Supabase dashboard before applying migrations or writing data.

## 4. Configure the frontend

The Vite development server proxies `/api` to `http://localhost:5000`, and the Axios client defaults to `/api`. Usually no client environment file is needed. If an explicit local override is necessary, create `client\.env.local`:

```dotenv
VITE_API_BASE_URL=/api
```

Do not put server secrets in a `VITE_` variable; Vite exposes those values to the browser bundle.

## 5. Generate Prisma Client and configure the database

From the repository root:

```powershell
npm --prefix server run prisma:validate
npm --prefix server run prisma:generate
```

For a **fresh, disposable** database, inspect the migration status and deploy the committed migrations:

```powershell
Push-Location .\server
npx prisma migrate status
Pop-Location
npm run db:deploy
```

`db:deploy` applies pending committed migrations; it does not reset the database. It still changes the target schema, so confirm the connection is the intended disposable development project first. Do not run `prisma migrate reset`.

`npm run db:migrate` invokes the interactive development migration workflow and should not be used for a normal fresh installation or against a shared/production database. No migration is required just to use the current schema when all committed migrations are already applied.

### Optional demo seed

Seed only a fresh, disposable development database after verifying its identity. The seed script upserts known demo accounts/events and creates sample transactions/tickets:

```powershell
$env:SEED_ADMIN_EMAIL = "local-admin@example.test"
$env:SEED_ADMIN_PASSWORD = "<private unique local password>"
npm run db:seed
Remove-Item Env:\SEED_ADMIN_EMAIL
Remove-Item Env:\SEED_ADMIN_PASSWORD
```

Do not run this against an already seeded or shared Supabase project. The source contains fallback demo credentials for development; do not rely on those defaults or publish them. For an existing installation, ask the project owner for the approved admin sign-in method; the app does not implement a password-reset flow.

## 6. Start the application

Use two PowerShell windows, both opened at the repository root.

Terminal 1 — backend:

```powershell
npm run dev:server
```

Terminal 2 — frontend:

```powershell
npm run dev:client
```

Open:

- App: `http://localhost:5173`
- API health: `http://localhost:5000/api/health`

The health response should report `database: "connected"`. This verifies API-to-database connectivity, not every application workflow. Use browser developer tools’ Network panel to confirm frontend requests reach `/api` and return successful responses.

## 7. Sign-in and local verification

- Register a clearly synthetic user at `/register`, or use the approved local admin account supplied by the project owner.
- Do not assume any source-code seed default is an authorized credential.
- Verify sign-in, authenticated page navigation, and logout in a local browser.
- Use uniquely tagged temporary records for functional tests. Record generated IDs before testing dependent workflows.
- Keep temporary payment evidence fake and non-sensitive.
- Clean up only records created by the test. First inspect all dependent transaction, ticket, proof, and verification-log references. Do not delete seeded records or bypass foreign-key/history safeguards to force cleanup.

## 8. Quality checks

```powershell
npm run typecheck
npm run lint
npm test
npm run build
```

Automated tests use mocks in many areas. A passing test suite is not a substitute for local browser/API verification against the intended development database.

## Troubleshooting

| Symptom | Checks |
|---|---|
| API exits with environment validation error | Confirm `server\.env` exists, `DATABASE_URL` is non-empty, `JWT_SECRET` has at least 32 characters, and `CLIENT_URL` is a valid local origin. Never paste the secret into diagnostics. |
| `GET /api/health` reports disconnected | Check Supabase project is active, database URI/user/password/SSL mode are current, network/IP access is allowed, and URI password characters are encoded. |
| Prisma cannot connect / migrate | Run `prisma validate` and `prisma migrate status`; verify the target project before migration. Do not reset. Confirm direct/session connection mode is appropriate for migrations. |
| Login or API requests fail in browser | Confirm backend is listening on port 5000, client on 5173, `CLIENT_URL` is exactly the client origin, and browser requests use `/api`. Clear stale site cookies and sign in again if needed. |
| Port is already in use | Identify the process using port 5000 or 5173 before stopping it. Do not kill an unknown service. |
| Receipt upload fails | Check `STORAGE_DRIVER`, writable local upload directory, allowed image/PDF formats, and configured upload-size limit. Do not upload real receipts during academic testing. |
| Demo login is unknown | Do not guess or use a published fallback password. Ask the project owner to provision/rotate a local-only account. |

To stop the app, press `Ctrl+C` in each terminal. Do not run database shutdown/reset commands against a remote Supabase project.

## Phase 14 isolated database status and safe continuation

The Phase 14 attempt found PostgreSQL 16 running locally and `pg_isready` accepted connections on `127.0.0.1:5432`. PostgreSQL rejected a connection that supplied no password. No password was available in this session, so database identity could not be queried, and the required `stagepass_academic_test` database was **not created**. No migration, seed, test write, reset, or drop was run. Obtain authorized credentials for the local PostgreSQL administrator before continuing; never substitute the Supabase URL.

### Provisioning the isolated database (not performed)

After obtaining the local PostgreSQL administrator credential, use pgAdmin connected specifically to server `127.0.0.1:5432` to create a dedicated login role (for example, `stagepass_academic_test_user`) and a new database named exactly `stagepass_academic_test`, owned by that role. Do not select, overwrite, or drop any existing database. If using PostgreSQL command-line utilities instead, run `createuser` with password prompting (`-W -P`) and then `createdb` with password prompting (`-W`) and owner set to the new test role; do not put passwords in command arguments. Verify connectivity and target identity with the commands below before Prisma or application writes.

After an authorized local administrator creates/grants a role and the isolated database, use a fresh PowerShell session and set a session-only connection string (do not replace the existing `server\.env`):

```powershell
$testRole = Read-Host "Local test database role"
$securePassword = Read-Host "Local test database password" -AsSecureString
$passwordPtr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePassword)
try {
  $testPassword = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($passwordPtr)
  $encodedPassword = [uri]::EscapeDataString($testPassword)
  $env:DATABASE_URL = "postgresql://${testRole}:${encodedPassword}@127.0.0.1:5432/stagepass_academic_test?schema=public"
} finally {
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($passwordPtr)
  Remove-Variable testPassword, encodedPassword, securePassword, passwordPtr
}
$env:NODE_ENV = "development"
```

Before any migration or seed, positively verify the target using the same credentials:

```powershell
Push-Location .\server
psql -h 127.0.0.1 -p 5432 -U $testRole -d stagepass_academic_test -W -Atc "SELECT current_database(), inet_server_addr(), inet_server_port()"
npx prisma migrate status
Pop-Location
```

Proceed only if the query returns database `stagepass_academic_test` and a loopback address (`127.0.0.1` or `::1`). Stop if the values differ, are empty, or the query fails. Then apply only committed migrations and seed that isolated database:

```powershell
Push-Location .\server
npx prisma migrate deploy
$env:SEED_ADMIN_EMAIL = "academic-admin@example.test"
$env:SEED_ADMIN_PASSWORD = "<private one-time local password>"
npm run prisma:seed
Remove-Item Env:\SEED_ADMIN_EMAIL
Remove-Item Env:\SEED_ADMIN_PASSWORD
Pop-Location
```

Do not run `prisma migrate reset`. Preserve the isolated database and its seed rows after verification unless a separate cleanup is explicitly approved. Delete only individually recorded temporary test rows after checking their foreign-key dependencies; do not remove seed rows or history. When finished, clear the session overrides with `Remove-Item Env:\DATABASE_URL, Env:\NODE_ENV`.
