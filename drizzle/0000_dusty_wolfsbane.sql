CREATE TABLE `hub` (
	`id` integer PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`data` text NOT NULL,
	`rev` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `votes` (
	`poll` text NOT NULL,
	`uid` text NOT NULL,
	`choice` integer NOT NULL,
	PRIMARY KEY(`poll`, `uid`)
);
