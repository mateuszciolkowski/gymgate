-- Gyms (#249, ADR 018). Additive: a new table, two nullable columns and new triggers.
-- The existing trigger function gg_sync_log_change() is not changed.
--
-- Rollback:
--   DROP TRIGGER IF EXISTS gg_sync_gyms ON "gyms";
--   DROP TRIGGER IF EXISTS gg_sync_users_default_gym ON "users";
--   DROP FUNCTION IF EXISTS gg_sync_log_gym();
--   DROP FUNCTION IF EXISTS gg_sync_log_default_gym();
--   ALTER TABLE "workouts" DROP COLUMN "gymId";
--   ALTER TABLE "users" DROP COLUMN "defaultGymId";
--   DROP TABLE "gyms";

CREATE TABLE "gyms" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "street" TEXT,
    "city" TEXT,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "osmId" TEXT,
    "creatorUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "gyms_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "users" ADD COLUMN "defaultGymId" TEXT;
ALTER TABLE "workouts" ADD COLUMN "gymId" TEXT;

CREATE UNIQUE INDEX "gyms_osmId_key" ON "gyms"("osmId");
CREATE INDEX "gyms_creatorUserId_idx" ON "gyms"("creatorUserId");
CREATE INDEX "workouts_gymId_idx" ON "workouts"("gymId");

ALTER TABLE "gyms" ADD CONSTRAINT "gyms_creatorUserId_fkey" FOREIGN KEY ("creatorUserId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "users" ADD CONSTRAINT "users_defaultGymId_fkey" FOREIGN KEY ("defaultGymId") REFERENCES "gyms"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "workouts" ADD CONSTRAINT "workouts_gymId_fkey" FOREIGN KEY ("gymId") REFERENCES "gyms"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Scope of the change = who sees the gym; the creator of a gym never changes.
CREATE FUNCTION gg_sync_log_gym() RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        INSERT INTO "sync_changes" ("scopeUserId", "entity", "entityId") VALUES (OLD."creatorUserId", 'gym', OLD."id");
    ELSE
        INSERT INTO "sync_changes" ("scopeUserId", "entity", "entityId") VALUES (NEW."creatorUserId", 'gym', NEW."id");
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER gg_sync_gyms AFTER INSERT OR UPDATE OR DELETE ON "gyms"
    FOR EACH ROW EXECUTE FUNCTION gg_sync_log_gym();

CREATE FUNCTION gg_sync_log_default_gym() RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO "sync_changes" ("scopeUserId", "entity", "entityId") VALUES (NEW."id", 'profile', NEW."id");
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER gg_sync_users_default_gym AFTER UPDATE ON "users"
    FOR EACH ROW WHEN (NEW."defaultGymId" IS DISTINCT FROM OLD."defaultGymId")
    EXECUTE FUNCTION gg_sync_log_default_gym();
