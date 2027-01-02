-- What a coach asks for at the next workout with an exercise (ADR 177). Additive: one nullable column and one trigger, no data change.
-- The trigger reuses gg_sync_log_default_gym(), which logs a change of the profile (like hintSettings).
--
-- Rollback:
--   DROP TRIGGER IF EXISTS gg_sync_users_coach_tips ON "users";
--   ALTER TABLE "users" DROP COLUMN "coachTips";

ALTER TABLE "users" ADD COLUMN "coachTips" JSONB;

CREATE TRIGGER gg_sync_users_coach_tips AFTER UPDATE ON "users"
    FOR EACH ROW WHEN (NEW."coachTips" IS DISTINCT FROM OLD."coachTips")
    EXECUTE FUNCTION gg_sync_log_default_gym();
