-- Hint settings on the account (#592, ADR 149). Additive: one nullable column and one trigger, no data change.
-- The trigger reuses gg_sync_log_default_gym(), which logs a change of the profile (like timedExercises).
--
-- Rollback:
--   DROP TRIGGER IF EXISTS gg_sync_users_hint_settings ON "users";
--   ALTER TABLE "users" DROP COLUMN "hintSettings";

ALTER TABLE "users" ADD COLUMN "hintSettings" JSONB;

CREATE TRIGGER gg_sync_users_hint_settings AFTER UPDATE ON "users"
    FOR EACH ROW WHEN (NEW."hintSettings" IS DISTINCT FROM OLD."hintSettings")
    EXECUTE FUNCTION gg_sync_log_default_gym();
