CREATE TABLE `gym_machines` (
	`id` text PRIMARY KEY NOT NULL,
	`gym_id` text NOT NULL,
	`name` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
ALTER TABLE `workout_items` ADD `gym_machine_id` text;--> statement-breakpoint
ALTER TABLE `workout_items` ADD `usual_ratio` integer DEFAULT false NOT NULL;--> statement-breakpoint
-- An older build may have moved its cursor past the gym machines and dropped the machine of workout items (#304): without a cursor the next sync takes a full snapshot.
UPDATE `sync_state` SET `cursor` = NULL;
