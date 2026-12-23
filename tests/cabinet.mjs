import {cabinet,surround,opacityForFace,tube,curve} from '../app/cabinet.ts'
import {bay} from '../app/transport.ts'
import assert from 'node:assert/strict'
for(const g of [cabinet(bay),surround()]){
 const a=g.index.array,edges=new Map()
 for(let i=0;i<a.length;i+=3)for(let j=0;j<3;j++){
  let x=a[i+j],y=a[i+(j+1)%3]
  const id=x+":"+y
  assert(x!==y&&!edges.has(id),id)
  edges.set(id,y+":"+x)
 }
 for(const [key,reverse] of edges)assert.equal(edges.get(reverse),key)
}
const rim=surround().attributes.position
curve.forEach(([u,v],i)=>{
 const k=curve.length*9+i
 assert(Math.abs(rim.getX(k)-u*tube.width/2)<1e-6&&Math.abs(rim.getY(k)-v*tube.height/2)<1e-6&&Math.abs(rim.getZ(k)-tube.z)<1e-6)
})
for(let i=-1080;i<=1080;i++){
 const n=Math.cos(i*Math.PI/180)
 if(n<=.45)assert.equal(opacityForFace(n),0)
 if(n>=.68)assert.equal(opacityForFace(n),1)
}
console.log('PASS closed cabinet and rim, matching player aperture, side and rear occlusion')
for(const yaw of [-2*Math.PI,-1.5,-.55,.55,1.5,2*Math.PI]){
 assert.equal(opacityForFace(1,yaw),0)
}
assert.equal(opacityForFace(1,.01),1)
console.log('PASS abrupt orbit reversal hides the embedded player until aligned')
