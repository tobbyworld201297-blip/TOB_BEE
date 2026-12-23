"use client";
import {useEffect,useRef,useState} from "react";
type Player={setVolume:(n:number)=>void,unMute:()=>void,playVideo:()=>void,pauseVideo:()=>void,getCurrentTime:()=>number,getDuration:()=>number,destroy:()=>void};
type Event={data:number,target:Player};
type Factory=new(el:HTMLIFrameElement,options:{events:{onReady:(e:Event)=>void,onStateChange:(e:Event)=>void,onError:()=>void}})=>Player;
type Host=Window&{YT?:{Player:Factory},onYouTubeIframeAPIReady?:()=>void};
let ready:Promise<Factory>|undefined;
function loadAPI(){
 const w=window as Host;
 if(w.YT?.Player)return Promise.resolve(w.YT.Player);
 if(!ready)ready=new Promise<Factory>((resolve,reject)=>{
  const prior=w.onYouTubeIframeAPIReady;
  w.onYouTubeIframeAPIReady=()=>{if(w.YT?.Player)resolve(w.YT.Player);prior?.()};
  const script=document.createElement("script");
  script.src="https://www.youtube.com/iframe_api";script.async=true;
  script.onerror=()=>{ready=undefined;reject(Error("YouTube API unavailable"))};
  document.head.appendChild(script);
 });
 return ready;
}
export function clock(n:number){
 return [Math.floor(n/3600),Math.floor(n/60)%60,n%60].slice(n>=3600?0:1).map(x=>String(Math.floor(x)).padStart(2,"0")).join(":");
}
export function position(src:string){
 if(!src||src.includes("/videoseries")||src.includes("&list="))return 0;
 try{const sec=Number(localStorage.getItem("bee.pos."+src));return Number.isSafeInteger(sec)&&sec>0&&sec<864000?sec:0}catch{return 0}
}
export type Controls={volume:(n:number)=>void,toggle:()=>void}
export function PlayerScreen({src,title,restart,onEnd,onFail,onChange,controls,volume}:{controls:{current:Controls|null},volume:number,src:string,title:string,restart:boolean,onEnd:()=>void,onFail:()=>void,onChange:(v:boolean)=>void}){
 const vol=useRef(volume);
 useEffect(()=>{vol.current=volume},[volume]);
 const frame=useRef<HTMLIFrameElement>(null);
 const handlers=useRef({onEnd,onFail,onChange});
 useEffect(()=>{handlers.current={onEnd,onFail,onChange}},[onEnd,onFail,onChange]);
 const [url]=useState(()=>{
   const u=new URL(src);
   u.searchParams.set("fs","0");u.searchParams.set("enablejsapi","1");u.searchParams.set("origin",location.origin);
   const from=restart?0:position(src);
   if(from)u.searchParams.set("start",String(from));
   return u.href
 });
 useEffect(()=>{
   let active=true,started=false,finished=false,player:Player|undefined;
   const node=frame.current!;
   function persist(){
    if(!started||finished||!player||src.includes("/videoseries")||src.includes("&list="))return;
    try{
     const sec=Math.floor(player.getCurrentTime()),length=player.getDuration();
     if(!Number.isFinite(sec)||!length)return;
     if(sec<5||length-sec<8)localStorage.removeItem("bee.pos."+src);
     else localStorage.setItem("bee.pos."+src,String(sec));
    }catch{}
   }
   loadAPI().then(YT=>{
    if(!active)return;
    let playing=false
    player=new YT(node,{events:{
     onReady:({target})=>{
       if(!active)return
       controls.current={
         volume:n=>{target.setVolume(n);if(n>0)target.unMute()},
         toggle:()=>playing?target.pauseVideo():target.playVideo()
       }
       target.setVolume(vol.current)
     },
     onStateChange:({data})=>{
       if(!active)return;
       playing=data===1;if(playing)started=true;
       handlers.current.onChange(data===1);
       if(data===2)persist();
       if(data===0&&!finished&&!src.includes("list=")){
        finished=true;try{localStorage.removeItem("bee.pos."+src)}catch{}
        handlers.current.onEnd();
       }
       if(data===1)finished=false;
     },
     onError:()=>{if(active)handlers.current.onFail()}
    }});
   }).catch(()=>{/* Native iframe controls still work without the JS API. */});
   const timer=setInterval(persist,4000);
   window.addEventListener("pagehide",persist);
   return ()=>{active=false;controls.current=null;persist();clearInterval(timer);window.removeEventListener("pagehide",persist);try{player?.destroy()}catch{}};
 },[src]);
 return <iframe ref={frame} src={url} title={title} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin"/>;
}
