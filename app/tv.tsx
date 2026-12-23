"use client";
import {useEffect,useRef,useState} from "react";
import {Power,Play,X,ExternalLink,Images,Heart,Library,Search,Tv,RotateCcw,ChevronLeft,ChevronRight} from "lucide-react";
import {embed,Station,Tape,tapeInfo} from "./recordings";
import {type Controls,PlayerScreen,position,clock} from "./player";
import "./tv.css";
import "./studio.css";
import {Room,type Transport} from "./room";

export type Tune={name:string,index:number,id?:string,url?:string};
type Props={stations:Station[],start?:Tune,close?:()=>void,current?:string,archive?:boolean,blocked?:boolean};
const keyOf=(s:Station)=>s.game?.id??"yt:"+s.name;
const pad=(n:number)=>String(n).padStart(2,"0");
export const recordingLabel=(n:number)=>n%10===1&&n%100!==11?"запись":n%10>=2&&n%10<=4&&(n%100<12||n%100>14)?"записи":"записей";
const poster=(s:Station)=>s.cover.replace(/^\/g(\d)\.webp$/,"/art/$1-0.jpg")||s.shots[0]||"/bee-studio.png";
function thumbnail(t?:Tape){
 const id=embed(t?.url||"").match(/embed\/([\w-]{11})\?/)?.[1];
 return id?"https://i.ytimg.com/vi/"+id+"/hqdefault.jpg":"";
}
function Still({s,t,hero=false,index=0}:{s:Station,t?:Tape,hero?:boolean,index?:number}){
 const backup=t&&!hero&&s.shots.length?s.shots[Math.max(0,s.tapes.indexOf(t))%s.shots.length]:poster(s);
 const src=(!t?s.shots[index]:hero&&s.cover?backup:thumbnail(t))||backup;
 return <img draggable={false} key={src} src={src} alt="" loading={hero?"eager":"lazy"} onError={e=>{
  const el=e.currentTarget;
  if(el.getAttribute("src")==="/bee-studio.png")return;
  if(el.src.includes("/hqdefault.jpg")){el.src=el.src.replace("hqdefault","mqdefault");return}
  el.src=el.getAttribute("src")===backup?"/bee-studio.png":backup;
 }}/>;
}
function read(key:string){try{return localStorage.getItem("bee.tv."+key)||""}catch{return ""}}
function write(key:string,value:string){try{localStorage.setItem("bee.tv."+key,value)}catch{}}

export function TV(props:Props){
 if(!props.stations.length)return <div className="tvEmpty">Пока нет игр и записей.</div>;
 return <Deck {...props}/>;
}
function Deck({stations,start,current,close,archive,blocked}:Props){
 const controls=useRef<Controls|null>(null)
 const [volume,setVolume]=useState(65)
 // Synchronize persisted settings or imperative playback state with React.
 // eslint-disable-next-line react-hooks/set-state-in-effect
 useEffect(()=>{const v=read("volume");if(v&&Number(v)>=0&&Number(v)<=100)setVolume(Number(v))},[])
 const dialog=useRef<HTMLDialogElement>(null), screen=useRef<HTMLDivElement>(null);
 const [selected,select]=useState(start),[off,power]=useState(false),[playing,play]=useState(!!start);
 const [query,search]=useState(""),[recent,remember]=useState("");
 const [failed,fail]=useState(""),[running,spin]=useState(false),[restart,fromStart]=useState(false);
 const [autonext,auto]=useState(false),[mounted,mount]=useState(false);
 // Synchronize persisted settings or imperative playback state with React.
 // eslint-disable-next-line react-hooks/set-state-in-effect
 useEffect(()=>{mount(true);auto(read("autonext")!=="off")},[]);
 const [category,choose]=useState<string|null>(null);
 const [picker,showPicker]=useState(false);
 const transport=useRef<Transport>(null),rail=useRef<HTMLDivElement>(null);
 const channels=stations.filter(s=>s.tapes.length);
 const s=stations.find(a=>selected?.id?keyOf(a)===selected.id:a.name===selected?.name)
   ||channels.find(a=>a.name===current)||channels[0]||stations[0];
 const count=s.tapes.length||s.shots.length||1;
 const pinned=selected?.url?s.tapes.findIndex(x=>x.url===selected.url):-1;
 const index=pinned>=0?pinned:Math.min(count-1,Math.max(0,selected?.index||0));
 const tape=s.tapes[index],src=tape?.external?"":embed(tape?.url||"");
 const all=channels.flatMap(st=>st.tapes.map((t,i)=>({st,t,i})));
 const last=all.find(x=>x.t.url===recent);
 const term=query.trim().toLowerCase();
 const group=category===null?(tape?keyOf(s):""):category;
 const matches=all.filter(({st,t})=>(st.name+" "+t.title+" "+tapeInfo(t)).toLowerCase().includes(term));
 const visible=matches.filter(({st})=>!group||group===keyOf(st));
 const focus=channels.find(st=>keyOf(st)===group);
 function browse(id:string){
   const target=channels.find(a=>keyOf(a)===id)
   if(!canPlay&&target&&!term)tune(target,0,false)
   choose(id);

 }
 function load(){
   remember(read("recent"));
 }
 useEffect(()=>{
 // Synchronize persisted settings or imperative playback state with React.
 // eslint-disable-next-line react-hooks/set-state-in-effect
   load();window.addEventListener("bee-tv",load);window.addEventListener("storage",load);
   return ()=>{window.removeEventListener("bee-tv",load);window.removeEventListener("storage",load)};
 },[]);
 useEffect(()=>{const el=dialog.current;if(el){el.showModal();return ()=>el.close()}},[]);
 // Synchronize persisted settings or imperative playback state with React.
 // eslint-disable-next-line react-hooks/set-state-in-effect
 useEffect(()=>{if(blocked){play(false)}},[blocked]);
 useEffect(()=>{
   if(!playing||off||!src||blocked)return;
 // Synchronize persisted settings or imperative playback state with React.
 // eslint-disable-next-line react-hooks/set-state-in-effect
   select({name:s.name,id:keyOf(s),index,url:tape.url});
   write("recent",tape.url);remember(tape.url);window.dispatchEvent(new Event("bee-tv"));
 },[playing,off,src,tape?.url,blocked]);
 function tune(st:Station,i=0,run=playing){
   const next=st.tapes[i];

   showPicker(false);if(archive&&!term&&category!=="")choose(next?keyOf(st):"");
   fail("");spin(false);fromStart(false);power(false);select({name:st.name,id:keyOf(st),index:i,url:next?.url});play(run&&!next?.external&&!!embed(next?.url||""));
 }
 function tag(st:Station,t:Tape,i:number){
   return {key:keyOf(st)+"|"+t.url,url:t.url,game:st.name,no:pad(i+1),title:t.title,cover:thumbnail(t),fallback:poster(st),meta:[tapeInfo(t),mounted&&position(embed(t.url))?"С "+clock(position(embed(t.url))):""].filter(Boolean).join(" · ")}
 }
 function jump(st:Station,i:number){
   const next=st.tapes[i];
   if(!next)return;
   if(next.external||!embed(next.url)){window.open(next.url,"_blank","noopener,noreferrer");return}
   const incoming=tag(st,next,i);
   if(canPlay&&currentLabel?.key===incoming.key)return;
   const machine=screen.current?.querySelector(".machine");
   if(transport.current)transport.current.exchange(canPlay?currentLabel:undefined,incoming,()=>tune(st,i,true));else tune(st,i,true)
 }
 function step(d:number){
   const n=index+d;
   if(!tape)tune(s,(n+count)%count);
   else if(s.tapes[n])jump(s,n)
 }
 function shuffle(){
   const pool=all.filter(x=>x.t.url!==tape?.url&&!x.t.external&&embed(x.t.url));
   // Random selection is called only by a user interaction, not during render.
   // eslint-disable-next-line react-hooks/purity
   if(pool.length){const x=pool[Math.floor(Math.random()*pool.length)];jump(x.st,x.i)}
 }
 const ch=stations.indexOf(s);
 const canPlay=!!src&&playing&&!off&&!blocked;
 const [slow,setSlow]=useState(false),started=useRef(false);
 useEffect(()=>{
 // Synchronize persisted settings or imperative playback state with React.
 // eslint-disable-next-line react-hooks/set-state-in-effect
   started.current=false;setSlow(false);
   if(!canPlay)return;
   const timer=setTimeout(()=>{if(!started.current)setSlow(true)},18000);
   return ()=>clearTimeout(timer);
 },[canPlay,src,restart]);
 const saved=mounted?position(src):0;
 const title=tape?.title|| (s.shots.length?"Скриншоты игры":"Обложка игры");
 function eject(){
   if(!canPlay){if(tape)jump(s,index);return}
   transport.current?.exchange(currentLabel,undefined,()=>{play(false);spin(false)});
 }
 const currentLabel=tape?tag(s,tape,index):undefined;
 const labels=visible.map(({st,t,i})=>tag(st,t,i));
 const byKey=(key:string)=>all.find(({st,t})=>keyOf(st)+"|"+t.url===key);
 const reset=()=>{search("");choose("")};
 const board=<div className={"tvBoard"+(archive?" withGuide":"")}>
 <div className="tvUnit" ref={screen}>
 {archive&&<div className="vault">
 <header><div><h2>Видеотека</h2><small>{channels.length} игр · {all.length} {recordingLabel(all.length)}</small></div>
 <div className="finder"><label><Search/><input type="search" aria-label="Поиск по записям" placeholder="Игра, выпуск или дата" value={query} onChange={e=>{search(e.target.value);choose("")}}/></label>
</div></header>
 <div className="railWrap"><button aria-label="Игры слева" onClick={()=>rail.current?.scrollBy({left:-340,behavior:"smooth"})}><ChevronLeft/></button>
 <div className="gamesStrip" ref={rail}>
 <button onClick={()=>browse("")} aria-pressed={!group}>{"Все записи"} <b>{matches.length}</b></button>
 {channels.map(st=>{
   const n=matches.filter(x=>x.st===st).length;
   return n?<button key={keyOf(st)} onClick={()=>browse(keyOf(st))} aria-pressed={group===keyOf(st)}><Still s={st} t={st.tapes[0]}/>{st.name}<b>{n}</b></button>:null
 })}</div>
 <button aria-label="Игры справа" onClick={()=>rail.current?.scrollBy({left:340,behavior:"smooth"})}><ChevronRight/></button></div>
 </div>}
 {!archive&&<div className="tvHead"><strong><Tv/> BEE TV</strong>
 {close?<button aria-label="Закрыть телевизор" onClick={close}><X/></button>:<a href="#archive">Все записи · {all.length}</a>}</div>}
 <Room ref={transport} volume={volume} sound={n=>{setVolume(n);write("volume",String(n));controls.current?.volume(n)}} togglePlayer={()=>{if(controls.current){controls.current.toggle();return true}return false}} labels={labels} current={currentLabel} loaded={canPlay?currentLabel:undefined} on={!off} library={!!archive} compact={!archive} playing={running&&canPlay} heading={focus?.name||("Все записи")}
 pick={key=>{const x=byKey(key);if(x)jump(x.st,x.i)}} eject={eject} previous={()=>step(-1)} next={()=>step(1)} power={()=>{power(!off);play(false);spin(false)}}
 canBack={count>1&&(!tape||index>0)} canNext={count>1&&(!tape||index<count-1)}
 shuffle={shuffle} more={all.some(x=>x.t.url!==tape?.url&&!x.t.external&&embed(x.t.url))} reset={reset} subtitle={off?"Телевизор выключен":title}
 extras={<div className="deckExtras">
 {last&&last.t.url!==tape?.url&&<button onClick={()=>jump(last.st,last.i)}><RotateCcw/>{position(embed(last.t.url))?"Продолжить":"Недавно"} · {last.st.name} №{last.i+1}</button>}
 {saved>0&&(!canPlay||!restart)&&<button onClick={()=>{fromStart(true);fail("");play(true)}}><RotateCcw/>С начала</button>}
 {s.tapes.length>1&&<button aria-pressed={autonext} title="После выпуска включать следующий по порядку" onClick={()=>{auto(!autonext);write("autonext",autonext?"off":"on")}}><i/>Автопереход</button>}
 </div>}>
 {off?<button className="tvBlack" onClick={()=>power(false)} aria-label="Включить телевизор"><Power/></button>:canPlay?
 <PlayerScreen controls={controls} volume={volume} key={src+String(restart)} src={src} title={s.name+" — "+title} restart={restart} onChange={v=>{spin(v);if(v){started.current=true;setSlow(false)}}}
 onEnd={()=>{spin(false);if(autonext&&s.tapes[index+1]&&!s.tapes[index+1].external&&embed(s.tapes[index+1].url))jump(s,index+1);else play(false)}}
 onFail={()=>{fail(src);play(false);spin(false)}}/>:
 <button className="tvPoster" aria-label={tape?(src?"Смотреть ":"Открыть ")+s.name+" — "+title:count>1?"Следующий скриншот":"Открыть изображение"} onClick={()=>{
 if(tape){if(src){jump(s,index)}else window.open(tape.url,"_blank","noopener,noreferrer")}
 else if(count>1)step(1);else window.open(s.shots[0]||poster(s),"_blank","noopener,noreferrer")
 }}>
 <Still s={s} t={tape} hero index={index}/>
 <span>CH {pad(ch+1)}</span>
 <i>{tape?src?<Play fill="currentColor"/>:<ExternalLink/>:<Images/>}</i>
 <b>{s.name}</b>{saved>0&&<em>Продолжить · {clock(saved)}</em>}</button>}
 </Room>
 {!archive&&<> <div className="tvKeys">
 <button className="channelKey" aria-expanded={picker} onClick={()=>showPicker(!picker)} title="Выбрать игру"><Library/><b>{s.name}</b></button>
 <span>{pad(index+1)}/{pad(count)}</span>
 </div>
 {picker&&<div className="stationPicker">
 {stations.map(st=><button key={keyOf(st)} aria-pressed={s===st} onClick={()=>{choose(null);search("");tune(st,0,false)}}>
 <Still s={st} t={st.tapes[0]}/><span>{st.name}<small>{st.tapes.length?st.tapes.length+" "+recordingLabel(st.tapes.length):"Галерея"}</small></span></button>)}</div>}
 </>}
 {canPlay&&slow&&!running&&<p className="tvError">Если видео не запускается, <a href={tape.url} target="_blank" rel="noreferrer" style={{textDecoration:"underline"}}>открой выпуск на YouTube</a>.</p>}
 {failed&&failed===src&&<p className="tvError" role="alert">Плеер не открыл запись. Попробуй ссылку YouTube под экраном.</p>}
 </div>
 </div>;
 return close?<dialog className="tvDialog" aria-label="BEE TV" ref={dialog} onCancel={close} onClick={e=>{if(e.target===dialog.current)close()}}>{board}</dialog>:board;
}
