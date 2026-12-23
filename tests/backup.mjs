import {DatabaseSync} from "node:sqlite";
import {mkdtempSync,readFileSync,rmSync,readdirSync,writeFileSync,existsSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync} from "node:child_process";
import {randomBytes,createCipheriv,createDecipheriv,createHash} from "node:crypto";
import assert from "node:assert/strict";
const dir=mkdtempSync(join(tmpdir(),"tobbee-backup-test-"));
try {
  const path=join(dir,"test.sqlite"), vault=path+".vault", folder=join(dir,"backups");
  const env={...process.env,TOBBEE_DB_PATH:path,TOBBEE_VAULT_FILE:vault,TOBBEE_BACKUP_DIR:folder};
  const run=()=>spawnSync(process.execPath,["scripts/backup-database.mjs"],{env,encoding:"utf8"});
  assert.notEqual(run().status,0); assert(!existsSync(path));
  let init=spawnSync(process.execPath,["scripts/check-database.mjs"],{env,encoding:"utf8"});
  assert.equal(init.status,0,init.stderr);
  const key=randomBytes(32), iv=randomBytes(12), c=createCipheriv("aes-256-gcm",key,iv);
  c.setAAD(Buffer.from("test-id"));
  const encrypted=Buffer.concat([c.update("DEMO KEY"),c.final()]);
  const sealed=Buffer.concat([iv,c.getAuthTag(),encrypted]).toString("base64");
  writeFileSync(vault,key,{mode:0o600});
  const db=new DatabaseSync(path);
  db.prepare("INSERT INTO developer_games VALUES(?,?,?,?,?,?,?,?)").run("test-id","twitch:1","demo","test","{}","Steam",sealed,1);
  db.close();
  const result=run();assert.equal(result.status,0,result.stderr);
  const backupDir=join(folder,readdirSync(folder)[0]);
  for(const line of readFileSync(join(backupDir,"SHA256SUMS"),"utf8").trim().split("\n")){
    const [sha,name]=line.split("  ");
    assert.equal(createHash("sha256").update(readFileSync(join(backupDir,name))).digest("hex"),sha);
  }
  const recovered=new DatabaseSync(join(backupDir,"tobbee.sqlite"),{readOnly:true});
  const r=recovered.prepare("SELECT sealed FROM developer_games").get(); recovered.close();
  const b=Buffer.from(r.sealed,"base64"), d=createDecipheriv("aes-256-gcm",readFileSync(join(backupDir,"tobbee.vault")),b.subarray(0,12));
  d.setAAD(Buffer.from("test-id"));d.setAuthTag(b.subarray(12,28));
  assert.equal(Buffer.concat([d.update(b.subarray(28)),d.final()]).toString(),"DEMO KEY");
  writeFileSync(vault,randomBytes(32));
  assert.notEqual(run().status,0);
  assert.equal(readdirSync(folder).length,1);
  console.log("PASS backup: missing DB refused, validated copy + SHA256, recovered encrypted key, wrong vault refused");
}finally{rmSync(dir,{recursive:true,force:true})}
