ALTER TABLE `plan_items` ADD `alternative_exercise_ids` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
-- An older build may have moved its cursor past a plan whose alternatives it dropped: without a cursor the next sync takes a full snapshot.
UPDATE `sync_state` SET `cursor` = NULL;
