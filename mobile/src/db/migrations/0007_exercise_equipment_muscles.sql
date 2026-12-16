ALTER TABLE `exercises` ADD `muscles` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE `exercises` ADD `primary_muscles` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE `exercises` ADD `equipment` text;--> statement-breakpoint
ALTER TABLE `exercises` ADD `family_id` text;--> statement-breakpoint
ALTER TABLE `exercises` ADD `compound` integer;--> statement-breakpoint
-- An older build may have moved its cursor past exercises whose detailed muscles, equipment and family it dropped (ADR 029): without a cursor the next sync takes a full snapshot.
UPDATE `sync_state` SET `cursor` = NULL;
