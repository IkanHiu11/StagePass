# StagePass Academic Screenshot Checklist

Capture only genuine screenshots of the running local application and actual API-backed data. Do not create mock screenshots, alter results, or include credentials, secret configuration, real receipts, or personal data. Use the suggested filenames or another consistent, identifiable naming scheme.

## Original submitted use cases

| Use Case | Actor | Preconditions | Steps | Expected result | Screenshot filename |
|---|---|---|---|---|---|
| Register | User | App/API reachable; synthetic email not already registered | Open `/register`; enter synthetic name/email/password; submit; verify signed-in state or confirmation | Account created with USER role; password is not shown; authenticated session established | `01-register-success.png` |
| Browse Event | User | At least one published test/demo event exists | Open `/events`; search/filter if useful; open an event detail page | Published event list and selected event detail load from API | `02-browse-event.png` |
| Book Ticket | User | Signed in; future published event has available capacity | Open event detail; enter attendee info and quantity; submit; capture confirmation and transaction code | Booking created with server-calculated amount and pending-payment status | `03-book-ticket.png` |
| Cancel Booking | User | Signed in as booking owner; booking is cancellable | Open My Bookings; select the temporary booking; confirm cancellation | Booking status changes to CANCELLED and eligible inventory is restored | `04-cancel-booking.png` |
| Payment | User | Signed in; temporary booking is pending payment | Open transaction detail; review demo payment instructions; upload a clearly fake receipt | Receipt accepted; transaction enters waiting-verification state | `05-payment-submitted.png` |
| Manage Users | Admin | Signed in as approved ADMIN account | Open `/admin/users`; show registered users; search for the uniquely tagged test account | User list and search results appear; no password hashes are displayed | `06-admin-manage-users.png` |
| Edit User | Admin | Target is a synthetic test user | Open edit dialog; change name/email only; save; reload/list again | Profile change persists; role remains unchanged | `07-admin-edit-user.png` |
| Delete User | Admin | Target is a temporary eligible account with no transaction, audit, or check-in history | Select Delete; review confirmation; confirm; refresh list | Only the explicitly temporary eligible account is removed; self/last-admin and history-protected accounts remain | `08-admin-delete-eligible-user.png` |
| Manage Event | Admin | Signed in as ADMIN; test event exists | Open `/admin/events`; inspect event list and available actions | Admin event management page loads with event records/actions | `09-admin-manage-events.png` |
| Add Event | Admin | Signed in as ADMIN; unique test title chosen | Create uniquely tagged test event with future date, valid price/capacity; save | Event appears in admin list and public browse if published | `10-admin-add-event.png` |
| Edit Event | Admin | Temporary test event exists and has no bookings | Edit a visible field such as description or venue; save and reload | Updated event data persists | `11-admin-edit-event.png` |
| Delete Event | Admin | Temporary test event has no transactions or tickets | Delete the temporary event; confirm; refresh list | Eligible temporary event is removed; any event with history is protected | `12-admin-delete-eligible-event.png` |
| Verify Payment | Admin | Temporary user submitted fake receipt; status is waiting verification | Open `/admin/payments`; inspect test transaction; approve or reject with reason; capture result | Admin review is recorded; approval changes status and issues tickets; rejection records reason | `13-admin-verify-payment.png` |

## Additional StagePass features

| Feature | Actor | Preconditions | Steps | Expected result | Screenshot filename |
|---|---|---|---|---|---|
| Transaction history | User | Signed in with at least one owned test transaction | Open My Bookings/Transactions; show status and transaction code | Only the signed-in user’s transactions are listed | `14-transaction-history.png` |
| Ticket generation | User/Admin evidence | Temporary payment was approved | Open the transaction/ticket page after approval | Correct quantity of tickets is issued and linked to approved transaction | `15-ticket-generation.png` |
| QR retrieval | User | Signed in as owner of a valid issued ticket | Open ticket detail / QR view | Ticket QR is displayed/retrieved for the owner | `16-ticket-qr.png` |
| QR check-in | Admin | Valid issued test ticket; not already checked in | Open `/admin/check-in`; scan or enter the actual test QR token; submit | Ticket changes to USED with check-in timestamp/admin; replay is rejected | `17-admin-qr-check-in.png` |
| Login persistence/logout | User and Admin | Valid synthetic USER and approved ADMIN accounts | Sign in; navigate between protected pages; reload once; sign out | Session remains valid during navigation/reload and ends after logout | `18-auth-session-and-logout.png` |

## Evidence notes

- Keep screenshots in a local submission folder not tracked by Git unless intentionally required.
- Use the temporary account/event/transaction identifiers in a private verification log to associate screenshots with API responses.
- If a Use Case cannot be safely exercised against the configured database, mark it **not verified** rather than using seeded demo records destructively.
- A screenshot alone does not prove persistence; capture the corresponding success state and, where practical, a subsequent list/detail reload.

## Phase 13 evidence captured

- **Captured:** authenticated Admin Manage Users page in Microsoft Edge headless after successful browser login; session persisted through navigation and reload; browser logout returned to the sign-in page.
- **Local file:** `%LOCALAPPDATA%\Temp\opencode\stagepass-admin-users-live.png` (not committed and not placed in the academic submission folder). This capture contains seeded demo-user names/emails, so **do not submit it**; retake after filtering to a synthetic test account or using a disposable test database.
- **API-verified:** registration, login/session, logout, browse events, admin user list/detail/edit/eligible delete, USER forbidden access, role-edit rejection, and temporary event add/edit/eligible delete.
- **Not captured/not verified:** Register UI, Browse Event UI, Edit/Delete User UI, Manage/Add/Edit/Delete Event UI, booking/cancellation, payment submission/review, ticket generation/QR, and check-in. Registration, user/event operations, and public event browsing were exercised through live API requests; browser verification covered admin login, Manage Users page display/navigation, reload persistence, and logout only. The configured remote database contains existing demo transactions and tickets; creating additional purchase history would not be safely cleanable under the application’s history protections. These require a disposable development database before academic screenshots can be completed.

## Phase 14 isolated verification ledger

**Status: In progress; isolated database and application startup verified.** The authenticated database identity was checked as `127.0.0.1:5432`, user `postgres`, database `stagepass_academic_test` before migrations/seed and again before starting the application. Three existing migrations are applied; the seeded fixture counts are 3 users, 6 events, 3 transactions, and 2 tickets. The backend health endpoint and Vite API proxy both returned HTTP 200 and reported a connected database.

| Original Use Case | Phase 14 result | Phase 14 screenshot |
|---|---|---|
| Register | Not run yet in Phase 14 | None |
| Browse Event | Browser list and detail rendered from seeded API data | `02-browse-event.png`, `02-browse-event-detail.png` |
| Book Ticket | Not run; no new transaction created | None |
| Cancel Booking | Not run; no booking created | None |
| Payment | Not run; no payment proof submitted | None |
| Manage Users | Not run yet in Phase 14; prior Phase 13 image remains unsafe to submit | None |
| Edit User | Not run in Phase 14 | None |
| Delete User | Not run in Phase 14 | None |
| Manage Event | Not run in Phase 14 | None |
| Add Event | Not run in Phase 14 | None |
| Edit Event | Not run in Phase 14 | None |
| Delete Event | Not run in Phase 14 | None |
| Verify Payment | Not run; no payment records modified | None |

Additional transaction history, ticket issuance, QR retrieval, QR check-in, and duplicate check-in prevention have not been exercised in Phase 14. Seeded fixture data is retained and has not been modified. No Phase 14 Supabase access occurred.
