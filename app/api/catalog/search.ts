import {steam,gog,details} from "./stores"
import {appID,queryFor,combine,localMatches,type Match} from "../../search-games"
const cache=new Map<string,{expires:number,items:Match[]}>()
export async function searchGames(q:string,store:string|null,extra:Match[]=[]){
 const term=queryFor(q),id=appID(q)
 const stores=store==="Steam"||store==="GOG"?[store]:["Steam","GOG"]
 async function run(source:string):Promise<Match[]>{
   const k=source+":"+term.toLowerCase(),saved=cache.get(k)
   if(saved&&saved.expires>Date.now())return saved.items
   let items:Match[]=[]
   if(source==="Steam"&&id){
     try{
      const entry=await details(id,source)
      if(entry.name)items=[{...entry,id,store:source,saved:true}]
     }catch{if(q.includes("/"))throw Error("Нет карточки")}
   }
   if(!items.length&&!q.includes("://"))items=source==="Steam"?await steam(term):await gog(term)
   if(items.length){
     if(cache.size>=240)cache.delete(cache.keys().next().value!)
     cache.set(k,{expires:Date.now()+300000,items})
   }
   return items
 }
 const settled=await Promise.allSettled(stores.map(run))
 const failed=settled.flatMap((s,i)=>s.status==="rejected"?[stores[i]]:[])
 return {items:combine(q,[...settled.flatMap(s=>s.status==="fulfilled"?s.value:[]),...extra,...localMatches(q)]),failed}
}
