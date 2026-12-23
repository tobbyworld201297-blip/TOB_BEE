// Device-local coordinates. Only the single carriage can enter the cassette well.
export const bay={x:-.73,y:-2.65,w:4.54,h:.88,front:.16,back:-2.84,shutter:-.24}
export const tapeBounds={w:4.18,h:2.28,d:.58}
export const ease=(v:number)=>{const u=Math.max(0,Math.min(v,1));return u*u*(3-2*u)}
export function travel(progress:number){
 const lift=ease(progress/.19)-ease((progress-.81)/.19)
 const depth=ease((progress-.2)/.60)
 return {door:lift*1.04,z:2.08-3.59*depth}
}
