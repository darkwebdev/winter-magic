import * as T from 'three';
export const dressed={value:0};
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
export const V=(...a)=>new T.Vector3(...a), pi=Math.PI, tau=2*pi;
export const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(n,b)), smooth=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)};
export const mix=(a,b,t)=>a+(b-a)*t, sq=x=>x*x, gauss=(x,w)=>Math.exp(-sq(x/w));
// Smooth variation in adjacent locks, at a coarser scale than individual fibers.
function hash(x,y){
 let h=Math.imul(x,73856093)^Math.imul(y,19349663);
 h=Math.imul(h^(h>>>16),0x45d9f3b);
 return (h^(h>>>16))/2147483648
}
export function noise(x,y){
 const i=Math.floor(x),j=Math.floor(y),u=smooth(0,1,x-i),v=smooth(0,1,y-j);
 return mix(mix(hash(i,j),hash(i+1,j),u),mix(hash(i,j+1),hash(i+1,j+1),u),v)
}
let seed=83241;
export const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
export const mobile=matchMedia('(pointer:coarse)').matches||innerWidth<620;
const quality=mobile ? .37 : 1;
export const group=(parent,x=0,y=0,z=0)=>{let g=new T.Group();g.position.set(x,y,z);parent.add(g);return g};
export function mesh(parent,g,m){let obj=new T.Mesh(g,m);parent.add(obj);return obj}
export function ball(parent,pos,radii,mat,n=32){
 let b=mesh(parent,new T.SphereGeometry(1,n,Math.ceil(n*.7)),mat);
 b.position.set(...pos);b.scale.set(...radii);return b
}
export const matte=(color,roughness=.85)=>new T.MeshStandardMaterial({color,roughness,side:T.DoubleSide});
export function grid(n,m,fn,flip=false){
 const g=new T.BufferGeometry(),pts=[],uv=[],idx=[];
 for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
  const u=i/n,v=j/m,p=fn(u,v);pts.push(p.x,p.y,p.z);uv.push(u,v);
  let a=j*(n+1)+i,b=a+1,c=a+n+1,d=c+1;
  if(i<n&&j<m)flip?idx.push(a,c,b,b,c,d):idx.push(a,b,c,b,d,c);
 }
 g.setIndex(idx);g.setAttribute('position',new T.Float32BufferAttribute(pts,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();return g
}
export function tube(parent,points,r,mat,segments=32,sides=10){
 const path=new T.CatmullRomCurve3(points.map(p=>Array.isArray(p)?V(...p):p));
 let frames=path.computeFrenetFrames(segments,false);
 const g=grid(sides,segments,(u,v)=>{
  let i=Math.round(v*segments),rad=typeof r=='function'?r(v):r;
  return path.getPointAt(v).addScaledVector(frames.normals[i],Math.cos(u*tau)*rad).addScaledVector(frames.binormals[i],Math.sin(u*tau)*rad);
 });
 return mesh(parent,g,mat)
}
export const C=hex=>new T.Color(hex);
const lightShader= `
 varying vec3 vCol, vN, vView, vWorld;
 void main(){
  vec3 n=normalize(vN);
  vec3 viewDir=normalize(vView);
  vec3 keyDir=normalize(vec3(-.72,.86,.75));
  float key=dot(n,keyDir);
  float fill=dot(n,normalize(vec3(.8,.33,.32)));
  float edge=pow(1.-abs(clamp(dot(n,viewDir),-1.,1.)),3.);
  float rim=max(0.,dot(n,normalize(vec3(.47,.67,-.82))));
  vec3 light=vec3(.252,.264,.279)+vec3(.744,.708,.67)*pow(max(0.,.26+.74*key),1.45)
    +vec3(.234,.246,.26)*max(0.,.46+.54*fill)+vec3(.468,.492,.526)*rim*rim;
  float ground=smoothstep(.018,.285,vWorld.y);
  vec3 col=vCol*light*(.45+.55*ground);
  // Scattered light passing through thin pink skin in the upper pinnae.
  float thin=smoothstep(.03,.13,vCol.r-vCol.g)*smoothstep(.59,.87,vCol.b/max(vCol.g,.001))*smoothstep(4.09,4.52,vWorld.y);
  float through=max(0.,dot(-n,normalize(vec3(.47,.67,-.82))));
  col+=thin*vec3(.232,.085,.064)*(.31+.69*through);
  col+=sqrt(vCol)*edge*ground*(.032+.31*rim+.107*max(0.,key));
  // Roll off the highlights on the pale guard hairs.
  vec3 shoulder=max(col-.74,vec3(0.));
  col=min(col,vec3(.74))+shoulder/(1.+shoulder*2.9);
  gl_FragColor=vec4(col,1.);
  #include <colorspace_fragment>
 }`;
function coatShader(hair){
 const material=new T.ShaderMaterial({side:T.DoubleSide,vertexColors:true,uniforms:{dressed},

 vertexShader:`
 varying vec3 vCol,vN,vView,vWorld;
 attribute vec2 lightAccess;uniform float dressed;
 #ifdef RUFF
  uniform mat4 neckFrame;
 #endif
 ${hair?'attribute vec3 strand; attribute float breadth;':''}
 void main(){
   vec4 w=modelMatrix*vec4(position,1.);
   mat3 frame=mat3(modelMatrix);
   #ifdef RUFF
    float lock=1.-smoothstep(-1.02,-.42,position.y);
    w=mix(w,neckFrame*vec4(position,1.),lock);
    frame=frame*(1.-lock)+mat3(neckFrame)*lock;
   #endif
   vN=frame*normal; vView=cameraPosition-w.xyz;
   vCol=color*mix(lightAccess.x,lightAccess.y,dressed);vWorld=w.xyz;
   ${hair?'vCol*=2.;':''}
   ${hair?`vec3 crossDir=cross(vView,frame*strand);
    w.xyz+=breadth*crossDir/max(length(crossDir),.0001);`:''}
   gl_Position=projectionMatrix*viewMatrix*w;
 }`,fragmentShader:lightShader})
 material.defaultAttributeValues.lightAccess=[1,1];return material
}
const hide=coatShader(false),fluff=coatShader(true);
export function colorGrid(g,paint){
 const pos=g.attributes.position,c=new Float32Array(pos.count*3),uv=g.attributes.uv;
 for(let i=0;i<pos.count;i++){
  const p=V().fromBufferAttribute(pos,i),color=paint(p,uv.getX(i),uv.getY(i));
  color.toArray(c,3*i);
 }
 g.setAttribute('color',new T.BufferAttribute(c,3));return g
}
// Scatter in proportion to triangle area. Each strand tapers to a point,
// with a base that faces the viewer even when the coat is seen edge-on.
export function fur(parent,g,density,groom,paint){
 let pos=g.attributes.position,norm=g.attributes.normal,uv=g.attributes.uv,id=g.index.array;
 const point=(attr,i)=>V().fromBufferAttribute(attr,i);
 let areas=new Float64Array(id.length/3),total=0;
 for(let i=0;i<id.length;i+=3){
  let a=point(pos,id[i]),b=point(pos,id[i+1]),c=point(pos,id[i+2]);
  total+=.5*b.sub(a).cross(c.sub(a)).length();areas[i/3]=total;
 }
 let count=Math.floor(total*density*quality),xyz=new Float32Array(9*count),nn=new Int8Array(9*count),rgb=new Uint8Array(9*count),directions=new Int8Array(9*count),widths=new Float32Array(count*3);
 const roots=new Uint32Array(count);
 let t=0,k=0;
 for(let j=0;j<count;j++){
  const target=(j+rand())/count*total;
  while(areas[t]<target)t++;
  let a=id[3*t],b=id[3*t+1],c=id[3*t+2],x=rand(),y=rand();if(x+y>1){x=1-x;y=1-y}
  let z=1-x-y;
  const interp=attr=>point(attr,a).multiplyScalar(x).addScaledVector(point(attr,b),y).addScaledVector(point(attr,c),z);
  let p=interp(pos),n=interp(norm).normalize();
  let u=uv?uv.getX(a)*x+uv.getX(b)*y+uv.getX(c)*z:0,v=uv?uv.getY(a)*x+uv.getY(b)*y+uv.getY(c)*z:0;
  let cfg=groom(p,n,u,v);if(!cfg)continue;
  roots[k]=x>y&&x>z?a:y>z?b:c;
  const [dir,len,w,scatter=.19]=cfg;
  let d=dir.clone().normalize().add(V(rand()-.5,rand()-.5,rand()-.5).multiplyScalar(scatter)).multiplyScalar(len*(.54+.81*rand()));
  let col=paint?paint(p,u,v):interp(g.attributes.color);
  let light=.847+.32*rand(),width=w*(.57+.89*rand())/(mobile ? .68 : 1);
  const tipped=rand()<.21;
  if(tipped)light*=.91;
  const tip=tipped ? .54 : 1.145;
  // Normals and strand tangents need only a direction. Pack them as signed
  // bytes, and store linear reflectance with room for bright individual hairs.
  n.addScaledVector(d,.7).setLength(127);
  const tangent=d.clone().setLength(127);
  for(let h=0;h<3;h++){
   let l=k*3+h;
   widths[l]=h==2?0:h?width:-width;
   p.toArray(xyz,l*3);if(h==2){xyz[l*3]+=d.x;xyz[l*3+1]+=d.y;xyz[l*3+2]+=d.z}
   n.toArray(nn,l*3);tangent.toArray(directions,l*3);
   let bright=127.5*light*(h==2?tip:1.012);
   rgb[l*3]=clamp(Math.round((col.r??col.x)*bright),0,255);
   rgb[l*3+1]=clamp(Math.round((col.g??col.y)*bright),0,255);
   rgb[l*3+2]=clamp(Math.round((col.b??col.z)*bright),0,255)
  }k++
 }
 const geo=new T.BufferGeometry();
 for(let [name,array,size] of [['position',xyz,3],['normal',nn,3],['color',rgb,3],['strand',directions,3],['breadth',widths,1]])geo.setAttribute(name,new T.BufferAttribute(array.subarray(0,k*3*size),size,array.BYTES_PER_ELEMENT===1));
 if(g.userData.coat){
  g.userData.strands=geo;geo.userData.roots=roots.subarray(0,k)
 }
 const hair=mesh(parent,geo,fluff);hair.raycast=()=>{};return hair
}
export function coat(parent,g,paint,density,groom){
 g.userData.coat=true;
 let skin=mesh(parent,colorGrid(g,paint),hide);
 if(density)fur(parent,g,density,groom,paint);return skin
}
// Batch rigid details only. Eyelids, bell, ears and tail keep their own transforms.
export function batchDetails(parent,material){
 const parts=parent.children.filter(child=>child.material===material);
 if(parts.length<2)return;
 const pieces=parts.map(part=>{
  part.updateMatrix();
  return part.geometry.applyMatrix4(part.matrix)
 });
 const batch=mesh(parent,mergeGeometries(pieces),material);
 batch.raycast=parts[0].raycast;
 parent.remove(...parts);
 for(const piece of pieces)piece.dispose()
}

// Surface nets. A single shared vertex per intersected cell keeps blends smooth.
export function surface(field,step,nx,ny,nz,x0,y0,z0){
 let dims=[1,nx,nx*ny],size=nx*ny*nz;
 let f=new Float32Array(size),vid=new Int32Array(size),points=[],indices=[],uv=[];
 const at=(x,y,z)=>x+nx*(y+ny*z),world=(x,y,z)=>[x0+x*step,y0+y*step,z0+z*step];
 for(let z=0;z<nz;z++)for(let y=0;y<ny;y++)for(let x=0;x<nx;x++)f[at(x,y,z)]=field(x0+x*step,y0+y*step,z0+z*step);
 const corners=[0,1,nx,nx+1,nx*ny,nx*ny+1,nx*ny+nx,nx*ny+nx+1];
 for(let z=0;z<nz-1;z++)for(let y=0;y<ny-1;y++)for(let x=0;x<nx-1;x++){
  let h=at(x,y,z),count=0,sx=0,sy=0,sz=0;
  for(let a=0;a<8;a++)for(let k=0;k<3;k++){
   let bit=1<<k;if(a&bit)continue;
   let p=f[h+corners[a]],q=f[h+corners[a|bit]];if((p<0)===(q<0))continue;
   let t=p/(p-q);count++;sx+=(a&1)+(k===0?t:0);sy+=((a>>1)&1)+(k===1?t:0);sz+=((a>>2)&1)+(k===2?t:0)
  }
  if(!count)continue;
  vid[h]=points.length/3;points.push(...world(x+sx/count,y+sy/count,z+sz/count));uv.push(0,0);
  for(let k=0;k<3;k++){
   if((f[h]<0)===(f[h+dims[k]]<0))continue;
   let j=dims[(k+1)%3],l=dims[(k+2)%3];
   let a=vid[h],b=vid[h-j],c=vid[h-j-l],d=vid[h-l];
   if(f[h]<0)indices.push(a,b,c,a,c,d);else indices.push(a,d,c,a,c,b)
  }
 }
 let g=new T.BufferGeometry();g.setIndex(indices);g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();return g
}
