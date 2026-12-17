-- Gym machines (#304, ADR 035). Additive: a new table, two columns on workout_items and a new trigger.
-- The existing trigger function gg_sync_log_change() is not changed: it already logs every workout_items change.
--
-- Rollback:
--   DROP TRIGGER IF EXISTS gg_sync_gym_machines ON "gym_machines";
--   DROP FUNCTION IF EXISTS gg_sync_log_gym_machine();
--   ALTER TABLE "workout_items" DROP COLUMN "usualRatio";
--   ALTER TABLE "workout_items" DROP COLUMN "gymMachineId";
--   DROP TABLE "gym_machines";

CREATE TABLE "gym_machines" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "gymId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "gym_machines_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "workout_items" ADD COLUMN "gymMachineId" TEXT;
ALTER TABLE "workout_items" ADD COLUMN "usualRatio" BOOLEAN NOT NULL DEFAULT false;

CREATE INDEX "gym_machines_userId_idx" ON "gym_machines"("userId");
CREATE INDEX "gym_machines_gymId_idx" ON "gym_machines"("gymId");
CREATE INDEX "workout_items_gymMachineId_idx" ON "workout_items"("gymMachineId");

ALTER TABLE "gym_machines" ADD CONSTRAINT "gym_machines_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "gym_machines" ADD CONSTRAINT "gym_machines_gymId_fkey" FOREIGN KEY ("gymId") REFERENCES "gyms"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "workout_items" ADD CONSTRAINT "workout_items_gymMachineId_fkey" FOREIGN KEY ("gymMachineId") REFERENCES "gym_machines"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Scope of the change = the owner of the machine; a machine never changes owner.
CREATE FUNCTION gg_sync_log_gym_machine() RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        INSERT INTO "sync_changes" ("scopeUserId", "entity", "entityId") VALUES (OLD."userId", 'gymMachine', OLD."id");
    ELSE
        INSERT INTO "sync_changes" ("scopeUserId", "entity", "entityId") VALUES (NEW."userId", 'gymMachine', NEW."id");
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER gg_sync_gym_machines AFTER INSERT OR UPDATE OR DELETE ON "gym_machines"
    FOR EACH ROW EXECUTE FUNCTION gg_sync_log_gym_machine();
