import { backup, DatabaseSync } from "node:sqlite";
import { mkdirSync, chmodSync, mkdtempSync, copyFileSync, existsSync, statSync, rmSync, renameSync, realpathSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve, relative, isAbsolute } from "node:path";
import { createHash, createDecipheriv } from "node:crypto";
import { homedir } from "node:os";
import { getSqlite, databasePath } from "../db/sqlite.ts";
process.umask(0o077);
if(!existsSync(databasePath()))throw Error("Live database missing; refusing to create empty backup");
const folder=resolve(process.env.TOBBEE_BACKUP_DIR||join(homedir(),"backups"));
mkdirSync(folder,{recursive:true,mode:0o700});
const rel=relative(realpathSync(process.cwd()),realpathSync(folder));
if(!rel.startsWith("..")&&!isAbsolute(rel))throw Error("Backup directory must be outside project");
const stage=mkdtempSync(join(folder,".native-"));
const target=join(folder,"native-"+new Date().toISOString().replace(/[:.]/g,"-")+"-"+stage.split("-").at(-1));
let db;
try {
  db=getSqlite();
  const snapshot=join(stage,"tobbee.sqlite");
  await backup(db,snapshot);
  chmodSync(snapshot,0o600);
  const check=new DatabaseSync(snapshot,{readOnly:true});
  try {
    if(check.prepare("PRAGMA integrity_check").get().integrity_check!=="ok"||check.prepare("PRAGMA foreign_key_check").all().length) throw Error("Backup integrity failed");
    const hasKeys=check.prepare("SELECT COUNT(*) n FROM developer_games").get().n>0;
    const vault=resolve(process.env.TOBBEE_VAULT_FILE||databasePath()+".vault");
    if(hasKeys||existsSync(vault)){
      if(statSync(vault).size!==32)throw Error("Vault missing or invalid");
      copyFileSync(vault,join(stage,"tobbee.vault"));chmodSync(join(stage,"tobbee.vault"),0o600);
      const key=readFileSync(join(stage,"tobbee.vault"));
      // Authenticate every encrypted record without printing or persisting plaintext.
      for(const row of check.prepare("SELECT id,sealed FROM developer_games").iterate()){
        const b=Buffer.from(row.sealed,"base64"), d=createDecipheriv("aes-256-gcm",key,b.subarray(0,12));
        d.setAAD(Buffer.from(row.id));d.setAuthTag(b.subarray(12,28));
        d.update(b.subarray(28));d.final();
      }
    }
  }finally{check.close()}
  const files=["tobbee.sqlite",...(existsSync(join(stage,"tobbee.vault"))?["tobbee.vault"]:[])];
  writeFileSync(join(stage,"SHA256SUMS"),files.map(name=>createHash("sha256").update(readFileSync(join(stage,name))).digest("hex")+"  "+name).join("\n")+"\n",{mode:0o600});
  // Private checked backup directory; never publish its contents.
  renameSync(stage,target);
  console.log("Verified backup:",target);
} finally {db?.close();if(existsSync(stage))rmSync(stage,{recursive:true,force:true})}
