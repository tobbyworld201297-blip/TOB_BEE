"use client";
import {useEffect,useRef} from "react";
import "./crt.css";

// An original pixel glove, with a striped cuff and four curled fingers.
const pixels=[
".....##########.....",
"....#yyyyyyyyyy#....",
"....#bbbbbbbbbb#....",
"....#yyyyyyyyyy#....",
"....############....",
"...#wwwwwwwwwwww#...",
"..#wwwwwwwwwwwwww#..",
".#wwwwwwwwwwwwwwww#.",
"#wwwwwwhhhhhwwwwww#.",
"#www#########hwwww#.",
"#www#wwwwwwww#hwww#.",
"#hww#wwwwwwww#hwwh#.",
".#hh#hhhhhhh#hwwhh#.",
".#######b#######hh#.",
"..#www#www#www#www#.",
"..#www#www#www#www#.",
"..#hhh#hhh#hhh#hhh#.",
"...###.###.###.###.."
];
const palette:Record<string,string>={"#":"#1d1026",w:"#fff6dd",h:"#d3aab1",y:"#ffb715",b:"#47304b"};
const shadow=pixels.flatMap((line,y)=>[...line].map((c,x)=>c==="."?"":x+"em "+y+"em "+palette[c])).filter(Boolean).join(",");
export function Glove(){return <span className="crtGlove" aria-hidden="true"><i style={{boxShadow:shadow}}/></span>}

export function ScreenNoise(){
 const canvas=useRef<HTMLCanvasElement>(null);
 useEffect(()=>{
  const el=canvas.current!,ctx=el.getContext("2d");if(!ctx)return;
  const data=ctx.createImageData(el.width,el.height);
  const bytes=new Uint32Array(data.data.buffer);
  for(let n=0;n<bytes.length;n++){
   const v=Math.floor(Math.random()*256);
   bytes[n]=0xff000000|(v<<16)|(v<<8)|v;
  }
  ctx.putImageData(data,0,0);
 },[]);
 return <span className="crtFilm" aria-hidden="true"><canvas ref={canvas} width="400" height="230"/><i/></span>;
}

