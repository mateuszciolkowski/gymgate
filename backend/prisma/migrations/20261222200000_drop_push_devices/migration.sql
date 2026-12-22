-- Phone notifications were removed (ADR 079) and nothing reads or writes this table. Agreed with the owner (2026-12-22),
-- after a backup. It goes only when it is empty: with a row in it the table stays, and nothing is lost.
--
-- Rollback: the CREATE TABLE of 20261222170000_add_push_devices.

DO $$
BEGIN
  LOCK TABLE "push_devices" IN ACCESS EXCLUSIVE MODE;
  IF EXISTS (SELECT 1 FROM "push_devices") THEN
    RAISE WARNING 'push_devices is not empty: left in place';
  ELSE
    DROP TABLE "push_devices";
  END IF;
END $$;
