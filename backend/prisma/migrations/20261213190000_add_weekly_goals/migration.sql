-- Weekly goal with its history on the account (ADR 022). Additive: one nullable column and one trigger.
-- The trigger reuses gg_sync_log_default_gym(), which logs a change of the profile.
--
-- Rollback:
--   DROP TRIGGER IF EXISTS gg_sync_users_weekly_goals ON "users";
--   ALTER TABLE "users" DROP COLUMN "weeklyGoals";

ALTER TABLE "users" ADD COLUMN "weeklyGoals" JSONB;

CREATE TRIGGER gg_sync_users_weekly_goals AFTER UPDATE ON "users"
    FOR EACH ROW WHEN (NEW."weeklyGoals" IS DISTINCT FROM OLD."weeklyGoals")
    EXECUTE FUNCTION gg_sync_log_default_gym();
