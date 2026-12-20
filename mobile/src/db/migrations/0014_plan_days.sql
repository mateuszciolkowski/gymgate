ALTER TABLE `plans` ADD `program_id` text;--> statement-breakpoint
ALTER TABLE `plans` ADD `program_name` text;--> statement-breakpoint
ALTER TABLE `plans` ADD `day_name` text;--> statement-breakpoint
ALTER TABLE `plans` ADD `day_order` integer;--> statement-breakpoint
-- Builds before ADR 065 dropped the day fields of pulled plans: without a cursor the next sync takes a full snapshot.
UPDATE `sync_state` SET `cursor` = NULL;