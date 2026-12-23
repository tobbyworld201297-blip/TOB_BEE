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
