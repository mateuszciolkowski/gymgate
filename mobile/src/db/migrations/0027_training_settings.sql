ALTER TABLE `profile` ADD `training_settings` text;--> statement-breakpoint
-- Builds before ADR 173 dropped the training settings of the pulled profile: without a cursor the next sync takes a full snapshot, so the account's settings are known before this device's are sent.
UPDATE `sync_state` SET `cursor` = NULL;
