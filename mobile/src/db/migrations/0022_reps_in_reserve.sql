ALTER TABLE `workout_sets` ADD `reps_in_reserve` integer;--> statement-breakpoint
-- Builds before ADR 157 dropped the reserve of pulled sets: without a cursor the next sync takes a full snapshot.
UPDATE `sync_state` SET `cursor` = NULL;
