import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// Camera units match the label's CSS perspective, with overscan for the foil.
const W = 120, H = 96, D = 310;
const profile = new T.Shape();
profile.moveTo(-44, 28.6);
profile.lineTo(44, 28.6);
profile.quadraticCurveTo(48.6,28.6,48.6,24);
profile.lineTo(48.6,-19.5);
profile.quadraticCurveTo(48.6,-21.5,46.6,-21.5);
profile.lineTo(44.6,-21.5);
profile.quadraticCurveTo(42.8,-21.5,42.8,-23.3);
profile.lineTo(42.8,-26.4);
profile.quadraticCurveTo(42.8,-28.6,40.6,-28.6);
profile.lineTo(-40.6,-28.6);
profile.quadraticCurveTo(-42.8,-28.6,-42.8,-26.4);
profile.lineTo(-42.8,-23.3);
profile.quadraticCurveTo(-42.8,-21.5,-44.6,-21.5);
profile.lineTo(-46.6,-21.5);
profile.quadraticCurveTo(-48.6,-21.5,-48.6,-19.5);
profile.lineTo(-48.6,24);
profile.quadraticCurveTo(-48.6,28.6,-44,28.6);
profile.closePath();

function plastic(depth: number, bevel: number) {
  return new T.ExtrudeGeometry(profile, {
    depth: depth - 2*bevel, bevelSegments: 3, bevelSize: bevel,
    bevelThickness: bevel, curveSegments: 4, steps: 1,
  }).translate(0,0,bevel-depth/2);
}
function makeStudio() {
  const renderer = new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:"low-power"});
  renderer.setSize(600,480,false);
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(2*Math.atan(H/(2*D))*180/Math.PI,W/H,1,500);
  camera.position.z = D;
  const body = new T.Group();
  scene.add(body);
  const paint = new T.MeshPhongMaterial({shininess:27,specular:0x393338});
  const dark = new T.MeshPhongMaterial({color:0x261e30,shininess:12});
  const brass = new T.MeshStandardMaterial({color:0xffc460,roughness:.5});
  const lip = new T.MeshPhongMaterial({shininess:18});
  const groups = new Map<T.Material,T.BufferGeometry[]>();
  function part(geometry:T.BufferGeometry, mat:T.Material, x=0,y=0,z=0) {
    const geo = geometry.index ? geometry.toNonIndexed() : geometry;
    if (geo !== geometry) geometry.dispose();
    geo.translate(x,y,z);
    if (!groups.has(mat)) groups.set(mat,[]);
    groups.get(mat)!.push(geo);
  }
  function block(w:number,h:number,d:number,r:number, mat:T.Material,x:number,y:number,z:number) {
    part(r ? new RoundedBoxGeometry(w,h,d,1,r) : new T.BoxGeometry(w,h,d),mat,x,y,z);
  }
  // Two injection-moulded halves, a recessed gasket and an inset label well.
  part(plastic(6.7,1.35),paint,0,0,3.65);
  part(plastic(6.7,1.35),paint,0,0,-3.65);
  part(plastic(1.7,.7),dark);
  block(85.6,42.4,.85,.4,lip,0,-.8,7.02);
  block(84,41.2,.45,.2,dark,0,-.8,7.34);
  // Raised grip ribs flanking a smooth central spine.
  for (const sign of [-1,1]) {
    for(let i=0;i<3;i++) block(30,.83,.94,.4,paint,sign*26,22.2+i*1.93,7.12);
    for(let i=0;i<5;i++) block(2.4,.8,.55,.25,lip,sign*45.4,5.4-i*2.7,7);
  }
  block(73,1.25,8,.6,dark,0,-29.65,0);
  block(68,.48,5,.2,lip,0,-30.26,0);
  for(let i=0;i<32;i++) block(1.34,.24,3.6,0,brass,(i-15.5)*2, -30.58,0);
  // Batch by material once. Neither geometry nor lights are rebuilt per game.
  for (const [material,parts] of groups) {
    const merged = mergeGeometries(parts,false);
    body.add(new T.Mesh(merged,material));
    for (const g of parts) g.dispose();
  }
  const foil = new T.ShaderMaterial({
    uniforms:{shift:{value:0}},depthWrite:false,
    vertexShader:`
      varying vec2 uvScreen;
      void main(){
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        uvScreen=gl_Position.xy/gl_Position.w;
      }`,
    fragmentShader:`
      uniform float shift;
      varying vec2 uvScreen;
      void main(){
        vec2 p=floor(uvScreen*vec2(60.,42.))/vec2(60.,42.);
        float spec=clamp(1.-abs(p.x-.45*p.y-shift)*2.8,0.,1.);
        gl_FragColor=vec4(mix(vec3(1.,.718,.082),vec3(1.,.986,.85),floor(spec*5.99)/5.),1.);
      }`
  });
  const border = new T.Mesh(plastic(15.6,1.2),foil);
  border.scale.set(1.045,1.08,1);
  border.renderOrder=-10;
  body.add(border);
  scene.add(new T.HemisphereLight(0xfff6ef,0xbfb5de,1.64));
  function light(color:number,power:number,x:number,y:number,z:number) {
    const l=new T.DirectionalLight(color,power);
    l.position.set(x,y,z);scene.add(l);
  }
  light(0xfff4de,2.1,-4,7,5);
  light(0xffe6cd,1.25,4,-3,1);
  light(0xcdd9ff,1.3,1,3,-4);
  const cache = new Map<string,HTMLCanvasElement>();
  return function render(target:HTMLCanvasElement,color:string,rx:number,ry:number,lift:number,highlight:boolean) {
    const idle = !highlight && rx===22 && ry===-10 && lift===0;
    let image = idle ? cache.get(color) : undefined;
    if (!image) {
      paint.color.set(color);
      lip.color.copy(paint.color).multiplyScalar(.37);
      body.rotation.set(-T.MathUtils.degToRad(rx),T.MathUtils.degToRad(ry),0,"XYZ");
      body.position.y=lift;
      border.visible=highlight;
      foil.uniforms.shift.value=ry*.036+(rx-21)*.026;
      renderer.render(scene,camera);
      image=renderer.domElement;
      if (idle && cache.size<12) {
        const saved=document.createElement("canvas");
        saved.width=600; saved.height=480;
        saved.getContext("2d")!.drawImage(image,0,0);
        cache.set(color,saved);
        image=saved;
      }
    }
    const ctx=target.getContext("2d")!;
    ctx.clearRect(0,0,target.width,target.height);
    ctx.drawImage(image,0,0,target.width,target.height);
  };
}
let studio: ReturnType<typeof makeStudio> | undefined;
export function paintCartridge(...args:Parameters<ReturnType<typeof makeStudio>>) {
  studio ??= makeStudio();
  studio(...args);
}
