# StagePass — Phase 10: Production Deployment Guide (Vercel + Render + Supabase)

## 1. Architecture Summary

- **Frontend (Vercel):** `client/` deployed as a static Vite SPA (`npm run build`). All API requests target `/api/*`, which [client/vercel.json](file:///C:/Users/Al/Downloads/EventTicketing/client/vercel.json) rewrites to the Render backend URL.
- **Backend (Render):** `server/` deployed as a Node.js web service ([render.yaml](file:///C:/Users/Al/Downloads/EventTicketing/render.yaml)) behind Render's TLS reverse proxy (`TRUST_PROXY=1`).
- **Database (Supabase PostgreSQL):** Connected via Session Pooler (`DATABASE_URL` with `sslmode=require&schema=public`).
- **Receipt Storage (Supabase Storage):** Private bucket (`payment-proofs`) accessed strictly by the backend using `SUPABASE_SERVICE_ROLE_KEY`.

## 2. Same-Origin Proxy & Cookie Authentication

Because [client/vercel.json](file:///C:/Users/Al/Downloads/EventTicketing/client/vercel.json) proxies `/api/(.*)` to Render:
- The browser sends all requests to `https://<your-vercel-domain>/api/...` (same-origin).
- `HttpOnly`, `SameSite=Lax`, `Secure` cookies (`stagepass_token`) work natively in modern browsers without loosening `SameSite=None`.
- Query parameters, HTTP methods (`GET`, `POST`, `PUT`, `PATCH`, `DELETE`), JSON/multipart bodies, and `Set-Cookie` headers pass through cleanly.
- **Important:** Before deploying, replace `https://stagepass-api.onrender.com` in [client/vercel.json](file:///C:/Users/Al/Downloads/EventTicketing/client/vercel.json) with your actual Render backend service URL, and set `CLIENT_URL` on Render to your exact Vercel domain (comma-separated if supporting both custom domain and preview domain).

## 3. Private Supabase Storage Setup (Manual Step Required)

1. In your **Supabase Dashboard → Storage**, click **New bucket**:
   - **Name:** `payment-proofs`
   - **Public bucket:** **OFF (Private)** — never enable public access.
   - **Allowed MIME types:** `image/jpeg, image/png, image/webp, application/pdf`
   - **File size limit:** `5 MB`
2. Copy your **Project URL** (`https://<project-ref>.supabase.co`) and **Service Role Key** (`Project Settings → API → service_role`) into Render environment variables **only** — never expose `SUPABASE_SERVICE_ROLE_KEY` in `client/` or browser env vars.
3. If migrating existing receipts from local `server/uploads/payment-proofs/` later:
   - Upload each file using its exact `PaymentProof.storageKey` filename into the private `payment-proofs` bucket.
   - `loadReceiptFile()` automatically reads from Supabase Storage first and falls back to local disk if an older file has not been migrated yet.

## 4. Production Environment Variables

### Backend (Render)
| Variable | Purpose |
| --- | --- |
| `NODE_ENV` | `production` |
| `PORT` | `10000` (Render default) |
| `TRUST_PROXY` | `1` (trust Render load balancer for `req.ip` & HTTPS) |
| `DATABASE_URL` | Supabase Session Pooler URI (`?schema=public&sslmode=require`) |
| `CLIENT_URL` | Exact Vercel origin(s), e.g. `https://stagepass.vercel.app` |
| `JWT_SECRET` | Random ≥ 64 character secret |
| `JWT_EXPIRES_IN` | `7d` |
| `COOKIE_NAME` | `stagepass_token` |
| `STORAGE_DRIVER` | `supabase` |
| `SUPABASE_URL` | `https://<project-ref>.supabase.co` |
| `SUPABASE_SERVICE_ROLE_KEY` | Backend-only Supabase service role secret |
| `SUPABASE_STORAGE_BUCKET` | `payment-proofs` |
| `MAX_UPLOAD_SIZE_MB` | `5` |
| `PAYMENT_BANK_NAME` | Real receiving bank name (required in production) |
| `PAYMENT_ACCOUNT_HOLDER` | Real account holder name (required in production) |
| `PAYMENT_ACCOUNT_NUMBER` | Real account number (required in production) |
| `PAYMENT_INSTRUCTIONS` | Customer transfer instructions (required in production) |

### Frontend (Vercel)
| Variable | Purpose |
| --- | --- |
| `VITE_API_BASE_URL` | `/api` (routes through [client/vercel.json](file:///C:/Users/Al/Downloads/EventTicketing/client/vercel.json)) |

## 5. Build & Start Commands

- **Render Build:** `npm install && npx prisma generate && npm run build` (`rootDir: server`)
- **Render Start:** `npx prisma migrate deploy && npm run start` (`healthCheckPath: /api/health`)
- **Vercel Build:** `npm run build` (`Root Directory: client`, `Output Directory: dist`)
