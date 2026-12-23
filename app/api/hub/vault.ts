import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {dirname,resolve} from 'node:path'
import {randomBytes,createCipheriv,createDecipheriv} from 'node:crypto'
import {databasePath,getSqlite} from '../../../db/sqlite'
function master(create=false){
 const path=resolve(process.env.TOBBEE_VAULT_FILE||databasePath()+'.vault')
 if(create&&!getSqlite().prepare("SELECT id FROM developer_games LIMIT 1").get()){
  mkdirSync(dirname(path),{recursive:true,mode:0o700})
  try{writeFileSync(path,randomBytes(32),{flag:'wx',mode:0o600})}
  catch(e:unknown){if(!(e instanceof Error && 'code' in e && e.code==='EEXIST'))throw e}
 }
 return readFileSync(path)
}
export function seal(id:string,secret:string){
 const iv=randomBytes(12), cipher=createCipheriv('aes-256-gcm',master(true),iv)
 cipher.setAAD(Buffer.from(id))
 const encrypted=Buffer.concat([cipher.update(secret,'utf8'),cipher.final()])
 return Buffer.concat([iv,cipher.getAuthTag(),encrypted]).toString('base64')
}
export function reveal(id:string,data:string){
 const b=Buffer.from(data,'base64'),d=createDecipheriv('aes-256-gcm',master(),b.subarray(0,12))
 d.setAAD(Buffer.from(id));d.setAuthTag(b.subarray(12,28))
 return Buffer.concat([d.update(b.subarray(28)),d.final()]).toString('utf8')
}
