// Import a verified, offline SQLite snapshot of the old D1 database.
// Never point this at the active database or an existing destination.
import { DatabaseSync } from "node:sqlite";
import { existsSync, mkdtempSync, rmSync, linkSync, realpathSync, chmodSync } from "node:fs";
import { dirname, join, resolve, relative, isAbsolute } from "node:path";
import { getSqlite } from "../db/sqlite.ts";
process.umask(0o077);
const [sourceArg, targetArg] = process.argv.slice(2);
if (!sourceArg || !targetArg || process.argv.length !== 4) throw Error("Usage: node scripts/import-d1.mjs <offline-D1-snapshot.sqlite> <new-native.sqlite>");
const source = realpathSync(sourceArg);
const target = join(realpathSync(dirname(resolve(targetArg))), targetArg.split(/[\\/]/).at(-1));
const rel = relative(realpathSync(process.cwd()), target);
if (!rel.startsWith("..") && !isAbsolute(rel)) throw Error("Destination must be outside project");
if (existsSync(target)) throw Error("Destination already exists; refusing to overwrite");
const tables = {
  hub: ["id","owner","data","rev"],
  votes: ["poll","uid","choice"],
  ideas: ["id","title","key","author","visible"],
  likes: ["idea","uid"],
  game_catalog: ["key","name","data","updated"],
};
const sourceDb = new DatabaseSync(source, {readOnly: true});
const tmp = mkdtempSync(join(dirname(target), ".tobbee-import-"));
let destination;
try {
  function verify(db) {
    if (db.prepare("PRAGMA integrity_check").get().integrity_check !== "ok" ||
        db.prepare("PRAGMA foreign_key_check").all().length) throw Error("SQLite integrity check failed");
  }
  sourceDb.exec("BEGIN");
  verify(sourceDb);
  process.env.TOBBEE_DB_PATH=join(tmp,"database.sqlite");
  destination=getSqlite();
  destination.exec("BEGIN IMMEDIATE");
  const counts={};
  try {
    for (const [table,columns] of Object.entries(tables)) {
      const actual=sourceDb.prepare("PRAGMA table_info("+table+")").all().map(row=>row.name);
      if (columns.some(col=>!actual.includes(col))) throw Error("Unexpected source schema for "+table);
      // Refuse to silently discard user columns introduced by a different version.
      if (actual.some(col=>!columns.includes(col))) throw Error("Unrecognized source columns in "+table);
      const csv=columns.map(c=>'"'+c+'"').join(",");
      const insert=destination.prepare("INSERT INTO "+table+"("+csv+") VALUES("+columns.map(()=>"?").join(",")+")");
      let count=0;
      for(const row of sourceDb.prepare("SELECT "+csv+" FROM "+table).iterate()) {
        insert.run(...columns.map(c=>row[c])); count++;
      }
      if(destination.prepare("SELECT COUNT(*) AS n FROM "+table).get().n!==count) throw Error("Row count mismatch");
      counts[table]=count;
    }
    destination.exec("COMMIT");
  } catch(e) { destination.exec("ROLLBACK"); throw e; }
  verify(destination);
  destination.exec("PRAGMA wal_checkpoint(TRUNCATE)");
  destination.close(); destination=undefined;
  const file=join(tmp,"database.sqlite");
  chmodSync(file,0o600);
  linkSync(file,target); // Atomic, refuses overwrite even if another process created target.
  console.log(JSON.stringify({imported:counts,integrity:"ok"}));
} finally {
  destination?.close();
  sourceDb.close();
  rmSync(tmp,{recursive:true,force:true});
}
