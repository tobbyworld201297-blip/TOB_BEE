import {
  sqliteTable,
  text,
  primaryKey,
  integer,
} from "drizzle-orm/sqlite-core";
export const hub = sqliteTable("hub", {
  id: integer().primaryKey(),
  owner: text().notNull(),
  data: text().notNull(),
  rev: integer().notNull(),
});
export const votes = sqliteTable(
  "votes",
  {
    poll: text().notNull(),
    uid: text().notNull(),
    choice: integer().notNull(),
  },
  (t) => [primaryKey({ columns: [t.poll, t.uid] })],
);
export const ideas = sqliteTable("ideas", {
  id: text().primaryKey(),
  title: text().notNull(),
  key: text().notNull().unique(),
  author: text().notNull(),
  visible: integer().notNull(),
  details: text().notNull().default("{}"),
});
export const likes = sqliteTable(
  "likes",
  {
    idea: text()
      .notNull()
      .references(() => ideas.id, { onDelete: "cascade" }),
    uid: text().notNull(),
  },
  (t) => [primaryKey({ columns: [t.idea, t.uid] })],
);
export const gameCatalog = sqliteTable("game_catalog", {
  key: text().primaryKey(),
  name: text().notNull(),
  data: text().notNull(),
  updated: integer().notNull(),
});
export const twitchSessions = sqliteTable("twitch_sessions", {
  tokenHash: text("token_hash").primaryKey(),
  userId: text("user_id").notNull(),
  login: text().notNull(),
  display: text().notNull(),
  avatar: text().notNull(),
  expires: integer().notNull(),
  providerToken: text("provider_token").notNull().default(""),
  validated: integer().notNull().default(0),
});
export const twitchChallenges = sqliteTable("twitch_challenges", {
  stateHash: text("state_hash").primaryKey(),
  returnTo: text("return_to").notNull(),
  expires: integer().notNull(),
});
export const developerGames=sqliteTable("developer_games",{
 id:text().primaryKey(),author:text().notNull(),login:text().notNull(),
 title:text().notNull(),details:text().notNull(),platform:text().notNull(),
 sealed:text().notNull(),created:integer().notNull()
})
