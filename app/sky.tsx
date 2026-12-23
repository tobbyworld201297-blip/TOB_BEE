"use client"
import {useEffect,useRef} from 'react'
export function Sky({motion}:{motion:boolean}){
 const root=useRef<HTMLDivElement>(null)
 useEffect(()=>{
  const layers=Array.from(root.current!.children) as HTMLDivElement[]
  if(!motion){layers.forEach(el=>el.style.transform="");return}
  let raf=0,x=0,y=0
  function draw(){
    raf=0
    layers.forEach((el,i)=>{
      const h=el.offsetHeight/2
      const offset=h?(scrollY*[.13,.35,.66][i])%h:0
      el.style.transform="translate3d("+(-x*(i+1))+"px,"+(-offset-y*(i+1))+"px,0)"
    })
  }
  function scroll(){if(!raf)raf=requestAnimationFrame(draw)}
  function mouse(e:PointerEvent){if(e.pointerType==="mouse"){x=11*(e.clientX/innerWidth-.5);y=11*(e.clientY/innerHeight-.5);scroll()}}
  draw();window.addEventListener("scroll",scroll,{passive:true});window.addEventListener("resize",scroll);window.addEventListener("pointermove",mouse)
  return ()=>{cancelAnimationFrame(raf);window.removeEventListener("scroll",scroll);window.removeEventListener("resize",scroll);window.removeEventListener("pointermove",mouse)}
 },[motion])
 return <div className="constellation" aria-hidden="true" ref={root}>{[0,1,2].map(i=><div key={i}>{[0,1].map(n=><div key={n}>{Array.from({length:[116,51,23][i]},(_,j)=>{
  const seed=(j+1)*(i+49)
  return <i key={j} style={{left:((Math.sin(seed*73.31)+1)*733%100)+"%",top:((Math.cos(seed*4.15)+1)*863%100)+"%",animationDelay:-(j%7)+"s",color:["#feaf46","#ffd582","#e9acff","#ffd7a3"][j%4]}}/>
 })}</div>)}</div>)}</div>
}
