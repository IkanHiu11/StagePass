# Phase 5 — Payments and verification

## Configuration

Set `PAYMENT_BANK_NAME`, `PAYMENT_ACCOUNT_HOLDER`, `PAYMENT_ACCOUNT_NUMBER`, and `PAYMENT_INSTRUCTIONS` in the server environment. Development/test defaults are conspicuously marked as demonstration values by the API. All four values are required in production. `UPLOAD_DIR` selects a non-public server filesystem location; receipts are written under `payment-proofs` with random names and a 0600 file mode. `MAX_UPLOAD_SIZE_MB` defaults to 5.

Apply the additive migration with `npm --prefix server run prisma:deploy` after PostgreSQL credentials are valid. Do not reset the database.

## API

All endpoints use the existing HTTP-only JWT cookie. State-changing requests continue to use the existing origin-based CSRF check.

| Method and path | Access | Purpose |
|---|---|---|
| `GET /api/transactions/payment-instructions` | Authenticated | Configured transfer details and development-demo indicator |
| `POST /api/transactions/:id/payment-proof` | Owner | Multipart `receipt` field; JPEG, PNG, WEBP, PDF, maximum configured size |
| `GET /api/transactions/payment-proofs/:proofId` | Owner or ADMIN | Private inline receipt access |
| `GET /api/admin/payments` | ADMIN | Pending verification queue; supports `search`, `eventId`, `status`, `page`, `limit` |
| `GET /api/admin/payments/:transactionId` | ADMIN | Transaction, proof metadata, append-only review history |
| `PATCH /api/admin/payments/:transactionId/verify` | ADMIN | Approve only a currently waiting transaction |
| `PATCH /api/admin/payments/:transactionId/reject` | ADMIN | Reject with JSON `{ "reason": "..." }` |

Submission stores each receipt as a new `PaymentProof`; it does not replace older evidence. Submission, resubmission, approval, and rejection append `PaymentVerificationLog` rows. Verification transitions do not change inventory. Existing Phase 4 cancellation semantics remain in place.

## Manual smoke test

1. Set valid local database and payment-demo environment configuration, then deploy the Prisma migration.
2. Run the server/client, register a USER, and create a booking for a future published event.
3. Visit `/transactions/:id`, confirm event, amount, demo bank instructions, then submit an accepted-format receipt.
4. Log in as ADMIN, use `/admin/payments`, inspect the receipt, and approve or reject. Rejection must include a reason.
5. As the owner, confirm rejection details and resubmit; verify that prior receipt and review history remain.
6. Try an invalid/oversized upload, a different user's receipt URL, and a USER's `/admin/payments` URL; each should be rejected.

Current automated suites exercise the existing mocked Phase 1–4 behavior. No live Phase 5 PostgreSQL integration run is claimed until database authentication is repaired.
