"use client";
import {useEffect, useRef, useState} from "react";

export function HeroTV({manual,channel}:{manual:boolean;channel:string}) {
  const glass=useRef<HTMLDivElement>(null);
  const [parent,setParent]=useState("");
  const [signal,setSignal]=useState<{login:string;stamp:number}|null>(null);
  useEffect(()=>{
    const observer=new ResizeObserver(([entry])=>{
      const {width,height}=entry.contentRect;
      setParent(width>=400 && height>=300 ? location.hostname : "");
    });
    observer.observe(glass.current!);
    const ac=new AbortController();
    let busy=false;
    async function sync(){
      if(document.hidden||busy)return;
      busy=true;
      try{
        const res=await fetch("/api/live",{signal:ac.signal,cache:"no-store"});
        if(!res.ok)throw Error();
        const {live,login}=await res.json() as {live:boolean|null;login:string};
        if(!ac.signal.aborted)setSignal(live===null?null:{login:live?login:"",stamp:Date.now()});
      }catch{if(!ac.signal.aborted)setSignal(null)}
      finally{busy=false}
    }
    void sync();
    const timer=setInterval(sync,45000);
    document.addEventListener("visibilitychange",sync);
    return ()=>{
      observer.disconnect();ac.abort();clearInterval(timer);
      document.removeEventListener("visibilitychange",sync);
    };
  },[]);
  const fallback=channel.match(/^https:\/\/(?:www\.)?twitch\.tv\/([a-z0-9_]{1,25})\/?(?:[?#].*)?$/i)?.[1];
  const login=signal?.login ?? (manual?fallback||"tob_bee":"");
  const url="https://www.twitch.tv/"+login;
  return (
    <div className="walnut" data-live={!!login}>
      <div className="tubeGlass" ref={glass}>
        {login && parent ? (
          <iframe title="Прямой эфир TOB_BEE на Twitch" allow="autoplay; fullscreen" allowFullScreen
            src={"https://player.twitch.tv/?"+new URLSearchParams({channel:login,parent,autoplay:"true",muted:"true"})}/>
        ) : login ? (
          <a className="tubePreview" href={url} aria-label="Смотреть прямой эфир на Twitch"
             style={{backgroundImage:'url("https://static-cdn.jtvnw.net/previews-ttv/live_user_'+login+'-640x360.jpg?t='+(signal?.stamp||0)+'")'}}>
            <span>● В эфире</span>
          </a>
        ) : (
          <a className="pixelTV" href="#archive" aria-label="Офлайн. Открыть записи эфиров">
            <span className="dvdX"><span className="dvdY">TOB_BEE</span></span>
          </a>
        )}
      </div>
    </div>
  );
}
