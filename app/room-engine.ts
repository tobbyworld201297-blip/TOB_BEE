import {cabinet,surround,mask,curve,tube,opacityForFace} from "./cabinet"
import {toCreasedNormals} from "three/examples/jsm/utils/BufferGeometryUtils.js"
import {software} from "./room-software";
import * as T from "three";
import {RoundedBoxGeometry} from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

export type Label={url:string,meta:string,key:string,game:string,title:string,no:string,cover:string,fallback:string};
import {travel,bay,tapeBounds} from "./transport";
function paint(w:number,h:number,draw:(c:CanvasRenderingContext2D)=>void){
 const a=document.createElement("canvas");a.width=w;a.height=h;draw(a.getContext("2d")!);
 const t=new T.CanvasTexture(a);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t
}
 const group=(parent:T.Object3D,x=0,y=0,z=0)=>{const a=new T.Group();a.position.set(x,y,z);parent.add(a);return a};
 const mats=new Map<string,T.Material>();
 function mat(col:string|T.Texture){
  if(typeof col!=="string")return new T.MeshBasicMaterial({map:col,transparent:true});
  if(!mats.has(col))mats.set(col,new T.MeshStandardMaterial({color:col,roughness:.65,metalness:.09}));
  return mats.get(col)!
 }
 function mesh(o:T.Object3D,geo:T.BufferGeometry,col:string|T.Texture,x:number,y:number,z:number){
   const a=new T.Mesh(geo,mat(col));a.position.set(x,y,z);o.add(a);return a
 }
 function box(o:T.Object3D,w:number,h:number,d:number,c:string,x:number,y:number,z:number,r=.02){
   return mesh(o,r?new RoundedBoxGeometry(w,h,d,2,Math.min(w/2,h/2,d/2,r)):new T.BoxGeometry(w,h,d),c,x,y,z)
 }
 function disc(o:T.Object3D,r:number,d:number,c:string,x:number,y:number,z:number){
   const a=mesh(o,new T.CylinderGeometry(r,r,d,36),c,x,y,z);a.rotation.x=Math.PI/2;return a
 }
 function sticker(o:T.Object3D,w:number,h:number,t:T.Texture,x:number,y:number,z:number){
   return mesh(o,new T.PlaneGeometry(w,h),t,x,y,z)
 }
const dark="#16131c",gold="#ffb335",silver="#ddd3bf";
function dispose(o:T.Object3D){o.traverse(m=>{if(m instanceof T.Mesh){m.geometry.dispose();if(m.material.map){m.material.map.dispose();m.material.dispose()}}})}
function rig(){
 const s=new T.Scene();
 s.add(new T.HemisphereLight(0xffefd9,0xc389ff,1.8));
 for(const [x,y,z,col,k] of [[-5,8,6,0xffe3c9,2.1],[7,4,0,0xff975b,2.1],[-4,3,-4,0xd18cff,3.8]]){
   const key=new T.DirectionalLight(col,k);key.position.set(x,y,z);s.add(key)
 }
 return s
}
function lightLabel(o:T.Object3D,x:number,y:number,z:number,w:number,h:number,text:string,color:string){
 return sticker(o,w,h,paint(512,80,c=>{c.font="900 64px monospace";c.textAlign="center";c.fillStyle=color;c.fillText(text,256,61,500)}),x,y,z)
}
const covers=new Map<string,HTMLImageElement>();
export function preload(l:Label,refresh:()=>void){
 const key=l.cover||l.fallback;
 if(!key)return;
 let img=covers.get(key);
 if(!img){
   img=new Image();img.crossOrigin="anonymous";covers.set(key,img);
   const item=img;
   img.onerror=()=>{item.onerror=null;if(l.fallback&&l.fallback!==key)item.src=l.fallback};
   img.src=key;
   if(covers.size>90)covers.delete(covers.keys().next().value!)
 }
 if(img.naturalWidth)refresh();else img.addEventListener('load',refresh,{once:true});
 return ()=>img?.removeEventListener('load',refresh)
}
function cassette(parent:T.Scene){
 const o=group(parent);o.userData.dynamic=true;
 const {w,h,d}=tapeBounds;
 box(o,w,h,d-.14,"#24232b",0,0,0,.063);
 box(o,w-.02,.355,.49,"#37353d",0,.95,0,.039);
 box(o,w-.035,.045,.47,"#0c0b10",0,.745,0,.008);
 box(o,w-.26,.028,.018,"#848092",0,1.074,.243,0);
 box(o,w-.08,.09,.46,"#101016",0,-1.035,0,.014);
 // The feed edge, centre label, recessed windows and independent reel hubs.
 const reels:T.Group[]=[];
 const tex=paint(1040,740,()=>{});
 sticker(o,2.12,1.49,tex,0,-.082,.235);
 for(const side of [-1,1]){
  const x=1.521*side;
  box(o,.838,1.24,.05,"#0a090f",x,-.078,.213,.025);
  box(o,.785,1.11,.02,"#393741",x,-.08,.24,.009);
  disc(o,.382,.012,"#110f15",x,-.08,.252);
  disc(o,side<0?.303:.35,.012,"#e1dbcf",x,-.08,.263);
  disc(o,.253,.009,"#8d877f",x,-.08,.272);
  disc(o,.218,.01,"#19171b",x,-.08,.28);
  const rotor=group(o,x,-.08,0);rotor.userData.dynamic=true;reels.push(rotor);
  for(let k=0;k<6;k++){
   const a=k*Math.PI/3;
   box(rotor,.099,.085,.008,k? silver:gold,.19*Math.sin(a),.19*Math.cos(a),.285,.002).rotation.z=-a
  }
  for(const yy of [-.84,.62])disc(o,.05,.024,"#08070c",1.94*side,yy,.226);
  for(let n=0;n<10;n++)box(o,.115,.026,.03,"#4c4652",side*1.966,n*.124-.617,.225,0)
 }
 for(let j=0;j<20;j++)box(o,.035,.114,.03,"#101016",-.65+j*.068,-.918,.21,0);
 lightLabel(o,0,.943,.253,2.48,.174,"▼   INSERT   ▼","#cfc3c5");
 lightLabel(o,-1.36,-.868,.236,1,.202,"VHS","#eee3d7");
 const stripe=box(o,1.12,.119,.024,gold,1.3,-.871,.226,.007);
 let current="";
 function label(l:Label,refresh:()=>void){
  const id=l.key+String(covers.get(l.cover||l.fallback)?.naturalWidth||0);if(current===id)return;current=id;
  const c=(tex.image as HTMLCanvasElement).getContext("2d")!;
  const ink=["#ffb715","#65d6bf","#fb817a","#b69aff"][(Number(l.no)-1)%4]||gold;
  stripe.material=mat(ink);
  c.fillStyle="#fff1d2";c.fillRect(0,0,1040,740);c.fillStyle=ink;c.fillRect(0,0,1040,427);
  c.font="900 116px monospace";c.fillStyle="#27162a";c.fillText("BEE TV",68,232);
  c.font="900 114px Arial";c.fillText(l.game,26,545,986);c.font="bold 150px monospace";c.fillText("№"+l.no,24,700);
  c.fillStyle=ink;for(let i=0;i<3;i++)c.fillRect(620+i*132,588,110,110);
  tex.needsUpdate=true;
  const img=covers.get(l.cover||l.fallback);
  if(img?.naturalWidth){const h=Math.min(img.width*.39,img.height);c.drawImage(img,0,(img.height-h)/2,img.width,h,0,0,1040,406)}

 }
 return {o,label,reels,clear:()=>{current=""}}
}
const pitch=.094,yaw=0;
const face=new T.Quaternion().setFromEuler(new T.Euler(pitch,yaw,0));
const dock=face.clone().multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-Math.PI/2));
const rest=new T.Quaternion().setFromEuler(new T.Euler(-.33,.24,-.042));
const camera=(w:number,h:number)=>{const c=new T.OrthographicCamera(-w/2,w/2,h/2,-h/2,.01,100);c.position.z=30;return c};
// One reused software turntable renders the same mesh into the catalogue thumbnails.
export function turntable(){
 const canvas=document.createElement("canvas"),scene=rig(),cam=camera(4.9,3.1),r=software(canvas,4.9,3.1),t= cassette(scene);
 r.setSize(266,168,false);
 let dead=false;
 function render(dst:HTMLCanvasElement,l:Label,angle=0,tilt=0,progress=0){
  if(dead)return;
  t.label(l,()=>{if(!dead&&dst.isConnected)render(dst,l,angle,tilt,progress)});
  t.reels.forEach((v,i)=>v.rotation.z=-progress*(i?1:1.15));t.o.quaternion.copy(rest);
  if(angle||tilt)t.o.rotation.set(-.33+tilt,.24+angle,-.042);

  r.render(scene,cam);
  const c=dst.getContext("2d")!;c.clearRect(0,0,dst.width,dst.height);c.drawImage(canvas,0,0,dst.width,dst.height)
 }
 return {render,stop(){dead=true;t.clear();dispose(scene);r.dispose()}}
}
export function createRoom(canvas:HTMLCanvasElement,glass:HTMLElement,slot:HTMLElement,faces:HTMLElement[]){
 const scene=rig(),width=12.2,height=12.2,cam=camera(width,height);
 const gl=canvas.getContext("webgl2",{alpha:true,antialias:true});
 const r=gl?new T.WebGLRenderer({canvas,context:gl,alpha:true,antialias:true}):software(canvas,width,height);
 r.setPixelRatio(Math.min(2,devicePixelRatio));
 const tv=group(scene,0,-.76,0),pose=tv.quaternion.copy(face);
 const x=bay.x,y=bay.y;
 // Rounded ABS cabinet. All dimensions in the same space as the tape transport.
 const honey="#ffb715"
 function outline(w:number,h:number,r:number){
   const a=w/2-r,b=h/2-r,q=new T.Shape()
   q.moveTo(-a,-h/2);q.lineTo(a,-h/2);q.absarc(a,-b,r,-Math.PI/2,0,false);q.lineTo(w/2,b);q.absarc(a,b,r,0,Math.PI/2,false);q.lineTo(-a,h/2);q.absarc(-a,b,r,Math.PI/2,Math.PI,false);q.lineTo(-w/2,-b);q.absarc(-a,-b,r,Math.PI,Math.PI*1.5,false)
   return q
 }
 const body=cabinet(bay)
 mesh(tv,toCreasedNormals(body,.45),honey,0,.06,0)
 body.dispose()
 for(const side of [-1,1]){
   for(const z of [-1.4,-6.9])box(tv,1.36,.46,1.39,"#302333",side*3.08,-4.11,z,.19)
   for(let n=0;n<12;n++)box(tv,.044,2.86,.135,"#643521",5.08*side,.45,-3.94-n*.256,.021)
 }
 for(let n=0;n<12;n++)box(tv,4.96,.094,.04,"#663322",0,2.34-.18*n,-8.55,.018)
 box(tv,3.9,1.26,.12,dark,0,-1.61,-8.56,.06)
 lightLabel(tv,0,-1.61,-8.635,3.24,.47,"TOB_BEE  •  1989","#fff1bd").rotation.y=Math.PI
 const sy=tube.cy
 mesh(tv,surround(),"#342533",x,sy,0)
 // Dark glass remains a real depth-tested surface as the live image fades out.
 const panel=new T.Shape()
 for(const [j,[u,v]] of curve.entries()){
  if(j===0) panel.moveTo(u*3.56,v*2.62);else panel.lineTo(u*3.56,v*2.62)
 }
 mesh(tv,new T.ShapeGeometry(panel),"#171420",x,sy,.23)
 glass.style.setProperty("--tube",mask)
 const knobs:T.Group[]=[],keys:T.Group[]=[]
 function plate(cx:number,cy:number,w:number,h:number,r:number,col:string,z:number){
  mesh(tv,new T.ExtrudeGeometry(outline(w,h,r),{depth:.08,bevelSize:.044,bevelThickness:.045,bevelSegments:4}),col,cx,cy,z)
 }
 plate(3.97,.94,1.32,5.61,.6,"#b36114",.01)
 plate(3.97,.94,1.21,5.48,.56,"#372531",.109)
 for(let i=0;i<2;i++){
  const cy=2.91-i*1.54,cx=3.97
  disc(tv,.57,.108,"#180f1a",cx,cy,.265)
  for(let k=-6;k<=6;k++){
   const a=k*.385
   box(tv,.037,k%3?.059:.105,.02,k%3?"#d3af91":"#ffbc19",cx+.551*Math.sin(a),cy+.551*Math.cos(a),.314,0).rotation.z=-a
  }
  const dial=group(tv,cx,cy,.43);dial.userData.dynamic=true;knobs.push(dial)
  disc(dial,.459,.263,"#996039",0,0,-.04)
  disc(dial,.444,.103,"#fff1c8",0,0,.094)
  disc(dial,.355,.058,"#e2bc84",0,0,.145)
  box(dial,.184,.758,.128,"#fff2ce",0,0,.203,.061)
  box(dial,.083,.19,.018,"#482739",0,.244,.268,.008)
  lightLabel(tv,cx,cy-.693,.255,1,.19,i?"BRIGHT":"VOL","#ffebc1")
 }
 for(let j=0;j<9;j++){
   box(tv,.922,.106,.04,"#120c15",3.97,.35-j*.178,.255,.02)
   box(tv,.878,.015,.03,"#855861",3.97,.295-j*.178,.26,.006)
 }
 lightLabel(tv,3.97,-1.47,.256,.96,.225,"BEE TV","#ffc048")
 for(let j=0;j<14;j++)box(tv,.135,.026,1.67,"#803f11",-3.16+j*.32,4.213,-1.68,.009)
 // Grain, feathered edges and contact shadow in the same space as the feet.
 const tabletop=paint(1024,1024,c=>{
  c.fillStyle="#854e3d";c.fillRect(0,0,1024,1024)
  for(let i=0;i<600;i++){
   c.fillStyle=i%2?"#ffe59c1a":"#3d162433"
   c.fillRect((i*463)%1024,(i*157)%1024,100+120*Math.sin(i),1.3)
  }
  const g=c.createRadialGradient(512,510,140,512,510,390);g.addColorStop(0,"#170c18ef");g.addColorStop(1,"#26152400");c.fillStyle=g;c.fillRect(0,0,1024,1024)
  c.globalCompositeOperation="destination-in"
  const fade=c.createRadialGradient(512,512,292,512,512,510);fade.addColorStop(0,"black");fade.addColorStop(1,"transparent");c.fillStyle=fade;c.fillRect(0,0,1024,1024)
 })
 const table=tabletop.image as HTMLCanvasElement
 table.className="woodPlane"
 table.setAttribute("aria-hidden","true")
 canvas.closest(".viewportTV")!.querySelector(".woodRig")!.appendChild(table)
 tabletop.dispose()

 // Independent transparent layer spans the viewport. Only the wood fades at the bounds.
 function placeTable(yaw:number,tilt:number){
   const a=Math.cos(yaw),b=Math.sin(yaw),foreshorten=Math.sin(tilt)
   const size=19*scene.scale.x/width*100
   table.style.width=size+"%"
   table.style.top=(50+100*(4.34*Math.cos(tilt)+.83)*scene.scale.x/height)+"%"
   table.style.transform="translate(-50%,-50%) matrix("+[a,-b*foreshorten,b,a*foreshorten,0,0].join(",")+")"
 }
 // Telescopic antenna with swivel collars.
 box(tv,1.58,.29,.73,dark,1.74,4.26,-1.4,.14)
 for(const side of [-1,1]){
   const rod=group(tv,1.74+side*.21,4.41,-1.4)
   rod.rotation.z=-side*(side<0?.85:.54)
   disc(rod,.138,.258,"#594048",0,0,0)
   for(const [rad,len,y,col] of [[.089,.57,.33,dark],[.054,.62,.87,"#e8d6b8"],[.034,.57,1.46,"#fff8ea"]] as const)
     mesh(rod,new T.CylinderGeometry(rad,rad,len,20),col,0,y,0)
   mesh(rod,new T.SphereGeometry(.095,16,10),dark,0,1.77,0)
 }
 // Die-cut decals, printed registration and tiny scratches on the ABS plastic.
 const decal=(x:number,y:number,size:number,angle:number,kind:number)=>{
   const map=paint(256,256,c=>{
    c.lineJoin="round";c.lineWidth=19;c.strokeStyle="#fffae4";c.fillStyle=["#f45459","#83dacc","#ac80ef"][kind]
    c.beginPath()
    const path=kind===0?[[20,60],[48,60],[48,34],[100,34],[100,60],[151,60],[151,34],[208,34],[208,60],[234,60],[234,125],[209,125],[209,151],[182,151],[182,178],[155,178],[155,203],[102,203],[102,178],[75,178],[75,151],[48,151],[48,125],[20,125]]:kind===1?[[130,14],[162,91],[240,98],[181,151],[197,228],[128,187],[56,228],[75,151],[16,98],[96,91]]:[[121,15],[220,15],[153,97],[211,97],[49,240],[93,133],[39,133]]
    for(const [a,b] of path)c.lineTo(a,b);c.closePath();c.stroke();c.fill()
    if(kind===0){c.fillStyle="#fff";c.fillRect(54,69,38,20)}
    if(kind===1){c.fillStyle=dark;c.fillRect(97,116,13,28);c.fillRect(145,116,13,28)}
   })
   sticker(tv,size,size,map,x,y,.012).rotation.z=angle
 }
 // Keep decals on the broad, flat lower fascia: away from the cabinet edge,
 // cassette slot, screen aperture and physical control panel.
 decal(-3.78,-2.13,.56,.12,0);decal(-3.02,-2.30,.36,.17,2);decal(1.42,-3.30,.34,-.12,1)
 // A small die-cut Twitch badge, with a clean white keyline and recognizable
 // purple chat mark. It sits on the lower-right fascia, clear of the controls.
 const twitch=paint(320,320,c=>{
   c.save();c.shadowColor="#1b1020";c.shadowBlur=13;c.shadowOffsetY=8
   c.fillStyle="#fff3d8";c.beginPath();c.moveTo(56,28);c.lineTo(278,28);c.lineTo(278,224);c.lineTo(224,278);c.lineTo(168,278);c.lineTo(132,314);c.lineTo(132,278);c.lineTo(56,278);c.closePath();c.fill();c.restore()
   c.fillStyle="#9146ff";c.beginPath();c.moveTo(70,43);c.lineTo(264,43);c.lineTo(264,211);c.lineTo(216,259);c.lineTo(181,259);c.lineTo(145,295);c.lineTo(145,259);c.lineTo(70,259);c.closePath();c.fill()
   c.fillStyle="#fff";c.fillRect(119,91,25,91);c.fillRect(190,91,25,91)
   c.fillStyle="#9146ff";c.fillRect(127,99,9,56);c.fillRect(198,99,9,56)
 })
 sticker(tv,.62,.62,twitch,2.42,-3.30,.014).rotation.z=-.06
 const wear=paint(1400,920,c=>{
  let seed=101
  const rand=()=>((seed=seed*16807%2147483647)/2147483647)
  for(let i=0;i<155;i++){
    const x=rand()*1370+15,y=rand()*890+15
    if(x>33&&x<1367&&y>29&&y<894&&rand()<.8)continue
    if((x<115||x>1285)&&y<92)continue
    c.fillStyle=i%2?"#fff0aba3":"#8f451366"
    c.save();c.translate(x,y);c.rotate(rand()-.5);c.fillRect(0,0,rand()*20+1,rand()*2+.7);c.restore()
  }
 })
 sticker(tv,8.6,6.62,wear,0,.04,.003)
 box(tv,4.65,.103,.155,dark,x,y+.489,.03,.044);box(tv,4.65,.103,.155,dark,x,y-.489,.03,.044);
 const door=group(tv,x,y,bay.shutter);door.userData.dynamic=true;
 box(door,4.5,.859,.088,"#251d2b",0,0,.024,.044);
 lightLabel(door,0,0,.071,3.94,.326,"▼   VHS   •   TOB_BEE","#f2ca91");
 plate(3.05,y,2.79,.964,.48,"#9c4c16",.035)
 for(let i=0;i<3;i++){
   const cx=2.13+.92*i;
   disc(tv,.394,.146,dark,cx,y,.13)
   const key=group(tv,cx,y,.25);key.userData.dynamic=true;keys.push(key)
   disc(key,.308,.21,i===2?gold:i===0?"#ff7c68":"#fff1ce",0,0,0)
 }
 disc(tv,.15,.09,"#472330",-3.79,y,.03)
 const lamp=disc(tv,.097,.076,"#a0ffb7",-3.79,y,.068);
 lightLabel(tv,-3.79,y-.326,.006,1.02,.16,"POWER",dark);
 function project(a:number,b:number,z:number){return new T.Vector3(a,b,z).applyQuaternion(pose).add(tv.position)}
 function align(el:HTMLElement,v:T.Vector3,w:number,h:number){
   if(el.closest(".immersive"))return
   v.multiplyScalar(scene.scale.x);w*=scene.scale.x;h*=scene.scale.x
   const right=new T.Vector3(1,0,0).applyQuaternion(pose),up=new T.Vector3(0,1,0).applyQuaternion(pose);
   Object.assign(el.style,{left:(50+100*v.x/width)+"%",top:(50-100*v.y/height)+"%",width:100*w/width+"%",height:100*h/height+"%",transform:"translate(-50%,-50%) matrix("+[right.x,-right.y,-up.x,up.y,0,0].join(",")+")"})
 }
 function alignAll(){

 align(glass,project(x,sy,tube.z),tube.width,tube.height)
 align(slot,project(x,y,.09),bay.w,.99)
 faces.forEach((f,i)=>{const size=i<2?1.12:.79;align(f,i<2?project(3.97,2.91-i*1.54,.69):project(2.13+(i-2)*.92,y,.35),size,size)})
 const facing=new T.Vector3(0,0,1).applyQuaternion(pose).z
 const alpha=opacityForFace(facing,tx-ax)
 glass.style.opacity=String(alpha)
 glass.style.pointerEvents=alpha===1?"auto":"none"
 const visible=alpha>0
 for(const el of [glass,slot,...faces])el.style.visibility=visible?"visible":"hidden"
 }
 for(let i=0;i<3;i++){
   const symbol=paint(96,96,c=>{
     c.fillStyle=c.strokeStyle=dark;c.lineWidth=10;
     if(i===0){c.beginPath();c.arc(48,52,30,-1,Math.PI+1);c.stroke();c.fillRect(43,9,10,42)}
     else{c.beginPath();if(i===1){c.moveTo(48,14);c.lineTo(82,60);c.lineTo(14,60);c.fillRect(14,69,68,10)}else{c.moveTo(26,12);c.lineTo(83,48);c.lineTo(26,84)}c.fill()}
   });
   sticker(keys[i],.375,.375,symbol,0,0,.115)
 }
 const t=cassette(scene);t.o.visible=false;t.o.quaternion.copy(dock);
 let dead=false;
 const draw=()=>{if(!dead)r.render(scene,cam)};
 let ax=0,ay=0,tx=0,ty=0,raf=0,start=0,current=0,impact=-9999,returning=false
 const dials=[0,0],target=[0,0],pressed=[0,0,0]
 const base=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-Math.PI/2)
 function position(now:number){
   // Keep the camera distance constant while orbiting. Changing scene scale
   // with yaw/pitch caused the TV to pulse toward and away from the viewer.
   scene.scale.setScalar(1)
   const dt=(now-impact)/1000
   const bounce=dt<.85?Math.exp(-6*dt)*Math.sin(dt*32):0
   pose.setFromEuler(new T.Euler(pitch+ay+.065*bounce,ax,-.091*bounce,"XYZ"))
   tv.position.set(0,0,4).applyQuaternion(pose)
   tv.position.y+=-.83+.41*Math.abs(bounce);tv.position.x+=.17*bounce
   placeTable(ax,pitch+ay)
   t.o.quaternion.copy(pose).multiply(base);t.o.position.copy(project(x,y,travel(current).z))
   alignAll();scene.name=[ax,ay,bounce].join(",")
 }
 position(0)
 function tick(now:number){
   raf=0;if(dead)return
   const elapsed=Math.max(8,now-start);start=now
   const near=(n:number,t:number,time=67)=>Math.abs(t-n)<.0007?t:n+(t-n)*(1-Math.exp(-elapsed/time))
   const px=ax,py=ay,lag=returning?235:48
   // Bound the angular step, including after a slow software frame.
   const next=near(ax,tx,lag);ax=Math.abs(next-ax)>.205?ax+Math.sign(next-ax)*.205:next;ay=near(ay,ty,lag)
   const hit=now-impact<920
   if(px!==ax||py!==ay||hit||scene.name.split(",")[2]!=="0")position(now)
   let again=ax!==tx||ay!==ty||hit
   knobs.forEach((k,i)=>{dials[i]=near(dials[i],target[i]);k.rotation.z=dials[i];again||=dials[i]!==target[i]})
   keys.forEach((k,i)=>{k.position.z=near(k.position.z,now<pressed[i]?.146:.25);again||=now<pressed[i]||k.position.z!==.25})
   draw();if(again)raf=requestAnimationFrame(tick)
 }
 function update(){if(!raf){start=performance.now();raf=requestAnimationFrame(tick)}}
 const obs=new ResizeObserver(()=>{r.setSize(canvas.clientWidth,canvas.clientHeight,false);draw()});obs.observe(canvas);
 return {
   orbit(dx:number,dy:number){returning=false;tx+=dx;ty=T.MathUtils.clamp(ty+dy,-.079,.56);update()},
   center(immediate=false){returning=true;tx=ty=0;ax=Math.atan2(Math.sin(ax),Math.cos(ax));if(immediate){ax=ay=0;position(performance.now());draw()}update()},
   knock(){impact=performance.now();update()},
   press(i:number){pressed[i]=performance.now()+145;update()},
   adjust(volume:number,brightness:number,powered:boolean){
    target[0]=2.23-volume*.0446;target[1]=2.23-(brightness-50)*.0446
    const next=mat(powered?"#95ffbc":"#ff415a")
    if(lamp.material!==next){lamp.material=next;scene.name+="!"}
    update()
   },
   feed(v:number,l:Label){
    current=v;const tr=travel(v);door.position.y=y+tr.door;
    t.o.visible=v<1&&v>0;t.o.scale.setScalar(Math.min(1,.89+v*1.1));t.o.position.copy(project(x,y,tr.z));t.label(l,draw);draw()
   },
   idle(){door.position.set(x,y,bay.shutter);t.o.visible=false;draw()},
   stop(){dead=true;table.remove();cancelAnimationFrame(raf);t.clear();obs.disconnect();dispose(scene);r.dispose()}
 }
}
