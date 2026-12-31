ALTER TABLE `gym_machines` ADD `ordinary` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `gym_machines` ADD `station` text;--> statement-breakpoint
ALTER TABLE `gym_machines` ADD `exercise_ids` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE `gym_machines` ADD `thumb` text;--> statement-breakpoint
-- The server sends the named ordinary machines only to builds that know them (ADR 165): without a cursor the next sync takes a full snapshot with all of them.
UPDATE `sync_state` SET `cursor` = NULL;