-- A build that already ran 0010 dropped the plans' currentVersion it pulled (#338): without a cursor the next sync
-- takes a full snapshot, so local plans get their current version and new workouts their right one.
UPDATE `sync_state` SET `cursor` = NULL;
