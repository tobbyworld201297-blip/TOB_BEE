import { getSqlite, databasePath } from "../db/sqlite.ts";
const db = getSqlite();
console.log("SQLite:", databasePath());
console.log("Integrity:", db.prepare("PRAGMA integrity_check").get().integrity_check);
for (const table of ["developer_games","hub","votes","ideas","likes","game_catalog","twitch_sessions","twitch_challenges"]) {
  console.log(table + ":", db.prepare("SELECT COUNT(*) AS n FROM " + table).get().n);
}
db.close();
