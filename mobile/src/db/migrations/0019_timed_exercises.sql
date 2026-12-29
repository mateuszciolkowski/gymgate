ALTER TABLE `exercises` ADD `timed` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `profile` ADD `timed_exercises` text;--> statement-breakpoint
ALTER TABLE `workout_sets` ADD `duration_seconds` integer;--> statement-breakpoint
-- Builds before ADR 128 dropped the seconds of pulled sets and the measure of exercises: without a cursor the next sync takes a full snapshot.
UPDATE `sync_state` SET `cursor` = NULL;
