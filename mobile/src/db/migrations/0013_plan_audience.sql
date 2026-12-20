ALTER TABLE `plans` ADD `audience` text;--> statement-breakpoint
-- An older build may have pulled the built-in plans after the server set their audience (#402) and dropped it: without a cursor the next sync takes a full snapshot.
UPDATE `sync_state` SET `cursor` = NULL;
