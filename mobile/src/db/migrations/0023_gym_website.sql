ALTER TABLE `gyms` ADD `website` text;--> statement-breakpoint
-- An older build dropped the page of a pulled gym: without a cursor the next sync takes a full snapshot.
UPDATE `sync_state` SET `cursor` = NULL;
