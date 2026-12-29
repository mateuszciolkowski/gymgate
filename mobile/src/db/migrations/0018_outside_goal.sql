ALTER TABLE `plans` ADD `outside_goal` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `workouts` ADD `outside_goal` integer DEFAULT false NOT NULL;--> statement-breakpoint
-- Builds before ADR 125 dropped the outsideGoal of pulled plans and workouts: without a cursor the next sync takes a full snapshot.
UPDATE `sync_state` SET `cursor` = NULL;
