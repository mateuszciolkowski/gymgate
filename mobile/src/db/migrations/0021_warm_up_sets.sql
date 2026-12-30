ALTER TABLE `workout_sets` ADD `warm_up` integer DEFAULT false NOT NULL;--> statement-breakpoint
-- Builds before ADR 154 dropped the warm-up mark of pulled sets: without a cursor the next sync takes a full snapshot.
UPDATE `sync_state` SET `cursor` = NULL;
