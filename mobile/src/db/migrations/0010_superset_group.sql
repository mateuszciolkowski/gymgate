ALTER TABLE `plan_items` ADD `superset_group` text;--> statement-breakpoint
ALTER TABLE `workout_items` ADD `superset_group` text;--> statement-breakpoint
-- An older build may have moved its cursor past a pair set in the PWA (#341): without a cursor the next sync takes a full snapshot.
UPDATE `sync_state` SET `cursor` = NULL;
