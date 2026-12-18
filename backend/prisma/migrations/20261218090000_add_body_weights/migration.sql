-- Body weight log on the account (ADR 038). Additive: one nullable column and one trigger.
-- The trigger reuses gg_sync_log_default_gym(), which logs a change of the profile.
--
-- Rollback:
--   DROP TRIGGER IF EXISTS gg_sync_users_body_weights ON "users";
--   ALTER TABLE "users" DROP COLUMN "bodyWeights";

ALTER TABLE "users" ADD COLUMN "bodyWeights" JSONB;

CREATE TRIGGER gg_sync_users_body_weights AFTER UPDATE ON "users"
    FOR EACH ROW WHEN (NEW."bodyWeights" IS DISTINCT FROM OLD."bodyWeights")
    EXECUTE FUNCTION gg_sync_log_default_gym();
