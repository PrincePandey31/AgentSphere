ALTER TABLE "Execution" ADD COLUMN "runtime" JSONB, ADD COLUMN "requestHash" TEXT, ADD COLUMN "leaseUntil" TIMESTAMP(3), ADD COLUMN "deadlineAt" TIMESTAMP(3);
CREATE INDEX "Execution_status_createdAt_idx" ON "Execution" ("status", "createdAt");
