// Compact fallback index of application IDs and titles from SteamSpy and Steam featured categories.
import names from "./steam-index.json"
import stock from "./api/catalog/stock.json"
export type Match={store:string,id:string,name:string,cover:string,year?:string,description?:string,genre?:string,shots?:string[],saved?:boolean}
const normalize=(q:string)=>q.toLowerCase().replace(/[™®©]/g,"").replace(/[^а-яёa-z0-9]+/gi," ").trim()
const aliases:Record<string,string>={"кс":"counter strike","кс 2":"counter strike 2","контр страйк":"counter strike","дота":"dota","гта":"grand theft auto","гта 5":"grand theft auto v","ведьмак":"the witcher","ведьмак 3":"the witcher 3","киберпанк":"cyberpunk","элден ринг":"elden ring","холлоу найт":"hollow knight","скайрим":"skyrim","раст":"rust","террария":"terraria","балдурс гейт":"baldur's gate","сталкер":"s.t.a.l.k.e.r.","арк рейдерс":"arc raiders","портал":"portal","дум":"doom","диско элизиум":"disco elysium","фоллаут":"fallout","хейдес":"hades","варфрейм":"warframe","майнкрафт":"minecraft","клаб":"club","кс го":"counter strike","рдр 2":"red dead redemption 2","дарк соулс":"dark souls","старди вэлли":"stardew valley","гта 4":"grand theft auto iv","гта 6":"grand theft auto vi"}
export function queryFor(s:string){
 const key=normalize(s)
 const alias=Object.keys(aliases).sort((a,b)=>b.length-a.length).find(a=>key===a||key.startsWith(a+" "))
 return alias?aliases[alias]+key.slice(alias.length):s.trim()
}
export function appID(s:string){return s.trim().match(/^(?:https?:\/\/(?:store\.)?steampowered\.com\/app\/|steam:\/\/run\/)(\d{1,10})(?:[/?#]|$)/i)?.[1]||s.trim().match(/^\d{2,10}$/)?.[0]}
const games=Object.entries(names).map(([id,name])=>({id,name,store:"Steam",cover:"https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/"+id+"/header.jpg"}))
export function localMatches(q:string):Match[]{
 const id=appID(q),term=normalize(queryFor(q))
 if(!term)return []
 return combine(q,[...stock.map(g=>({...g,saved:true})),...games].filter(g=>id===g.id||normalize(g.name).includes(term)))
}
export function combine(q:string,items:Match[]){
 const m=new Map<string,Match>(),key=normalize(queryFor(q)),id=appID(q)
 const rank=(g:Match)=>id===g.id?4:normalize(g.name)===key?3:normalize(g.name).startsWith(key+" ")?2:normalize(g.name).startsWith(key)?1:0
 for(const g of items){const k=g.store+g.id;if(!m.has(k))m.set(k,g)}
 return [...m.values()].sort((a,b)=>rank(b)-rank(a)).slice(0,18)
}

// Deferred until the first lookup, never on the collection or video route.
let catalog:Promise<{lines:string[],keys:string[]}>|undefined
const genres:Record<string,string>={Action:"Экшен",Adventure:"Приключения",Simulation:"Симулятор",Strategy:"Стратегия",Casual:"Казуальная",Indie:"Инди",Sports:"Спорт",Racing:"Гонки", "Free To Play":"Бесплатная игра"}
export async function archiveMatches(term:string):Promise<Match[]>{
 if(typeof DecompressionStream==="undefined")return []
 const id=appID(term),q=normalize(queryFor(term))
 if(!q)return []
 catalog??=fetch("/steam-catalog.bin",{cache:"force-cache"}).then(async r=>{
   if(!r.ok||!r.body)throw Error()
   const text=await new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).text()
   const lines=text.trim().split("\n")
   return {lines,keys:lines.map(s=>normalize(s.slice(s.indexOf("\t")+1,s.indexOf("\t",s.indexOf("\t")+1))))}
 }).catch(e=>{catalog=undefined;throw e})
 const {lines,keys}=await catalog
 const exact:number[]=[],starts:number[]=[],rest:number[]=[]
 for(let i=0;i<keys.length;i++){
   if(id&&lines[i].startsWith(id+"\t")){exact.unshift(i);continue}
   const at=keys[i].indexOf(q)
   if(at<0)continue
   if(keys[i]===q)exact.push(i)
   else if(!at&&starts.length<18)starts.push(i)
   else if(rest.length<18)rest.push(i)
 }
 return [...new Set([...exact,...starts,...rest])].slice(0,18).map(i=>{
   const [id,name,year,genre,hash]=lines[i].split("\t")
   return {id,name,year,genre:genres[genre]||genre,store:"Steam",cover:"https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/"+id+"/"+(hash?hash+"/":"")+"header.jpg"}
 })
}
