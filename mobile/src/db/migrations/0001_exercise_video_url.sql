ALTER TABLE `exercises` ADD `video_url` text;--> statement-breakpoint
-- Force a full snapshot so rows synced before this build get video_url (pull only re-sends changed rows).
UPDATE sync_state SET cursor = NULL;
