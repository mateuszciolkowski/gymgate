ALTER TABLE `profile` ADD `active_plan_key` text;--> statement-breakpoint
-- Builds before ADR 067 dropped the profile's activePlanKey: without a cursor the next sync takes a full snapshot.
UPDATE `sync_state` SET `cursor` = NULL;