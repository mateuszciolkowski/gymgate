-- What a change in the admin panel did (#419, ADR 108): the plan's name and its days before and after. NULL = nothing changed ("OPENED").
-- Additive: one nullable column, existing rows stay as they are.
--
-- Rollback: ALTER TABLE "admin_log" DROP COLUMN "details";

ALTER TABLE "admin_log" ADD COLUMN "details" JSONB;
