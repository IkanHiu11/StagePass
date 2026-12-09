# StagePass Database Schema

StagePass uses PostgreSQL 16 managed through Prisma ORM (`server/prisma/schema.prisma`).

## Entity-Relationship Diagram

```mermaid
erDiagram
    User ||--o{ Transaction : places
    Event ||--o{ Transaction : receives
    Transaction ||--o{ Ticket : generates

    User {
        uuid id PK
        string name
        string email UK
        string passwordHash
        Role role
        datetime createdAt
        datetime updatedAt
    }

    Event {
        uuid id PK
        string eventName
        text description
        datetime eventDate
        datetime endDate
        string venue
        string city
        string category
        decimal price
        int capacity
        int availableTickets
        string imageUrl
        EventStatus status
        datetime createdAt
        datetime updatedAt
    }

    Transaction {
        uuid id PK
        string transactionCode UK
        uuid userId FK
        uuid eventId FK
        int quantity
        decimal unitPrice
        decimal totalAmount
        TransactionStatus status
        string paymentMethod
        string paymentProof
        datetime bookedAt
        datetime paymentSubmittedAt
        datetime verifiedAt
        datetime createdAt
        datetime updatedAt
    }

    Ticket {
        uuid id PK
        uuid transactionId FK
        string ticketCode UK
        text qrCode
        datetime createdAt
    }
```

## Enums

- **`Role`**: `USER`, `ADMIN`
- **`EventStatus`**: `DRAFT`, `PUBLISHED`, `CANCELLED`, `COMPLETED`
- **`TransactionStatus`**: `PENDING_PAYMENT`, `WAITING_VERIFICATION`, `VERIFIED`, `REJECTED`, `CANCELLED`

## Concurrency & Integrity Notes

- Monetary columns (`Event.price`, `Transaction.unitPrice`, `Transaction.totalAmount`) use `DECIMAL(12, 2)`.
- `Transaction.unitPrice` snapshots the event price at booking time so later event price updates do not mutate historical transactions.
- Individual `Ticket` rows are generated **only** when a transaction transitions to `VERIFIED`.
- Booking creation uses atomic conditional inventory decrements inside a Prisma `$transaction` to prevent overselling.
- Cancellations and payment rejections restore reserved `Event.availableTickets` atomically.
