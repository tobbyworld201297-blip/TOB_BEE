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
  const geo=new T.ExtrudeGeometry(shape,{depth:3.62,bevelSize:.85,bevelThickness:.52,bevelSegments:5})
  surface(geo,z<0?.68:1,0,0,z)
 }
 surface(new T.ExtrudeGeometry(shape,{depth:.48,bevelEnabled:false}),.15,0,0,-.24)
 function ridge(w:number,h:number,d:number,x:number,y:number,z:number,k:number){
  surface(new RoundedBoxGeometry(w,h,d,1,.28),k,x,y,z)
 }
 ridge(90.4,47.5,.67,0,2.7,4.42,.6)
 ridge(74,.66,4.3,0,-30,0,.16)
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
 render??=mould(outline)
 let raf=0,active=false,visible=false
 function draw(){
  raf=0
  if(!visible||!model.offsetWidth)return
  const css=getComputedStyle(model)
  const width=parseFloat(css.width)
  render!(node,new DOMMatrix(css.transform),width,css.getPropertyValue('--resin').trim())
  model.dataset.mould="yes"
  if(active)raf=requestAnimationFrame(draw)
 }
 const start=()=>{active=true;if(!raf)raf=requestAnimationFrame(draw)}
 const stop=()=>{active=false;if(!raf)raf=requestAnimationFrame(draw)}
 const observer=new IntersectionObserver(([e])=>{visible=e.isIntersecting;if(visible)stop()},{rootMargin:'140px'})
 observer.observe(node)
 model.addEventListener('transitionrun',start);model.addEventListener('transitionend',stop);model.addEventListener('transitioncancel',stop)
 return ()=>{observer.disconnect();cancelAnimationFrame(raf);model.removeEventListener('transitionrun',start);model.removeEventListener('transitionend',stop);model.removeEventListener('transitioncancel',stop)}
}
