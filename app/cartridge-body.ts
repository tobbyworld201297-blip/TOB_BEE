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
// Cut the socket into both halves instead of laying contacts on the bottom.
profile.lineTo(37,-28.6);
profile.lineTo(37,-23.7);
profile.lineTo(-37,-23.7);
profile.lineTo(-37,-28.6);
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
    depth: depth - 2*bevel, bevelSegments: 5, bevelSize: bevel,
    bevelThickness: bevel, curveSegments: 8, steps: 1,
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
  // The PCB sits between the two rails. The fingers run along insertion
  // direction on both faces, separated by a keyed gap and a bare edge.
  const pcb = new T.MeshPhongMaterial({color:0x175e4b,shininess:8});
  block(72.5,1.4,10,.22,dark,0,-24.95,0);
  block(69,5.8,1.12,.12,pcb,0,-27.45,0);
  for(const side of [-1,1]){
    block(73,3.55,2.1,.55,paint,0,-26.35,side*5.87);
    block(71.5,3.2,.45,.12,lip,0,-26.25,side*4.74);
    for(let i=0;i<34;i++){
      if(i===11) continue;
      const length=(i===0||i===33)?4.55:4.20;
      block(1.38,length,.1,0,brass,(i-16.5)*1.95,-25.5-length/2,side*.6);
    }
  }
  block(1.55,4.7,1.65,.14,dark,-10.725,-27.85,0);
  // A shallow moulded land for the rear paper label.
  block(88.6,48.6,.68,.32,lip,0,3,-7);
  block(87.6,47.6,.42,.2,dark,0,3,-7.25);
  // Moulded thumb grips and the rib above the connector.
  for(const sign of [-1,1]) {
    for(let i=0;i<5;i++) block(2.5,.67,.67,.3,paint,sign*46.7,5-i*2.15,-7);
  }
  block(68,.66,.68,.3,paint,0,-22.45,-7);
  // Batch by material once. Neither geometry nor lights are rebuilt per game.
  for (const [material,parts] of groups) {
    const merged = mergeGeometries(parts,false);
    body.add(new T.Mesh(merged,material));
    for (const g of parts) g.dispose();
  }
  // One instanced draw around the silhouette. Put it behind all solid
  // surfaces in clip space so the rim cannot paint over the moulding.
  renderer.setClearColor(0x000000,0);
  const hull = [plastic(14,1.35),
    new T.BoxGeometry(69,5.8,1.12).toNonIndexed().translate(0,-27.45,0)];
  for (const sign of [-1,1]) {
    hull.push(new T.BoxGeometry(73,3.55,2.1).toNonIndexed().translate(0,-26.35,sign*5.87));
  }
  const rim = new T.ShaderMaterial({
    uniforms:{shift:{value:0}},
    depthFunc:T.LessDepth,
    vertexShader:`
      void main(){
        vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);
        float angle=float(gl_InstanceID)*6.2831853/12.;
        p.xy+=vec2(cos(angle),sin(angle))*vec2(2.2/120.,2.2/96.)*p.w;
        p.z=.9999*p.w;
        gl_Position=p;
      }`,
    fragmentShader:`
      uniform float shift;
      void main(){
        float d=abs(gl_FragCoord.x-.5*gl_FragCoord.y-shift);
        float glint=1.-smoothstep(0.,75.,d);
        gl_FragColor=vec4(mix(vec3(1.,.718,.082),vec3(1.,.98,.8),glint),1.);
      }`
  });
  const outline=new T.InstancedMesh(mergeGeometries(hull,false),rim,12);
  for(const geo of hull) geo.dispose();
  outline.renderOrder=10;
  outline.frustumCulled=false;
  body.add(outline);
  scene.add(new T.HemisphereLight(0xfff6ef,0xbfb5de,1.64));
  function light(color:number,power:number,x:number,y:number,z:number) {
    const l=new T.DirectionalLight(color,power);
    l.position.set(x,y,z);scene.add(l);
  }
  light(0xfff4de,2.1,-4,7,5);
  light(0xffe6cd,1.25,4,-3,1);
  light(0xcdd9ff,1.3,1,3,-4);
  const pixelMode={value:false};
  for(const mat of groups.keys())mat.onBeforeCompile=shader=>{
    shader.uniforms.pixelMode=pixelMode;
    shader.fragmentShader="uniform bool pixelMode;\n"+shader.fragmentShader.replace(
      "#include <colorspace_fragment>",
      "#include <colorspace_fragment>\nif(pixelMode) gl_FragColor.rgb=floor(gl_FragColor.rgb*23.+.5)/23.;"
    );
  };
  let bufferWidth=600;
  const cache = new Map<string,HTMLCanvasElement>();
  return function render(target:HTMLCanvasElement,color:string,rx:number,ry:number,lift:number,highlight:boolean,shelf=false) {
    pixelMode.value=shelf;
    const idle = !shelf && !highlight && rx===22 && ry===-10 && lift===0;
    let image = idle ? cache.get(color) : undefined;
    if (!image) {
      // Only a stationary, open reader requests a high resolution frame.
      const width=shelf?target.width:Math.max(600,target.width);
      if(bufferWidth!==width) {
        renderer.setSize(width,Math.round(width*H/W),false);
        bufferWidth=width;
      }
      paint.color.set(color);
      lip.color.copy(paint.color).multiplyScalar(.37);
      body.rotation.set(-T.MathUtils.degToRad(rx),T.MathUtils.degToRad(ry),0,"XYZ");
      body.position.y=lift;
      outline.visible=highlight;
      if(highlight) rim.uniforms.shift.value=180+ry*8.55+(rx-21)*5.7;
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
    // Replace the complete frame including transparent pixels in one operation.
    ctx.globalCompositeOperation="copy";
    ctx.drawImage(image,0,0,target.width,target.height);
  };
}
let studio: ReturnType<typeof makeStudio> | undefined;
export function paintCartridge(...args:Parameters<ReturnType<typeof makeStudio>>) {
  studio ??= makeStudio();
  studio(...args);
}
