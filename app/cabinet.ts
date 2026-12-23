import * as T from "three"

type Opening={x:number,y:number,w:number,h:number,back:number}
export const tube={width:7.06,height:5.19,z:.258,cy:.92}
// All contours run counterclockwise as seen from the front.
function rounded(w:number,h:number,r:number){
 const points:T.Vector2[]=[]
 for(let i=0;i<4;i++){
  const cx=(i===0||i===3?1:-1)*(w/2-r),cy=(i<2?1:-1)*(h/2-r)
  for(let k=0;k<=16;k++){
   const a=(i+k/16)*Math.PI/2
   points.push(new T.Vector2(cx+r*Math.cos(a),cy+r*Math.sin(a)))
  }
 }
 return points
}
function geometry(vertices:number[],indices:number[]){
 const g=new T.BufferGeometry()
 g.setAttribute("position",new T.Float32BufferAttribute(vertices,3))
 g.setAttribute("uv",new T.Float32BufferAttribute(new Float32Array(vertices.length/3*2),2))
 g.setIndex(indices);g.computeVertexNormals()
 return g
}
// One indexed surface from the rear cap through both shoulders to the
// fascia, aperture and closed cassette pocket. Adjacent rings share edges.
export function cabinet(slot:Opening){
 const vertices:number[]=[],indices:number[]=[]
 function ring(points:T.Vector2[],z:number){
  const offset=vertices.length/3
  for(const p of points)vertices.push(p.x,p.y,z)
  return points.map((_,i)=>offset+i)
 }
 function join(a:number[],b:number[]){
  for(let i=0;i<a.length;i++){
   const j=(i+1)%a.length
   indices.push(a[i],a[j],b[i],a[j],b[j],b[i])
  }
 }
 function cap(a:number[],z:number,px:number,py:number,back=false){
  const mid=vertices.length/3;vertices.push(px,py,z)
  a.forEach((v,i)=>{const next=a[(i+1)%a.length];indices.push(mid,back?next:v,back?v:next)})
 }
 let prev:number[]=[]
 function body(inset:number,z:number){
  const points=rounded(10.18-inset*2,8.32-inset*2,1.52-inset)
  const ids=ring(points,z)
  if(prev.length)join(prev,ids);else cap(ids,z,0,0,true)
  prev=ids;return points
 }
 for(let i=0;i<=12;i++){
  const a=i*Math.PI/24
  body(1.31*(1-Math.sin(a)),-7.25-1.31*Math.cos(a))
 }
 body(0,-.52)
 for(let i=1;i<10;i++){
  const a=i*Math.PI/20
  body(.52*(1-Math.cos(a)),-.52+.52*Math.sin(a))
 }
 const outer=body(.52,0)
 const cut=rounded(slot.w,slot.h,.065).map(p=>p.add(new T.Vector2(slot.x,slot.y-.06)))
 const mouth=ring(cut,0),mapping=prev.concat(mouth)
 for(const tri of T.ShapeUtils.triangulateShape(outer,[cut]))indices.push(...tri.map(i=>mapping[i]))
 const well=ring(cut,slot.back)
 join(well.slice().reverse(),mouth.slice().reverse())
 cap(well,slot.back,slot.x,slot.y-.06)
 return geometry(vertices,indices)
}
export const curve=Array.from({length:144},(_,i)=>{
 const a=i*2*Math.PI/144
 const bend=(x:number)=>Math.abs(x)<1e-8?0:Math.sign(x)*Math.abs(x)**.43
 return [bend(Math.cos(a)),bend(Math.sin(a))]
})
export const mask=curve.map(([u,v])=>((1+u)*50).toFixed(4)+"% "+((1-v)*50).toFixed(4)+"%").join(",")
// Continuous swept moulding with a lip that returns to the glass edge.
export function surround(){
 const vertices:number[]=[],indices:number[]=[],n=curve.length
 const profile=[
  [7.92,5.96,-.18],[7.92,5.96,.035],[7.89,5.93,.114],[7.80,5.84,.21],
  [7.65,5.69,.292],[7.51,5.55,.332],[7.4,5.46,.342],
  [7.29,5.38,.334],[7.19,5.30,.308],[tube.width,tube.height,tube.z],
  [6.97,5.10,.16],[6.97,5.10,-.18]
 ]
 for(const [i,[w,h,z]] of profile.entries()){
  for(const [j,[u,v]] of curve.entries()){
   vertices.push(w*u/2,h*v/2,z)
   const a=i*n+j,b=i*n+(j+1)%n,c=((i+1)%profile.length)*n+j,d=((i+1)%profile.length)*n+(j+1)%n
   indices.push(a,b,c,b,d,c)
  }
 }
 return geometry(vertices,indices)
}
export function opacityForFace(n:number,remainingYaw=0){
 const a=Math.min(1,Math.max(0,(n-.45)/.22))
 const safe=Math.max(0,Math.min(1,(.48-Math.abs(remainingYaw))/.32))
 return a*a*(3-2*a)*safe*safe*(3-2*safe)
}
