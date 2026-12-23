"use client";
import {useEffect,useRef,useState,useImperativeHandle,forwardRef,type ReactNode} from "react";
import type {Label,createRoom,turntable} from "./room-engine";
import {SkipBack,SkipForward,Play,Pause,Shuffle,Maximize2,Minimize2,ExternalLink} from "lucide-react";
import {ScreenNoise,Glove} from "./crt";

import {Like} from "./yt-like";
import "./room.css";
type Engine=ReturnType<typeof createRoom>;
type Model=ReturnType<typeof turntable>;
type Props={volume:number,sound:(n:number)=>void,togglePlayer:()=>boolean,
 labels:Label[],current?:Label,loaded?:Label,on:boolean,children:ReactNode,
 pick:(key:string)=>void,eject:()=>void,previous:()=>void,next:()=>void,power:()=>void,
 canBack:boolean,canNext:boolean,
 heading:string,compact:boolean,library:boolean,playing:boolean,shuffle:()=>void,more:boolean,
 reset:()=>void,subtitle:string,extras:ReactNode
};
export type Transport={exchange:(out:Label|undefined,incoming:Label|undefined,done:()=>void)=>void};
export const Room=forwardRef<Transport,Props>(function Room(props,ref){
 const {labels,current,loaded,on,children,pick,eject,previous,next,power,canBack,canNext,heading,compact,library,playing,shuffle,more,reset,subtitle,extras}=props;
 const root=useRef<HTMLDivElement>(null),engine=useRef<Engine|null>(null),model=useRef<Model|null>(null);
 const [ready,set]=useState(false),[fallback,flat]=useState(false),[busy,lock]=useState(false);
 const [pending,cue]=useState<Label>();
 const [noise,snow]=useState(true),[hit,thump]=useState(false);
 const shelf=useRef<HTMLDivElement>(null)
 const job=useRef(0),frame=useRef(0),sequence=useRef(0)
 const [light,brightness]=useState(100),[feedback,flash]=useState("")
 const grip=useRef<{x:number,y:number,initial:number,drag:boolean}|null>(null)
 const expire=useRef(0)
 function message(text:string){
   flash(text);clearTimeout(expire.current);expire.current=window.setTimeout(()=>flash(""),1450)
 }
 useEffect(()=>{try{const n=Number(localStorage.getItem('bee.tv.light'));if(n>=50&&n<=150)brightness(n)}catch{}
 return ()=>clearTimeout(expire.current)},[])
 useEffect(()=>{if(ready)engine.current?.adjust(props.volume,light,on)},[ready,props.volume,light,on])

 const timers=useRef<number[]>([]);
 const ids=JSON.stringify(labels.map(l=>l.key));
 const index=new Map(labels.map(l=>[l.key,l]));
 useEffect(()=>{
   try{snow(localStorage.getItem('bee.tv.noise')!=='off')}catch{}
   let disposed=false;
   const node=root.current!,canvas=node.querySelector<HTMLCanvasElement>('.terminalCanvas')!;
   const lost=()=>{flat(true)};
   canvas.addEventListener("webglcontextlost",lost);
   import('./room-engine').then(mod=>{
     if(disposed)return;
     engine.current=mod.createRoom(canvas,node.querySelector('.terminalGlass')!,node.querySelector('.deckSlot')!,Array.from(node.querySelectorAll('.panelKey')));
     model.current=mod.turntable();set(true)
   }).catch(lost);
   return ()=>{disposed=true;sequence.current++;cancelAnimationFrame(job.current);cancelAnimationFrame(frame.current);
     timers.current.forEach(clearTimeout);canvas.removeEventListener('webglcontextlost',lost);model.current?.stop();engine.current?.stop()}
 },[]);
 useEffect(()=>{
   if(!ready||!shelf.current||compact)return;
   const list=shelf.current;
   let disposed=false;
   const cleaners:(()=>void)[]=[];
   const obs=new IntersectionObserver(records=>{for(const r of records){
     if(!r.isIntersecting)continue;
     const dst=r.target as HTMLCanvasElement,l=index.get(dst.dataset.key!);
     if(!l)continue;
     model.current?.render(dst,l);
     import("./room-engine").then(m=>{if(disposed)return;
       const cleanup=m.preload(l,()=>{if(!disposed)model.current?.render(dst,l)});
       if(cleanup)cleaners.push(cleanup)
     });
     obs.unobserve(dst)
   }},{root:list,rootMargin:"140px"});
   list.querySelectorAll("canvas").forEach(c=>obs.observe(c));
   return ()=>{disposed=true;obs.disconnect();cleaners.forEach(f=>f())}
 },[ready,ids,compact]);
 useEffect(()=>{if(shelf.current)shelf.current.scrollTop=0},[ids]);
 function knock(){
   if(hit||!on)return;thump(true);
   timers.current=[window.setTimeout(()=>{if(!minimal())engine.current?.knock();snow(!noise);try{localStorage.setItem('bee.tv.noise',noise?'off':'on')}catch{}},165),window.setTimeout(()=>thump(false),620)]
 }
 function animate(token:number,ms:number,draw:(u:number)=>void){
   return new Promise<void>(finish=>{
     const start=performance.now();
     function tick(now:number){
       if(token!==sequence.current)return finish();
       const u=Math.max(0,Math.min(1,(now-start)/ms));draw(u);
       if(u>=1)finish();else job.current=requestAnimationFrame(tick)
     }
     tick(start)
   })
 }
 useImperativeHandle(ref,()=>({exchange(out,incoming,done){
   const r=engine.current,token=++sequence.current;
   cancelAnimationFrame(job.current);
   if(!r||fallback||root.current?.closest(".quiet")||matchMedia("(prefers-reduced-motion: reduce)").matches||out?.key===incoming?.key){
     r?.idle();lock(false);done();return
   }
   cue(incoming||out);lock(true);
   async function run(){
    for(const direction of ["out","in"]){
      const reverse=direction==="out",l=reverse?out:incoming;
      if(!l||token!==sequence.current)continue;
      await animate(token,460,v=>r!.feed(reverse?1-v:v,l))
      if(token!==sequence.current)return
      r!.idle()
    }
    if(token===sequence.current){lock(false);done()}
   }
   void run()
 }}));

 const viewport=useRef<HTMLDivElement>(null),[full,setFull]=useState(false)
 const active=useRef(false)
 const minimal=()=>!!root.current?.closest(".quiet")||matchMedia("(prefers-reduced-motion: reduce)").matches
 useEffect(()=>{
   if(!playing||minimal()||!loaded||!shelf.current)return
   const c=Array.from(shelf.current.querySelectorAll("canvas")).find(v=>v.dataset.key===loaded.key)
   if(!c)return
   let elapsed=0
   const id=setInterval(()=>{
    if(document.hidden||!c.isConnected)return
    const r=c.getBoundingClientRect(),b=shelf.current!.getBoundingClientRect()
    if(r.bottom<b.top||r.top>b.bottom)return
    elapsed+=.112;model.current?.render(c,loaded,0,0,elapsed)
   },64)
   return ()=>clearInterval(id)
 },[playing,loaded?.key,ids,ready])
 useEffect(()=>{
  const area=viewport.current!,stage=area.querySelector<HTMLElement>(".machine")!
  let zoom=1,timer=0,drag=false,x=0,y=0
  const reset=()=>{clearTimeout(timer);timer=window.setTimeout(()=>{if(drag)return;zoom=1;area.style.setProperty("--zoom","1");engine.current?.center(minimal())},5000)}
  function wheel(e:WheelEvent){
   if(active.current||e.ctrlKey||!library||!e.deltaY)return
   e.preventDefault()
   zoom=Math.min(1.9,Math.max(.75,zoom*Math.exp(-.0016*e.deltaY*(e.deltaMode?18:1))))
   area.style.setProperty("--zoom",String(zoom));reset()
  }
  function down(e:PointerEvent){
   if(e.button!==1||active.current)return
   e.preventDefault();area.setPointerCapture(e.pointerId);drag=true;area.dataset.drag="true";x=e.clientX;y=e.clientY;clearTimeout(timer)
  }
  function move(e:PointerEvent){
   if(!drag)return
   engine.current?.orbit((e.clientX-x)*.009,(e.clientY-y)*.006);x=e.clientX;y=e.clientY
  }
  function up(){if(drag){drag=false;area.dataset.drag="false";reset()}}
  function change(){if(document.fullscreenElement!==area&&active.current)leave()}
  function key(e:KeyboardEvent){
   if(e.target===area&&!active.current){
    const dx=e.key==="ArrowLeft"?-1:e.key==="ArrowRight"?1:0
    const dy=e.key==="ArrowUp"?1:e.key==="ArrowDown"?-1:0
    if(dx||dy){e.preventDefault();engine.current?.orbit(dx*Math.PI/6,dy*.12);reset()}
    if(e.key==="Home"){e.preventDefault();engine.current?.center(minimal())}
   }
   if(e.key==="Escape"&&active.current){e.preventDefault();e.stopPropagation();leave()}}
  area.addEventListener("wheel",wheel,{passive:false});area.addEventListener("pointerdown",down,true)
  area.addEventListener("pointermove",move);area.addEventListener("lostpointercapture",up)
  document.addEventListener("fullscreenchange",change);document.addEventListener("keydown",key,true)
  return ()=>{clearTimeout(timer);area.removeEventListener("wheel",wheel);area.removeEventListener("pointerdown",down,true);area.removeEventListener("pointermove",move);area.removeEventListener("lostpointercapture",up);document.removeEventListener("fullscreenchange",change);document.removeEventListener("keydown",key,true)}
 },[library])
 function leave(){
   setFull(false);active.current=false;requestAnimationFrame(()=>engine.current?.center(true))
   if(document.fullscreenElement===viewport.current)void document.exitFullscreen().catch(()=>{})
   root.current?.querySelector<HTMLButtonElement>(".expandTV")?.focus({preventScroll:true})
 }
 function expand(){
   const area=viewport.current!,glass=area.querySelector<HTMLElement>(".terminalGlass")!,stage=area.querySelector<HTMLElement>(".machine")!
   engine.current?.center(true)
   const before=glass.getBoundingClientRect(),box=stage.getBoundingClientRect()
   active.current=true;glass.style.removeProperty("transform");setFull(true)
   const duration=minimal()?0:680
   const show=()=>{
    if(!active.current)return
    area.querySelector<HTMLButtonElement>(".exitTV")?.focus({preventScroll:true})
    const w=area.clientWidth,h=area.clientHeight
    const scale=Math.min(w/before.width,h/(before.width*9/16))
    const transform="translate("+(before.left+before.width/2-w/2)+"px,"+(before.top+before.height/2-h/2)+"px) scale("+before.width/w+","+before.height/h+")"
    glass.animate([{transform},{transform:"none"}],{duration,easing:"cubic-bezier(.45,.02,.18,1)"})
    const cv=stage.querySelector("canvas")!
    cv.animate([{transform:"translate("+box.left+"px,"+box.top+"px) scale("+box.width/w+","+box.height/h+")",opacity:1},{transform:"translate("+(w/2-(before.left+before.width/2-box.left)*scale)+"px,"+(h/2-(before.top+before.height/2-box.top)*scale)+"px) scale("+box.width*scale/w+","+box.height*scale/h+")",opacity:0}],{duration,easing:"cubic-bezier(.45,.02,.18,1)"})
   }
   if(area.requestFullscreen&&document.fullscreenEnabled)void area.requestFullscreen().then(show,()=>requestAnimationFrame(show))
   else requestAnimationFrame(show)
 }
 function start(){
   if(!current||busy)return
   engine.current?.press(2)
   if(loaded){if(!props.togglePlayer())message("Нажми Play на самом видео")}
   else pick(current.key)
 }
 function knob(i:number){
   const low=i?50:0,high=low+100,val=i?light:props.volume,title=i?"Яркость":"Громкость"
   function change(input:number){
     const n=Math.min(high,Math.max(low,Math.round(input)))
     if(i){brightness(n);try{localStorage.setItem("bee.tv.light",String(n))}catch{}}
     else props.sound(n)
     message(title+" · "+n+"%")
   }
   return <button key={title} role="slider" className="panelKey rotary" title={title+" · потяни вверх или вниз"} aria-label={title} aria-valuemin={low} aria-valuemax={high} aria-valuenow={val}
    onPointerDown={e=>{if(e.button!==0)return;e.currentTarget.setPointerCapture(e.pointerId);grip.current={x:e.clientX,y:e.clientY,initial:val,drag:false};message(title+" · "+val+"%")}}
    onPointerMove={e=>{const g=grip.current;if(!g||!e.currentTarget.hasPointerCapture(e.pointerId))return
      const delta=(g.y-e.clientY)+(e.clientX-g.x)
      if(Math.abs(delta)>3)g.drag=true
      if(g.drag)change(g.initial+delta*.72)
    }}
    onPointerUp={e=>{const g=grip.current;if(g&&!g.drag){const r=e.currentTarget.getBoundingClientRect();change(val+(e.clientY<r.top+r.height/2?5:-5))}grip.current=null}}
    onPointerCancel={()=>grip.current=null}
    onKeyDown={e=>{const values:Record<string,number>={ArrowUp:val+5,ArrowRight:val+5,ArrowDown:val-5,ArrowLeft:val-5,Home:low,End:high,Enter:i?100:val?0:65}
     if(e.key in values){change(values[e.key]);e.preventDefault()}}}>
    <svg className="dialGuide" viewBox="0 0 100 55" aria-hidden="true"><path d="M5 50a45 45 0 0 1 90 0M1 39l4 11 9-8m72 0 9 8 4-11"/></svg></button>
 }
 const display=busy?pending:current;
 return <div ref={root} className={"beeCinema"+(compact?" solo":"")} data-busy={busy} data-flat={fallback}>
 <div className="projection">
 <div className={"viewportTV"+(full?" immersive":"")} ref={viewport} tabIndex={0} role="group" aria-label="Ракурс телевизора. Стрелки поворачивают, Home возвращает вид спереди">
 <div className="woodFade" aria-hidden="true"><div className="woodRig"/></div>
 <div className="machine" data-hit={hit} data-noise={noise&&on}>
 <canvas className="terminalCanvas" aria-hidden="true"/>
 <div className="terminalGlass" style={{filter:"brightness("+light+"%)"}}>{children}{on&&!full&&<ScreenNoise/>}</div>
 <button className="deckSlot" disabled={busy} title={loaded?"Извлечь кассету":"Вставить кассету"} aria-label={loaded?"Извлечь кассету":"Вставить кассету"} onClick={()=>loaded?eject():current&&pick(current.key)}/>
 {knob(0)}{knob(1)}
 {[["Питание",power,false],["Извлечь",eject,!loaded],[playing?"Пауза":"Старт",start,!current]].map(([name,fn,disabled],i)=><button key={i} className="panelKey" disabled={busy||!!disabled} aria-label={String(name)+" на корпусе"} title={String(name)} onClick={()=>{engine.current?.press(i);(fn as ()=>void)()}}/>)}
 {feedback&&<output className="readout">{feedback}</output>}
 {hit&&<span className="crtStrike"><Glove/><i/><i/><i/></span>}
 </div>
 {full&&<button aria-label="Выйти из полноэкранного режима" className="exitTV" onClick={leave}><Minimize2/></button>}
 {library&&!full&&<small className="orbitHelp">Колесо · масштаб　 СКМ · поворот</small>}
 </div>
 <div className="transportBar">
 <button disabled={busy||!canBack} onClick={previous} title="Предыдущий выпуск" aria-label="Предыдущий выпуск"><SkipBack/></button>
 <button className="mainPlay" disabled={busy||!current} onClick={start} aria-label={playing?"Пауза":"Воспроизвести"}>{playing?<Pause/>:<Play/>}</button>
 <button disabled={busy||!canNext} onClick={next} title="Следующий выпуск" aria-label="Следующий выпуск"><SkipForward/></button>
 <button className="shake" aria-pressed={noise} title="Стукнуть по корпусу и переключить рябь" disabled={!on||busy} onClick={knock}><Glove/><span>Стукнуть</span></button>
 <button title="Случайная запись" aria-label="Случайная запись" disabled={busy||!more} onClick={shuffle}><Shuffle/></button>
 <button className="expandTV" title="На весь экран" aria-label="На весь экран" disabled={busy} onClick={expand}><Maximize2/></button>
 </div>
 <div className="playingLine" aria-live="polite"><div><small>{!on?"Выключен":busy?"Смена кассеты":playing?"Просмотр":loaded?"В плеере":"Выбрано"} {display&&" · "+display.game+" / "+display.no}</small><strong>{busy?pending?.title:subtitle}</strong></div>
 {current&&<Like url={current.url}/>}
 {current&&<a href={current.url} target="_blank" rel="noreferrer" aria-label="Источник записи"><ExternalLink/></a>}</div>
 {extras}
 </div>
 {library&&<section className="rack" hidden={compact}>
 <div className="rackHeading"><strong>{heading}</strong><span>{labels.length} VHS</span></div>
 <div ref={shelf} className="rackScroll">
 {labels.map(l=><div key={l.key} className="episodeRow" data-active={current?.key===l.key}>
 <button className="vhsGrab" aria-label={"Вставить "+l.game+" · "+l.title} disabled={busy}
 onClick={()=>pick(l.key)}>
 <canvas width="360" height="228" data-key={l.key}/>{fallback&&<img src={l.cover||l.fallback} alt=""/>}
</button>
 <button className="tapeTitle" onClick={()=>pick(l.key)} disabled={busy}><small>{l.no}　/　{l.game}</small><strong>{l.title}</strong>{l.meta&&<em>{l.meta}</em>}</button>
 <Like url={l.url}/>
 </div>)}
 {!labels.length&&<button className="resetRack" onClick={reset}>Записей нет · Сбросить фильтры</button>}
 </div>
 </section>}
 </div>
})
