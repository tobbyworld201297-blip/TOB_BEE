import * as T from "three";
// Orthographic triangle rasterizer for browsers with no WebGL2. Cache static colour
// and depth so dragging a VHS only redraws the moving meshes.
export function software(canvas:HTMLCanvasElement,width:number,height:number){
 const ctx=canvas.getContext("2d")!;
 let w=0,h=0,frame:ImageData,z:Float32Array,base:ImageData,depth:Float32Array,dirty=true;
 const textures=new WeakMap<T.Texture,{image:ImageData,version:number}>();
 function draw(m:T.Mesh){
   const mat=m.material as T.MeshStandardMaterial;
   const tex=mat.map;
   let image:ImageData|undefined;
   if(tex){
     let entry=textures.get(tex);
     if(!entry||entry.version!==tex.version){
       const a=tex.image as HTMLCanvasElement;
       entry={image:a.getContext("2d")!.getImageData(0,0,a.width,a.height),version:tex.version};
       textures.set(tex,entry)
     }
     image=entry.image
   }
   const a=m.geometry.attributes,idx=m.geometry.index;
   const len=a.position.count;
   const points=new Float32Array(len*6);
   const v=new T.Vector3(),n=new T.Vector3(),normal=new T.Matrix3().getNormalMatrix(m.matrixWorld);
   for(let j=0;j<len;j++){
     v.fromBufferAttribute(a.position,j).applyMatrix4(m.matrixWorld);
     const o=j*6;
     points[o]=w*(v.x/width+.5);points[o+1]=h*(.5-v.y/height);points[o+2]=v.z;
     n.fromBufferAttribute(a.normal,j).applyNormalMatrix(normal);
     points[o+3]=.53+Math.max(0,.52*n.x+.62*n.y+.32*n.z)+Math.max(0,-.34*n.x+.26*n.y+.14*n.z);
     points[o+4]=a.uv.getX(j);points[o+5]=1-a.uv.getY(j);
   }
   const color=mat.color.clone().convertLinearToSRGB(),data=frame.data;
   const r=color.r*255,g=color.g*250,b=color.b*252;
   const t=image?.data,tw=image?.width||1,th=image?.height||1;
   const jmax=idx?.count||len;
   for(let j=0;j<jmax;j+=3){
     const l=(idx?idx.getX(j):j)*6,u=(idx?idx.getX(j+1):j+1)*6,f=(idx?idx.getX(j+2):j+2)*6;
     const x=points[l],y=points[l+1],x1=points[u],y1=points[u+1],x2=points[f],y2=points[f+1];
     const det=(y1-y2)*(x-x2)+(x2-x1)*(y-y2);
     if(det>=-.00001)continue;
     const endY=Math.min(h-1,Math.floor(Math.max(y,y1,y2))),endX=Math.min(w-1,Math.floor(Math.max(x,x1,x2))),startX=Math.max(0,Math.ceil(Math.min(x,x1,x2)));
     const ax=(y1-y2)/det,ay=(x2-x1)/det,bx=(y2-y)/det,by=(x-x2)/det;
     for(let py=Math.max(0,Math.ceil(Math.min(y,y1,y2)));py<=endY;py++){
       let aa=(startX-x2)*ax+(py-y2)*ay,bb=(startX-x2)*bx+(py-y2)*by;
       for(let px=startX;px<=endX;px++,aa+=ax,bb+=bx){
         const cc=1-aa-bb;
         if(aa<-.00001||bb<-.00001||cc<-.00001)continue;
         const k=py*w+px;
         const d=points[l+2]*aa+points[u+2]*bb+points[f+2]*cc;
         if(d<=z[k])continue;
         const p=k*4;
         if(t){
           const s=Math.min(tw-1,Math.max(0,Math.floor((points[l+4]*aa+points[u+4]*bb+points[f+4]*cc)*tw)));
           const q=Math.min(th-1,Math.max(0,Math.floor((points[l+5]*aa+points[u+5]*bb+points[f+5]*cc)*th)));
           const k2=(q*tw+s)*4,alpha=t[k2+3]/255;
           if(!alpha)continue;
           const prev=(1-alpha)*data[p+3]/255,total=alpha+prev;
           for(let m=0;m<3;m++)data[p+m]=(t[k2+m]*alpha+data[p+m]*prev)/total;
           data[p+3]=255*total;
         }else{
           const light=points[l+3]*aa+points[u+3]*bb+points[f+3]*cc;
           data[p]=r*light;data[p+1]=g*light;data[p+2]=b*light;data[p+3]=255;
         }
         z[k]=d
       }
     }
   }
 }
 let state="";
 return {
   setPixelRatio(_n:number){},
   setSize(x:number,y:number,_update:boolean){
    w=canvas.width=Math.max(1,Math.round(Math.min(x*1.35,1250)));h=canvas.height=Math.max(1,Math.round(w*y/(x||1)));
    base=ctx.createImageData(w,h);frame=ctx.createImageData(w,h);depth=new Float32Array(w*h);z=new Float32Array(w*h);dirty=true
   },
   render(scene:T.Scene,_camera:T.Camera){
     if(!w)return;
     scene.updateMatrixWorld(true);
     if(state!==scene.name){state=scene.name;dirty=true}
     if(dirty){
       z.fill(-Infinity);frame.data.fill(0);
       scene.traverseVisible(o=>{if(o instanceof T.Mesh&&!o.parent?.userData.dynamic)draw(o)});
       base.data.set(frame.data);depth.set(z);dirty=false
     }else{z.set(depth);frame.data.set(base.data)}
     scene.traverseVisible(o=>{if(o instanceof T.Mesh&&o.parent?.userData.dynamic)draw(o)});
     ctx.putImageData(frame,0,0)
   },
   dispose(){w=0}
 }
}
