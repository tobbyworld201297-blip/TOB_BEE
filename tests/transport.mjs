import {bay,tapeBounds as t,travel} from '../app/transport.ts'
import assert from 'node:assert/strict'
for(const reverse of [false,true]){
 let prev=reverse?-1.51:2.08
 for(let j=0;j<=2000;j++){
  const {door,z}=travel(reverse?1-j/2000:j/2000)
  assert((reverse?z-prev:prev-z)>-1e-8)
  prev=z
  assert(z-t.h/2>bay.back)
  if(z-t.h/2<bay.front){
   assert(t.w+.2<bay.w&&t.d+.2<bay.h)
   if(z+t.h/2>bay.shutter-.05)assert(door>.94)
  }
 }
}
console.log("PASS VHS travel, clearance and door interlock in both directions")
