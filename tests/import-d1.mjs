import {DatabaseSync} from "node:sqlite";
import {mkdtempSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync} from "node:child_process";
import assert from "node:assert/strict";
const folder=mkdtempSync(join(tmpdir(),"tobbee-import-test-"));
try {
  const src=join(folder,"source.sqlite"),dst=join(folder,"native.sqlite");
  const db=new DatabaseSync(src);
  for(const name of ["0000_dusty_wolfsbane","0001_soft_reavers","0002_free_karnak"]) db.exec(readFileSync("drizzle/"+name+".sql","utf8"));
  db.exec("INSERT INTO hub VALUES(1,'old-owner','{}',12); INSERT INTO ideas VALUES('a','game','game','old-user',1); INSERT INTO likes VALUES('a','old-user'); INSERT INTO votes VALUES('poll','old-user',0); INSERT INTO game_catalog VALUES('game','game','{}',1)");
  db.close();
  const original=readFileSync(src);
  const run=()=>spawnSync(process.execPath,["scripts/import-d1.mjs",src,dst],{encoding:"utf8"});
  const result=run(); assert.equal(result.status,0,result.stderr);
  assert.deepEqual(readFileSync(src),original);
  const d=new DatabaseSync(dst);
  assert.equal(d.prepare("SELECT rev FROM hub").get().rev,12);
  assert.equal(d.prepare("SELECT author FROM ideas").get().author,"old-user");
  assert.equal(d.prepare("SELECT count(*) n FROM likes").get().n,1);
  assert.equal(d.prepare("SELECT count(*) n FROM votes").get().n,1);
  assert.equal(d.prepare("SELECT count(*) n FROM game_catalog").get().n,1);
  assert.equal(d.prepare("SELECT count(*) n FROM twitch_sessions").get().n,0);
  assert.equal(d.prepare("PRAGMA integrity_check").get().integrity_check,"ok");
  d.close();
  assert.notEqual(run().status,0);
  console.log("PASS import: all five tables, source untouched, new schema, refuses overwrite");
} finally {rmSync(folder,{recursive:true,force:true});}
