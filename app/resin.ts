import * as T from "three"
import {RoundedBoxGeometry} from "three/examples/jsm/geometries/RoundedBoxGeometry.js"
import {software} from "./room-software"
// Single reusable mould, rendered only during entry and changes of pose.
function mould(outline:number[][]){
 const shape=new T.Shape(outline.map(([x,y])=>new T.Vector2(x-50,30-y)))
 const scene=new T.Scene(),body=new T.Group()
 scene.add(body);body.userData.dynamic=true
 function surface(geo:T.BufferGeometry,lum:number,x=0,y=0,z=0){
  const part=new T.Mesh(geo,new T.MeshStandardMaterial())
  part.position.set(x,y,z);part.userData.lum=lum;body.add(part);return part
 }
 for(const z of [-4.05,.42]){
  const geo=new T.ExtrudeGeometry(shape,{depth:3.62,bevelSize:.38,bevelThickness:.32,bevelSegments:1})
  surface(geo,z<0?.68:1,0,0,z)
 }
 surface(new T.ExtrudeGeometry(shape,{depth:.48,bevelEnabled:false}),.15,0,0,-.24)
 function ridge(w:number,h:number,d:number,x:number,y:number,z:number,k:number){
  surface(new RoundedBoxGeometry(w,h,d,1,.12),k,x,y,z)
 }
 ridge(90.4,39,.32,0,-1.7,4.42,.6)
 ridge(84,1.2,6.8,0,-29.9,0,.12)
 ridge(77,1.5,3.8,0,-30.45,0,.20)
 for(let i=0;i<36;i++){
  const contact=surface(new T.BoxGeometry(1.35,1.65,3.2),0,-36.75+i*2.1,-30.65,0)
  contact.userData.lum=0
 }
 const canvas=document.createElement('canvas'),renderer=software(canvas,116,76),cam=new T.OrthographicCamera()
 renderer.setSize(413,271,false)
 return (dst:HTMLCanvasElement,pose:DOMMatrix,w:number,color:string)=>{
   const base=new T.Color(color)
   for(const part of body.children as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>[]){
     if(!part.userData.lum)part.material.color.set('#e1af5b')
     else part.material.color.copy(base).multiplyScalar(part.userData.lum)
   }
   // Convert CSS pixels / downward Y to Three units. Perspective is applied per vertex.
   const local=new T.Matrix4().makeScale(100/w,-100/w,100/w)
   body.matrixAutoUpdate=false
   body.matrix.copy(local).multiply(new T.Matrix4().fromArray(pose.toFloat32Array())).multiply(local.clone().invert())
   renderer.render(scene,cam)
   const c=dst.getContext("2d")!;c.clearRect(0,0,dst.width,dst.height);c.drawImage(canvas,0,0)
   const lighting=c.createLinearGradient(60,0,250,360)
   lighting.addColorStop(0,"#fffee959");lighting.addColorStop(.43,"#fff5da04");lighting.addColorStop(.87,"#210d3248");lighting.addColorStop(1,"#1a0b2766")
   c.save();c.globalCompositeOperation="source-atop";c.fillStyle=lighting;c.fillRect(0,0,dst.width,dst.height);c.restore()
 }
}
let render:ReturnType<typeof mould>|undefined
export function resin(node:HTMLCanvasElement,outline:number[][]){
 const model=node.previousElementSibling as HTMLElement
 const W=164,H=112,P=8
 const pixel=document.createElement("canvas");pixel.width=W;pixel.height=H;pixel.className="pixelOutline";pixel.setAttribute("aria-hidden","true");node.after(pixel)
 const pc=pixel.getContext("2d")!;const mask=document.createElement("canvas");mask.width=W;mask.height=H;const mc=mask.getContext("2d")!
 render??=mould(outline)
 let raf=0,active=false,visible=false
 function draw(){
  raf=0
  if(!visible||!model.offsetWidth)return
  const css=getComputedStyle(model)
  const width=parseFloat(css.width)
  const pose=new DOMMatrix(css.transform)
  render!(node,pose,width,css.getPropertyValue('--resin').trim())
  // Specular foil band follows the actual tilt, never elapsed time.
  const shift=Math.max(-.55,Math.min(.55,pose.m13*1.35-pose.m23*.8))
  const slope=.48+pose.m23*.7
  const gold=[[255,183,21],[255,193,35],[255,207,65],[255,224,112],[255,241,172],[255,255,231]]
  
  mc.clearRect(0,0,W,H);mc.drawImage(node,P,P,W-2*P,H-2*P)
  const data=mc.getImageData(0,0,W,H),out=pc.createImageData(W,H)
  for(let y=5;y<H-5;y++)for(let x=5;x<W-5;x++){
   const i=(y*W+x)*4
   if(data.data[i+3]>127)continue
   let distance=99
   for(let dy=-4;dy<=4;dy++)for(let dx=-4;dx<=4;dx++){
    const d=Math.abs(dx)+Math.abs(dy)
    if(d<distance&&data.data[((y+dy)*W+x+dx)*4+3]>127)distance=d
   }
   if(distance<=1)out.data.set([47,40,51,255],i)
   else if(distance<=4){
    const u=(x/W-.5)+(y/H-.5)*slope-shift
    const light=Math.max(0,1-Math.abs(u)*3.1)
    const level=Math.min(5,Math.floor(light*5.99))
    const rgb=gold[distance<=3?Math.max(1,level):Math.max(0,level-1)]
    out.data.set([...rgb,255],i)
   }
  }
  pc.putImageData(out,0,0)
  model.dataset.mould="yes"
  if(active)raf=requestAnimationFrame(draw)
 }
 const start=()=>{active=true;if(!raf)raf=requestAnimationFrame(draw)}
 const stop=()=>{active=false;if(!raf)raf=requestAnimationFrame(draw)}
 const observer=new IntersectionObserver(([e])=>{visible=e.isIntersecting;if(visible)stop()},{rootMargin:'140px'})
 observer.observe(node)
 model.addEventListener('transitionrun',start);model.addEventListener('transitionend',stop);model.addEventListener('transitioncancel',stop)
 return ()=>{pixel.remove();observer.disconnect();cancelAnimationFrame(raf);model.removeEventListener('transitionrun',start);model.removeEventListener('transitionend',stop);model.removeEventListener('transitioncancel',stop)}
}
