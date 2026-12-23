import { backup, DatabaseSync } from "node:sqlite";
import { mkdirSync, chmodSync, mkdtempSync, copyFileSync, existsSync, statSync, rmSync, renameSync } from "node:fs";
import { join, resolve } from "node:path";
import { homedir } from "node:os";
import { getSqlite, databasePath } from "../db/sqlite.ts";
process.umask(0o077);
const folder=resolve(process.env.TOBBEE_BACKUP_DIR||join(homedir(),"backups"));
mkdirSync(folder,{recursive:true,mode:0o700});
const stage=mkdtempSync(join(folder,".native-"));
const target=join(folder,"native-"+new Date().toISOString().replace(/[:.]/g,"-")+"-"+stage.split("-").at(-1));
const db=getSqlite();
try {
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
    }
  }finally{check.close()}
  // Private checked backup directory; never publish its contents.
  renameSync(stage,target);
  console.log("Verified backup:",target);
} finally {db.close();if(existsSync(stage))rmSync(stage,{recursive:true,force:true})}
