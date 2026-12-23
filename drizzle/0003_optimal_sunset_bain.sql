CREATE TABLE `twitch_challenges` (
	`state_hash` text PRIMARY KEY NOT NULL,
	`return_to` text NOT NULL,
	`expires` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `twitch_sessions` (
	`token_hash` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`login` text NOT NULL,
	`display` text NOT NULL,
	`avatar` text NOT NULL,
	`expires` integer NOT NULL
);
