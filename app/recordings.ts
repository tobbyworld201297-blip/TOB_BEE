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
 const start=/^\d+s?$/.test(begin)?'&start='+parseInt(begin):''
 if(id&&/^[\w-]{11}$/.test(id))return base+id+'?rel=0&autoplay=1'+start+(playlist?'&list='+playlist:'')
 if(playlist)return base+'videoseries?list='+playlist+'&autoplay=1'
 }catch{}
 return ''
}
export type Tape={url:string,title:string}
export type Station={name:string,cover:string,tapes:Tape[],shots:string[],game?:Game}
import library from './tapes.json'
const norm=(s:string)=>s.toLowerCase().replace(/[^a-z0-9а-яё]/gi,'')
export function stations(games:Game[],youtube:string){
 const result:Station[]=games.map(game=>{
 const tapes=(game.sessions||[]).filter(s=>s.video).sort((a,b)=>b.date.localeCompare(a.date)).map(s=>({url:s.video!,title:'Эфир · '+s.date.split('-').reverse().join('.')}))
 if(game.video)tapes.unshift({url:game.video,title:'Основная запись / плейлист'})
 return {game,name:game.name,cover:game.cover,shots:game.shots||[],tapes}
 })
 if(!youtube||youtube.toLowerCase().includes('@tob_bee-yt')||youtube.includes('UC3qFab4GFSiG45_UP8_RRFQ')){
 for(const [name,entries] of Object.entries(library)){
 let st=result.find(t=>norm(t.name)===norm(name))
 if(st?.game?.hideChannel)continue
 if(!st){st={name,cover:'',shots:[],tapes:[]};result.push(st)}
 for(const [id,title] of entries){
 if(!st.tapes.some(t=>embed(t.url).includes('/'+id+'?')))st.tapes.push({url:'https://www.youtube.com/watch?v='+id,title})
 }
 }
 }
 return result
}
