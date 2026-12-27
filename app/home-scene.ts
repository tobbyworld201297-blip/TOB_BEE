import * as T from "three";
import {RoundedBoxGeometry} from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import {mergeGeometries} from "three/examples/jsm/utils/BufferGeometryUtils.js";

// Tiny sunset landscape drawn directly at the CRT's native resolution.
function broadcast(){
  const c=document.createElement("canvas");
  c.width=108;c.height=76;
  const p=c.getContext("2d")!;
  function rect(x:number,y:number,w:number,h:number,color:string){
    p.fillStyle=color;p.fillRect(Math.floor(x),Math.floor(y),w,h);
  }
  ["#402957","#633973","#985178","#dd6976","#ff9671","#ffbb71","#ffda87","#e68a65","#a35a72","#67436c"].forEach((v,i)=>rect(0,i*8,108,8,v));
  for(let i=0;i<32;i++)rect(i*31%108,i*23%32,1,1,"#fff4c4");
  for(let j=-13;j<=13;j++){
    const r=Math.round(Math.sqrt(169-j*j));
    rect(59-r,41+j,2*r+1,1,"#fff4ae");
  }
  for(let x=0;x<108;x++){
    rect(x,48+6*Math.sin(x*.13)+3*Math.cos(.32*x),1,15,"#a05371");
    rect(x,55+Math.sin(.17*x)*4,1,24,"#61365d");
  }
  rect(0,59,108,17,"#b56b86");
  for(let i=0;i<19;i++)rect(47+i*7%21,59+i*3%17,2+i%8,1,"#ffca80");
  for(const s of [-1,1]){
    for(let i=0;i<10;i++){
      const x=54+s*(54-i*4), y=68-i%3, h=42-i*3;
      for(let j=0;j<h;j++){
        const w=Math.floor(j*.18*(.65+(j%8)*.07));
        rect(x-w,y-h+j,w*2+1,1,"#342344");
      }
    }
    for(let j=0;j<12;j++)rect(s<0?0:77-j*2,65+j,31+j*2,1,"#281b38");
  }
  for(let i=1;i<76;i+=3)rect(0,i,108,1,"#220c2929");
  const t=new T.CanvasTexture(c);
  t.colorSpace=T.SRGBColorSpace;t.minFilter=t.magFilter=T.NearestFilter;t.generateMipmaps=false;
  return t;
}

export function mountRoom(canvas:HTMLCanvasElement,motion:boolean,live:boolean){
  const renderer=new T.WebGLRenderer({canvas,antialias:false,powerPreference:"low-power"});
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-8,8,2.6,-2.6,.1,40);
  camera.position.z=16;
  const ink=0x291832, cocoa=0x562b36, gold=0xffb716, cream=0xffedc1;
  const plastic=new T.MeshStandardMaterial({vertexColors:true,roughness:.79});
  // Bake each rigid assembly to one draw call, retaining separate moving joints.
  function assembly(parent:T.Object3D,x=0,y=0,z=0){
    const group=new T.Group();group.position.set(x,y,z);parent.add(group);
    const parts:T.BufferGeometry[]=[];
    function add(g:T.BufferGeometry,color:number,X:number,Y:number,Z:number,angle=0){
      const shape=g.index?g.toNonIndexed():g;
      shape.rotateZ(angle).translate(X,Y,Z);
      const n=shape.getAttribute("position").count,colors=new Float32Array(3*n),tint=new T.Color(color);
      for(let i=0;i<n;i++)tint.toArray(colors,3*i);
      shape.setAttribute("color",new T.BufferAttribute(colors,3));
      parts.push(shape);
    }
    return {group,
      box:(c:number,x:number,y:number,z:number,w:number,h:number,d:number,r=.03,a=0)=>
        add(r?new RoundedBoxGeometry(w,h,d,2,r):new T.BoxGeometry(w,h,d),c,x,y,z,a),
      oval:(c:number,x:number,y:number,z:number,w:number,h:number,d:number,a=0)=>
        add(new T.SphereGeometry(1,24,16).scale(w,h,d),c,x,y,z,a),
      finish(){
        group.add(new T.Mesh(mergeGeometries(parts),plastic));
        parts.length=0;
        return group;
      }};
  }
  scene.add(new T.HemisphereLight(0xffe6e5,0xab7295,1.52));
  function light(color:number,power:number,x:number,y:number,z:number){
    const l=new T.DirectionalLight(color,power);l.position.set(x,y,z);scene.add(l);
  }
  light(0xffe4ae,2.05,-4,7,5);light(0xffbc53,2.7,4,3,-4);light(0xb7adff,1.05,5,1,2);
  const wall=new T.Mesh(new T.PlaneGeometry(16,10),new T.ShaderMaterial({
    vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 v;
    void main(){
      vec2 p=(v-.5)*vec2(16.,10.);
      float glow=exp(-.19*dot(vec2(abs(p.x)-5.,p.y-.45),vec2(abs(p.x)-5.,p.y-.45)));
      vec3 color=mix(vec3(.029,.012,.044),vec3(.39,.119,.084),glow);
      color+=vec3(.042,.012,.018)*(1.-smoothstep(-1.,3.,p.y));
      color*=.92+.08*step(.5,fract(p.x*1.6));
      gl_FragColor=vec4(color,1.);
    }`}));
  wall.position.z=-5;scene.add(wall);
  const desk=assembly(scene);
  desk.box(0x643240,0,-.56,0,17,1,6,0);
  desk.box(0xb76140,0,0,0,17,.32,6,0);
  desk.box(0xe38b4e,0,-.16,3,17,.08,.05,0);
  desk.box(0x361c32,0,-.46,3,17,.11,.08,0);
  for(let i=0;i<45;i++)desk.box(i%2?0xa65439:0xd68150,(i*7.31)%16-8,.1-(i%5)*.045,3.01,.22+i%6*.12,.028,.02,0);
  const table=desk.finish();
  const bee=assembly(scene);
  bee.oval(cocoa,0,-.42,0,1.47,1.25,1.13);
  bee.oval(gold,0,-.72,.21,1.41,.84,1.1);
  bee.oval(cocoa,0,-.92,.34,1.28,.27,1.04);
  bee.oval(gold,0,.02,0,1.48,1.36,1.22);
  for(const s of [-1,1]){
    bee.oval(ink,s*1.37,.1,0,.34,.72,.68);
    bee.oval(0x674472,s*1.55,.1,.25,.29,.62,.47);
    bee.oval(gold,s*1.69,.13,.34,.16,.42,.33);
    bee.oval(0xfffcf4,s*.61,.24,1.025,.57,.59,.28);
    for(const a of [-.78,.78])bee.box(ink,s*.56,.25,1.315,.1,.44,.067,.028,a);
    bee.oval(0xff8549,s*.94,-.29,.99,.17,.078,.09);
    bee.oval(cocoa,s*.64,.91,.85,.23,.066,.081,-s*.25);
    bee.oval(ink,s*.47,1.45,.38,.06,.52,.06,-s*.47);
    bee.oval(cocoa,s*.71,1.9,.38,.188,.19,.19);
    bee.oval(gold,s*.71,1.94,.48,.123,.123,.12);
    bee.oval(cream,s*.68,1.98,.59,.047,.046,.041);
    bee.oval(cocoa,s*.89,-1.12,1.22,.46,.31,.4,s*.25);
    bee.oval(0x864232,s*.84,-1.05,1.47,.3,.2,.2,s*.25);
  }
  bee.oval(ink,0,-.29,1.2,.19,.17,.052);
  bee.oval(0xfb6365,0,-.36,1.245,.11,.067,.02);
  bee.oval(ink,0,.24,-.26,1.59,1.3,.44);
  const mascot=bee.finish();
  const wings=[-1,1].map(s=>{
    const wing=assembly(mascot,s*1.05,-.45,-.58);
    wing.oval(0xb5c6e8,s*.72,.45,0,.88,.36,.15,s*.61);
    wing.oval(0x837eaf,s*.62,-.09,0,.7,.25,.14,s*.15);
    wing.oval(0xffedcc,s*.95,.68,.12,.32,.052,.04,s*.61);
    return wing.finish();
  });
  const tv=assembly(scene);
  tv.box(ink,0,0,0,4.52,3.39,2.62,.35);
  tv.box(0x874347,0,0,.2,4.49,3.33,2.49,.33);
  tv.box(0xeca14b,0,0,1.34,4.54,3.39,.61,.29);
  tv.box(0x633342,0,0,1.59,4.27,3.14,.28,.18);
  tv.box(ink,-.33,0,1.72,3.49,2.93,.36,.28);
  tv.box(0x120f20,-.33,0,1.85,3.25,2.68,.22,.21);
  for(const s of [-1,1])tv.box(ink,s*1.52,-1.73,.65,.65,.26,1.32,.08);
  for(let j=0;j<2;j++){
    const y=1.03-j*.71;
    tv.oval(ink,1.74,y,1.78,.316,.316,.14);
    tv.oval(0xdd995b,1.74,y,1.9,.24,.24,.122);
    tv.box(cocoa,1.74,y,2.03,.076,.39,.05,.024,j?.6:-.6);
  }
  for(let i=0;i<7;i++)tv.box(ink,1.74,-.21-i*.14,1.74,.5,.076,.06,.03);
  tv.oval(live?0xff314c:gold,1.74,-1.33,1.77,.091,.072,.054);
  const set=tv.finish(),picture=broadcast();
  const glass=new T.Mesh(new T.PlaneGeometry(3.12,2.49),new T.ShaderMaterial({
    uniforms:{picture:{value:picture},power:{value:1}},
    vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 v;uniform sampler2D picture;uniform float power;
    void main(){
      vec2 p=v*2.-1.;float d=dot(p,p);vec2 q=p*(.94+.06*d);
      if(pow(abs(q.x),7.)+pow(abs(q.y),7.)>1.) discard;
      vec3 c=texture2D(picture,q*.5+.5).rgb*(1.12-.29*d)*power;
      if(p.x+p.y*.63<-.86)c+=.075;
      gl_FragColor=vec4(c,1.);
    }`}));
  glass.position.set(-.33,0,1.98);set.add(glass);
  const shade=new T.MeshBasicMaterial({color:0x341827,transparent:true,opacity:.65});
  const shadows=[-1,1].map(()=>{
    const patch=new T.Mesh(new T.CircleGeometry(1,32),shade);
    scene.add(patch);
    return patch;
  });
  const vines=Array.from({length:8},(_,i)=>{
    const side=i<4?-1:1,k=i%4,stem=assembly(scene,side*(7.88-k*.48),0,3.55);
    const n=(i<4?[9,6,3,2]:[6,3,2,2])[k];
    stem.box(0x4d5537,0,-n*.166,0,.05,n*.332,.05,0);
    for(let j=0;j<n;j++){
      const s=j%2?1:-1,y=-j*.33;
      stem.oval([0x608044,0x899f4c,0x385445][(i+j)%3],.134*s,y,.08,.135,.29,.072,.63*s);
      stem.oval(0xb1bd5d,.128*s,y+.038,.147,.027,.175,.02,.63*s);
    }
    return stem.finish();
  });
  const target=new T.WebGLRenderTarget(480,156,{minFilter:T.NearestFilter,magFilter:T.NearestFilter});
  const post=new T.Scene(),flat=new T.Camera();
  const pixel=new T.ShaderMaterial({
    uniforms:{frame:{value:target.texture}},
    vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`varying vec2 v;uniform sampler2D frame;
    void main(){
      gl_FragColor=texture2D(frame,v);
      #include <colorspace_fragment>
      vec3 levels=vec3(31.,31.,23.);
      gl_FragColor.rgb=floor(gl_FragColor.rgb*levels+.5)/levels;
    }`});
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),pixel);quad.frustumCulled=false;post.add(quad);
  let frame=0,last=-100,start:number|undefined,visible=false,hover=false,small=false;
  function draw(now:number){
    frame=0;
    if(!visible||document.hidden)return;
    if(motion)frame=requestAnimationFrame(draw);
    if(now-last<40&&motion)return;
    last=now;
    start ??= now;
    const t=motion?(now-start)*.001:0;
    mascot.position.y=(small?-1.35:-.52)+Math.sin(t*2)*.074;
    mascot.rotation.set(-.04,.23+.055*Math.sin(t),-.074+.03*Math.sin(t*1.4));
    wings.forEach((g,i)=>g.rotation.z=(i?1:-1)*.14*Math.sin(t*8));
    vines.forEach((g,i)=>g.rotation.z=.082*Math.sin(t*1.39+i*1.74)+.025*Math.cos(t*2+i));
    set.rotation.set(.05,-.19+(hover&&motion?.035:0),0);
    glass.material.uniforms.power.value=hover?1.32:1;
    renderer.setRenderTarget(target);renderer.render(scene,camera);
    renderer.setRenderTarget(null);renderer.render(post,flat);if(!canvas.dataset.ready)canvas.dataset.ready="true";
  }
  function refresh(){cancelAnimationFrame(frame);last=-100;draw(performance.now())}
  function resize(){
    small=canvas.clientHeight>canvas.clientWidth*.44;
    const half=small?4.5:2.6,w=small?336:480,h=Math.round(w*half/8);
    camera.top=half;camera.bottom=-half;camera.updateProjectionMatrix();
    renderer.setSize(w,h,false);target.setSize(w,h);
    table.position.y=small?-3.8:-2.18;
    set.position.set(small?4.17:5.22,small?-1.26:-.19,0);
    set.scale.setScalar(small?1.32:1);
    mascot.position.x=small?-3.96:-4.99;mascot.scale.setScalar(small?1.36:1.11);
    shadows.forEach((patch,i)=>{
      patch.position.set(i?set.position.x:mascot.position.x,table.position.y+.13,3.12);
      patch.scale.set((i?2.36:1.66)*(small?1.29:1),.093,1);
    });
    vines.forEach(v=>v.position.y=half+.1);
    refresh();
  }
  const link=canvas.parentElement!.querySelector("a")!;
  function enter(){hover=true;refresh()}
  function leave(){hover=false;refresh()}
  link.addEventListener("pointerenter",enter);link.addEventListener("pointerleave",leave);
  const size=new ResizeObserver(resize),view=new IntersectionObserver(([e])=>{visible=e.isIntersecting;refresh()});
  size.observe(canvas);view.observe(canvas);resize();
  document.addEventListener("visibilitychange",refresh);
  return ()=>{
    size.disconnect();view.disconnect();cancelAnimationFrame(frame);
    link.removeEventListener("pointerenter",enter);link.removeEventListener("pointerleave",leave);
    document.removeEventListener("visibilitychange",refresh);
    for(const root of [scene,post])root.traverse(m=>{if(m instanceof T.Mesh)m.geometry.dispose()});
    for(const item of [target,picture,pixel,shade,wall.material,glass.material,plastic,renderer])item.dispose();
    delete canvas.dataset.ready;
  };
}
