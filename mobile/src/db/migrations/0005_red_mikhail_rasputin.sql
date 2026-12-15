ALTER TABLE `profile` ADD `weekly_goals` text;--> statement-breakpoint
-- An older build may have moved its cursor past a goal set in the PWA: without a cursor the next sync takes a full snapshot.
UPDATE `sync_state` SET `cursor` = NULL;