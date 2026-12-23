import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { mkdirSync, existsSync, chmodSync, readdirSync, readFileSync } from "node:fs";
import { dirname, resolve, join } from "node:path";
import { homedir } from "node:os";

export function databasePath() {
  return resolve(process.env.TOBBEE_DB_PATH || join(homedir(), ".local/share/tobbee/tobbee.sqlite"));
}

let connection: DatabaseSync | undefined;
export function getSqlite(): DatabaseSync {
  if (connection) return connection;
  const path = databasePath();
  mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  const create = !existsSync(path);
  const db = new DatabaseSync(path);
  try {
    if (create) chmodSync(path, 0o600);
    db.exec("PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL;");
    db.exec("BEGIN IMMEDIATE");
    try {
      db.exec("CREATE TABLE IF NOT EXISTS _tobbee_migrations (name TEXT PRIMARY KEY NOT NULL)");
      const list = resolve(process.cwd(), "drizzle");
      const applied = db.prepare("SELECT name FROM _tobbee_migrations WHERE name=?");
      const record = db.prepare("INSERT INTO _tobbee_migrations VALUES (?)");
      for (const file of readdirSync(list).filter(f => /^\d{4}_.+\.sql$/.test(f)).sort()) {
        if (applied.get(file)) continue;
        db.exec(readFileSync(join(list, file), "utf8"));
        record.run(file);
      }
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  } catch (e) {
    db.close();
    throw e;
  }
  connection = db;
  return db;
}

// Preserve the previous D1 query API, but execute everything on local SQLite.
// Each batch is one synchronous, atomic transaction; no concurrent awaits inside it.
class BoundStatement {
  readonly sql: string;
  readonly params: SQLInputValue[];
  constructor(sql: string, params: SQLInputValue[] = []) {
    this.sql = sql;
    this.params = params;
  }
  bind(...params: SQLInputValue[]) { return new BoundStatement(this.sql, params); }
  first<T = Record<string, unknown>>(): T | null {
    return (getSqlite().prepare(this.sql).get(...this.params) as T | undefined) ?? null;
  }
  all<T = Record<string, unknown>>(): { results: T[] } {
    return { results: getSqlite().prepare(this.sql).all(...this.params) as T[] };
  }
  run() {
    return { meta: { changes: Number(getSqlite().prepare(this.sql).run(...this.params).changes) } };
  }
}

export const localDatabase = {
  prepare(sql: string) { return new BoundStatement(sql); },
  batch(statements: BoundStatement[]) {
    const db = getSqlite();
    db.exec("BEGIN IMMEDIATE");
    try {
      const results = statements.map(s => s.run());
      db.exec("COMMIT");
      return results;
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  },
};

export const env = {
  DB: localDatabase,
  get TWITCH_CLIENT_ID() { return process.env.TWITCH_CLIENT_ID?.trim(); },
  get TWITCH_CLIENT_SECRET() { return process.env.TWITCH_CLIENT_SECRET?.trim(); },
  get TWITCH_OWNER_ID() { return process.env.TWITCH_OWNER_ID?.trim(); },
  get TWITCH_REDIRECT_URI() { return process.env.TWITCH_REDIRECT_URI?.trim(); },
};
