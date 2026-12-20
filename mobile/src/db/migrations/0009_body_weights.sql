ALTER TABLE `profile` ADD `body_weights` text;--> statement-breakpoint
-- An older build may have moved its cursor past a body weight logged in the PWA (#304): without a cursor the next sync takes a full snapshot.
UPDATE `sync_state` SET `cursor` = NULL;
