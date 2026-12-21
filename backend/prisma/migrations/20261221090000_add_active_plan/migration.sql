-- Active plan on the account (ADR 067). Additive: one nullable column and one trigger, no data change.
-- The trigger reuses gg_sync_log_default_gym(), which logs a change of the profile (like bodyWeights).
--
-- Rollback:
--   DROP TRIGGER IF EXISTS gg_sync_users_active_plan ON "users";
--   ALTER TABLE "users" DROP COLUMN "activePlanKey";

ALTER TABLE "users" ADD COLUMN "activePlanKey" TEXT;

CREATE TRIGGER gg_sync_users_active_plan AFTER UPDATE ON "users"
    FOR EACH ROW WHEN (NEW."activePlanKey" IS DISTINCT FROM OLD."activePlanKey")
    EXECUTE FUNCTION gg_sync_log_default_gym();
