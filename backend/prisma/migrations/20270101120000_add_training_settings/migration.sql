-- Training settings on the account (ADR 173). Additive: one nullable column and one trigger, no data change.
-- The trigger reuses gg_sync_log_default_gym(), which logs a change of the profile (like hintSettings).
--
-- Rollback:
--   DROP TRIGGER IF EXISTS gg_sync_users_training_settings ON "users";
--   ALTER TABLE "users" DROP COLUMN "trainingSettings";

ALTER TABLE "users" ADD COLUMN "trainingSettings" JSONB;

CREATE TRIGGER gg_sync_users_training_settings AFTER UPDATE ON "users"
    FOR EACH ROW WHEN (NEW."trainingSettings" IS DISTINCT FROM OLD."trainingSettings")
    EXECUTE FUNCTION gg_sync_log_default_gym();
