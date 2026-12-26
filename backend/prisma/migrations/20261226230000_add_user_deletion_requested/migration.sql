-- Account marked for deletion by the admin (#419, ADR 110): sign-in is refused, nothing is erased. NULL = a normal account.
-- Additive: one nullable column, existing rows stay as they are.
--
-- Rollback: ALTER TABLE "users" DROP COLUMN "deletionRequestedAt";

ALTER TABLE "users" ADD COLUMN "deletionRequestedAt" TIMESTAMP(3);
