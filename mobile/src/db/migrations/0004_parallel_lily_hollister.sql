CREATE TABLE `gyms` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`street` text,
	`city` text,
	`latitude` real,
	`longitude` real,
	`creator_user_id` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
ALTER TABLE `profile` ADD `default_gym_id` text;--> statement-breakpoint
ALTER TABLE `workouts` ADD `gym_id` text;--> statement-breakpoint
-- An older build may have moved its cursor past the gyms: without a cursor the next sync takes a full snapshot.
UPDATE `sync_state` SET `cursor` = NULL;