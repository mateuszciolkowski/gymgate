ALTER TABLE `plans` ADD `current_version` integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE `workouts` ADD `workout_plan_version` integer;