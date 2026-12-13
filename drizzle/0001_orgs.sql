-- Separate auctions (multi-tenant). Hand-written: SQLite can't ADD a NOT NULL column without a default,
-- and a column with REFERENCES must default to NULL. So org_id is added as nullable here, backfilled,
-- and the app always sets it (the Drizzle schema declares it NOT NULL, so TypeScript requires it on insert).
CREATE TABLE `orgs` (
	`id` text PRIMARY KEY NOT NULL,
	`join_code` text NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `orgs_join_code_unique` ON `orgs` (`join_code`);
--> statement-breakpoint
-- Existing data (from before auctions were separate) moves into one "default" auction.
INSERT INTO `orgs` (`id`, `join_code`)
SELECT 'default', upper(hex(randomblob(3)))
WHERE EXISTS (SELECT 1 FROM `users`) OR EXISTS (SELECT 1 FROM `teams`) OR EXISTS (SELECT 1 FROM `players`);
--> statement-breakpoint
ALTER TABLE `teams` ADD `org_id` text REFERENCES orgs(id) ON DELETE cascade;
--> statement-breakpoint
ALTER TABLE `users` ADD `org_id` text REFERENCES orgs(id) ON DELETE cascade;
--> statement-breakpoint
ALTER TABLE `players` ADD `org_id` text REFERENCES orgs(id) ON DELETE cascade;
--> statement-breakpoint
ALTER TABLE `bids` ADD `org_id` text REFERENCES orgs(id) ON DELETE cascade;
--> statement-breakpoint
ALTER TABLE `activity` ADD `org_id` text REFERENCES orgs(id) ON DELETE cascade;
--> statement-breakpoint
ALTER TABLE `settings` ADD `org_id` text REFERENCES orgs(id) ON DELETE cascade;
--> statement-breakpoint
ALTER TABLE `live_auction` ADD `org_id` text REFERENCES orgs(id) ON DELETE cascade;
--> statement-breakpoint
UPDATE `teams` SET `org_id` = 'default' WHERE EXISTS (SELECT 1 FROM `orgs` WHERE `id` = 'default');
--> statement-breakpoint
UPDATE `users` SET `org_id` = 'default' WHERE EXISTS (SELECT 1 FROM `orgs` WHERE `id` = 'default');
--> statement-breakpoint
UPDATE `players` SET `org_id` = 'default' WHERE EXISTS (SELECT 1 FROM `orgs` WHERE `id` = 'default');
--> statement-breakpoint
UPDATE `bids` SET `org_id` = 'default' WHERE EXISTS (SELECT 1 FROM `orgs` WHERE `id` = 'default');
--> statement-breakpoint
UPDATE `activity` SET `org_id` = 'default' WHERE EXISTS (SELECT 1 FROM `orgs` WHERE `id` = 'default');
--> statement-breakpoint
-- Keep only the single settings / live rows, now owned by the default auction.
DELETE FROM `settings` WHERE `id` <> 1;
--> statement-breakpoint
DELETE FROM `live_auction` WHERE `id` <> 1;
--> statement-breakpoint
UPDATE `settings` SET `org_id` = 'default' WHERE EXISTS (SELECT 1 FROM `orgs` WHERE `id` = 'default');
--> statement-breakpoint
UPDATE `live_auction` SET `org_id` = 'default' WHERE EXISTS (SELECT 1 FROM `orgs` WHERE `id` = 'default');
--> statement-breakpoint
-- A fresh database had only the placeholder settings/live rows: drop them, each auction makes its own.
DELETE FROM `live_auction` WHERE `org_id` IS NULL;
--> statement-breakpoint
DELETE FROM `settings` WHERE `org_id` IS NULL;
--> statement-breakpoint
DROP INDEX `teams_name_unique`;
--> statement-breakpoint
CREATE UNIQUE INDEX `teams_org_name_unique` ON `teams` (`org_id`,lower("name"));
--> statement-breakpoint
CREATE INDEX `users_org_idx` ON `users` (`org_id`);
--> statement-breakpoint
CREATE INDEX `players_org_idx` ON `players` (`org_id`);
--> statement-breakpoint
CREATE INDEX `activity_org_idx` ON `activity` (`org_id`);
--> statement-breakpoint
CREATE UNIQUE INDEX `settings_org_id_unique` ON `settings` (`org_id`);
--> statement-breakpoint
CREATE UNIQUE INDEX `live_auction_org_id_unique` ON `live_auction` (`org_id`);
