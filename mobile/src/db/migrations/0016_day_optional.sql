ALTER TABLE `plans` ADD `day_optional` integer DEFAULT false NOT NULL;--> statement-breakpoint
-- Builds before ADR 070 dropped the dayOptional of pulled plans: without a cursor the next sync takes a full snapshot.
UPDATE `sync_state` SET `cursor` = NULL;