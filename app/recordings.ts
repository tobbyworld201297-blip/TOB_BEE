import type {Game} from './data'
export const channel='https://www.youtube.com/@TOB_BEE-yt'
export function embed(raw:string){
 try{
 const u=new URL(raw)
 if(u.protocol!=='https:')return ''
 const host=u.hostname.replace(/^(www|m|music)\./,'')
 if(!['youtube.com','youtu.be','youtube-nocookie.com'].includes(host))return ''
 const [,route,pathId]=u.pathname.split('/')
 const id=host==='youtu.be'?route:route==='watch'?u.searchParams.get('v'):['live','shorts','embed'].includes(route)?pathId:null
 const list=u.searchParams.get('list')
 const base='https://www.youtube-nocookie.com/embed/'
 const playlist=list&&/^[\w-]{10,100}$/.test(list)?list:''
 const begin=u.searchParams.get('t')||u.searchParams.get('start')||''
 const parts=/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/.exec(begin)
 const seconds=parts?Number(parts[1]||0)*3600+Number(parts[2]||0)*60+Number(parts[3]||0):0
 const start=Number.isSafeInteger(seconds)&&seconds>0?'&start='+seconds:''
 if(id&&/^[\w-]{11}$/.test(id))return base+id+'?rel=0&autoplay=1'+start+(playlist?'&list='+playlist:'')
 if(playlist)return base+'videoseries?list='+playlist+'&autoplay=1'
 }catch{}
 return ''
}
export type Broadcast={id:string,title:string,ended:string,minutes?:number,started?:string,external?:boolean}
export type Tape={url:string,title:string,external?:boolean,ended?:string,minutes?:number,started?:string}
export function tapeId(url:string){return embed(url).match(/embed\/([\w-]{11})\?/)?.[1]}
export function ownChannel(url:string){
 if(!url)return true
 try{const u=new URL(url);return /^(www\.|m\.)?youtube\.com$/.test(u.hostname)&&(/^\/@tob_bee-yt(?:\/|$)/i.test(u.pathname)||/^\/channel\/UC3qFab4GFSiG45_UP8_RRFQ(?:\/|$)/.test(u.pathname))}catch{return false}
}
export type Station={name:string,cover:string,tapes:Tape[],shots:string[],game?:Game}
import library from './tapes.json'
const norm=(s:string)=>s.toLowerCase().replace(/[^a-z0-9а-яё]/gi,'')
export function stations(games:Game[],youtube:string,feed:Broadcast[]=[]){
 const result:Station[]=games.map(game=>{
 const tapes:Tape[]=(game.sessions||[]).filter(s=>s.video).sort((a,b)=>a.date.localeCompare(b.date)).map(s=>({url:s.video!,started:s.date,minutes:s.minutes,title:'Эфир · '+s.date.split('-').reverse().join('.')}))
 if(game.video&&!tapes.some(t=>t.url===game.video))tapes.push({url:game.video,title:'Основная запись / плейлист'})
 return {game,name:game.name,cover:game.cover,shots:game.shots||[],tapes}
 })
 if(ownChannel(youtube)){
 for(const [name,entries] of Object.entries(library)){
 let st=result.find(t=>norm(t.name)===norm(name))
 if(st?.game?.hideChannel)continue
 if(!st){st={name,cover:'',shots:[],tapes:[]};result.push(st)}
 for(const [id,title] of entries){
 const match=st.tapes.find(t=>tapeId(t.url)===id)
 if(match)match.title=title
 else st.tapes.push({url:'https://www.youtube.com/watch?v='+id,title})
 }
 }
 const names=[...result].sort((a,b)=>norm(b.name).length-norm(a.name).length);
 const hidden=new Set(games.filter(g=>g.hideChannel).flatMap(g=>Object.entries(library).filter(([name])=>norm(name)===norm(g.name)).flatMap(([,items])=>items.map(([id])=>id))));
 for(const item of [...feed].reverse()){
   const existing=result.flatMap(st=>st.tapes).find(t=>tapeId(t.url)===item.id)
   if(existing){existing.started=item.started||existing.started;existing.minutes=item.minutes||existing.minutes;existing.ended=item.ended;existing.external=item.external;continue}
   if(hidden.has(item.id))continue
   const words=item.title.toLowerCase().split(/[^a-z0-9а-яё]+/i).filter(Boolean)
   let st=names.find(a=>{
    const target=norm(a.name)
    return target.length>1&&words.some((_,i)=>{let part="";for(let k=i;k<words.length&&part.length<target.length;k++)part+=words[k];return part===target})
   })
   if(st?.game?.hideChannel)continue
   if(!st){
     st=result.find(a=>!a.game&&a.name==="Другие эфиры")
     if(!st){st={name:"Другие эфиры",tapes:[],shots:[],cover:""};result.push(st)}
   }
   st.tapes.push({url:"https://www.youtube.com/watch?v="+item.id,title:item.title,external:item.external,ended:item.ended,started:item.started,minutes:item.minutes})
 }
 }
 for(const st of result){
   // The curated file is oldest first. Preserve its sequence even with partial dates.
   const ids=(Object.entries(library).find(([name])=>norm(name)===norm(st.name))?.[1]||[]).map(([id])=>id)
   const rank=(t:Tape)=>ids.indexOf(tapeId(t.url)||"")
   const series=st.tapes.filter(t=>rank(t)>=0).sort((a,b)=>rank(a)-rank(b))
   const others=st.tapes.filter(t=>rank(t)<0).sort((a,b)=>(stamp(a)||Infinity)-(stamp(b)||Infinity))
   // Merge dated sessions around known anchors. Undated standalone links go last.
   for(const t of others){
     const at=stamp(t)?series.findIndex(x=>stamp(x)>stamp(t)):-1
     series.splice(at<0?series.length:at,0,t)
   }
   st.tapes=series
 }
 return result
}

export function stamp(t:Tape){return Date.parse(t.started||t.ended||"")||0}
export function tapeInfo(t:Tape){
 const day=stamp(t)?new Date(stamp(t)).toLocaleDateString("ru-RU",{timeZone:"Europe/Moscow"}):""
 const m=t.minutes||0
 return [day,m>0?(m>=60?Math.floor(m/60)+" ч ":"")+(m%60?m%60+" мин":""):""].filter(Boolean).join(" · ").trim()
}
