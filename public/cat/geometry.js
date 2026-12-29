import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
export const V=(...a)=>new T.Vector3(...a), pi=Math.PI, tau=2*pi;
export const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(n,b)), smooth=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)};
export const mix=(a,b,t)=>a+(b-a)*t, sq=x=>x*x, gauss=(x,w)=>Math.exp(-sq(x/w));
let seed=83241;
export const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
export const mobile=matchMedia('(pointer:coarse)').matches||innerWidth<620;
const quality=mobile ? .48 : 1;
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
  float key=dot(n,normalize(vec3(-.48,.78,.62)));
  float fill=dot(n,normalize(vec3(.8,.3,.45)));
  float edge=pow(1.-clamp(dot(n,viewDir),0.,1.),2.6);
  float backL=max(0.,dot(n,normalize(vec3(-.96,.28,-.48))));
  float backR=max(0.,dot(n,normalize(vec3(.96,.46,-.57))));
  vec3 light=vec3(.214,.163,.212)+vec3(.96,.80,.68)*(.49+.51*key)+vec3(.168,.203,.311)*(.45+.55*fill);
  vec3 col=vCol*light;
  vec3 glow=(vec3(1.,.55,.238)*pow(backL,3.)+vec3(.64,.66,1.)*pow(backR,3.));
  float exposed=mix(smoothstep(.57,1.42,abs(vWorld.x)),1.,smoothstep(1.43,2.38,vWorld.y));
  exposed*=smoothstep(.018,.28,vWorld.y);
  exposed*=1.-.94*(1.-smoothstep(.68,1.14,abs(vWorld.x)))*smoothstep(1.86,2.1,vWorld.y)*(1.-smoothstep(2.42,2.67,vWorld.y));
  col*=.71+.29*smoothstep(.018,.212,vWorld.y);
  col+=exposed*glow*(.35+4.4*edge)*(sqrt(vCol)+.48)+edge*vec3(.034,.024,.038);
  gl_FragColor=vec4(col,1.);
  #include <colorspace_fragment>
 }`;
function coatShader(hair){
 return new T.ShaderMaterial({side:T.DoubleSide,vertexColors:true,
 vertexShader:`
 varying vec3 vCol,vN,vView,vWorld;
 ${hair?'attribute vec3 strand; attribute float breadth;':''}
 void main(){
   vec4 w=modelMatrix*vec4(position,1.);
   vN=mat3(modelMatrix)*normal; vView=cameraPosition-w.xyz;
   vCol=color;vWorld=w.xyz;
   ${hair?`vec3 crossDir=cross(vView,mat3(modelMatrix)*strand);
    w.xyz+=breadth*crossDir/max(length(crossDir),.0001);`:''}
   gl_Position=projectionMatrix*viewMatrix*w;
 }`,fragmentShader:lightShader})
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
 let areas=new Float32Array(id.length/3),total=0;
 for(let i=0;i<id.length;i+=3){
  let a=point(pos,id[i]),b=point(pos,id[i+1]),c=point(pos,id[i+2]);
  total+=.5*b.sub(a).cross(c.sub(a)).length();areas[i/3]=total;
 }
 let count=Math.floor(total*density*quality),xyz=new Float32Array(9*count),nn=new Float32Array(9*count),rgb=new Float32Array(9*count),directions=new Float32Array(9*count),widths=new Float32Array(count*3);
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
  const [dir,len,w,scatter=.19]=cfg;
  let d=dir.clone().normalize().add(V(rand()-.5,rand()-.5,rand()-.5).multiplyScalar(scatter)).multiplyScalar(len*(.54+.81*rand()));
  let col=paint?paint(p,u,v):interp(g.attributes.color);
  let light=.65+.62*rand(),width=w*(.53+.79*rand())/(mobile ? .78 : 1);
  n.addScaledVector(d,.7).normalize();
  for(let h=0;h<3;h++){
   let l=k*3+h;
   widths[l]=h==2?0:h?width:-width;
   p.toArray(xyz,l*3);if(h==2){xyz[l*3]+=d.x;xyz[l*3+1]+=d.y;xyz[l*3+2]+=d.z}
   n.toArray(nn,l*3);d.toArray(directions,l*3);
   let bright=light*(h==2?1.19:.90);
   rgb[l*3]=(col.r??col.x)*bright;rgb[l*3+1]=(col.g??col.y)*bright;rgb[l*3+2]=(col.b??col.z)*bright
  }k++
 }
 const geo=new T.BufferGeometry();
 for(let [name,array,size] of [['position',xyz,3],['normal',nn,3],['color',rgb,3],['strand',directions,3],['breadth',widths,1]])geo.setAttribute(name,new T.BufferAttribute(array.subarray(0,k*3*size),size));
 const hair=mesh(parent,geo,fluff);hair.raycast=()=>{};return hair
}
export function coat(parent,g,paint,density,groom){
 let skin=mesh(parent,colorGrid(g,paint),hide);
 if(density)fur(parent,g,density,groom,paint);return skin
}
export function oval(rx,ry,rz,deform=(p)=>p,n=80,m=52){
 return grid(n,m,(u,v)=>{let a=tau*(u-.5),b=pi*(v-.5);
 return deform(V(rx*Math.cos(b)*Math.sin(a),ry*Math.sin(b),rz*Math.cos(a)*Math.cos(b)),u,v)})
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
