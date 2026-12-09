CREATE TABLE "payment_proofs" (
    "id" UUID NOT NULL,
    "transaction_id" UUID NOT NULL,
    "storage_key" VARCHAR(255) NOT NULL,
    "original_name" VARCHAR(255) NOT NULL,
    "mime_type" VARCHAR(100) NOT NULL,
    "size" INTEGER NOT NULL,
    "submitted_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "payment_proofs_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "payment_verification_logs" (
    "id" UUID NOT NULL,
    "transaction_id" UUID NOT NULL,
    "previous_status" "TransactionStatus" NOT NULL,
    "new_status" "TransactionStatus" NOT NULL,
    "action" VARCHAR(40) NOT NULL,
    "administrator_id" UUID,
    "rejection_reason" TEXT,
    "payment_proof_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "payment_verification_logs_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "payment_proofs_storage_key_key" ON "payment_proofs"("storage_key");
CREATE INDEX "payment_proofs_transaction_id_submitted_at_idx" ON "payment_proofs"("transaction_id", "submitted_at");
CREATE INDEX "payment_verification_logs_transaction_id_created_at_idx" ON "payment_verification_logs"("transaction_id", "created_at");
CREATE INDEX "payment_verification_logs_administrator_id_idx" ON "payment_verification_logs"("administrator_id");

ALTER TABLE "payment_proofs" ADD CONSTRAINT "payment_proofs_transaction_id_fkey" FOREIGN KEY ("transaction_id") REFERENCES "transactions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "payment_verification_logs" ADD CONSTRAINT "payment_verification_logs_transaction_id_fkey" FOREIGN KEY ("transaction_id") REFERENCES "transactions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "payment_verification_logs" ADD CONSTRAINT "payment_verification_logs_administrator_id_fkey" FOREIGN KEY ("administrator_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "payment_verification_logs" ADD CONSTRAINT "payment_verification_logs_payment_proof_id_fkey" FOREIGN KEY ("payment_proof_id") REFERENCES "payment_proofs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
