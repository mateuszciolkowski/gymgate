ALTER TABLE `profile` ADD `coach_tips` text;--> statement-breakpoint
-- Builds before ADR 177 dropped what the coach asks for: without a cursor the next sync takes a full snapshot, so a message sent earlier arrives too.
UPDATE `sync_state` SET `cursor` = NULL;
