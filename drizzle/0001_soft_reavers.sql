CREATE TABLE `ideas` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`key` text NOT NULL,
	`author` text NOT NULL,
	`visible` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `ideas_key_unique` ON `ideas` (`key`);--> statement-breakpoint
CREATE TABLE `likes` (
	`idea` text NOT NULL,
	`uid` text NOT NULL,
	PRIMARY KEY(`idea`, `uid`),
	FOREIGN KEY (`idea`) REFERENCES `ideas`(`id`) ON UPDATE no action ON DELETE cascade
);
