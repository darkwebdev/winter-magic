import * as T from 'three';
import {V,clamp,smooth,mobile} from './geometry.js';

// Integrate visibility over the coat hemisphere once, in the resting pose.
// The two channels share the same depth samples until clothing is added.

export function bakeShade(cat,band,scarf){
 cat.updateMatrixWorld();
 const surfaces=[],clothes=[];
 function gather(obj,wearing=false){
  wearing ||= obj===band||obj===scarf;
  if(obj.isMesh&&obj.geometry.userData.coat){
   const {position,normal}=obj.geometry.attributes;
   const shade=new Float32Array(position.count*2);
   const p=position.clone().applyMatrix4(obj.matrixWorld);
   const n=normal.clone().applyNormalMatrix(new T.Matrix3().getNormalMatrix(obj.matrixWorld));
   (wearing?clothes:surfaces).push({obj,p:p.array,n:n.array,shade,index:new Int32Array(p.count),depth:new Float32Array(p.count)});
  }
  for(const child of obj.children)gather(child,wearing)
 }
 gather(cat);
 const size=256,scale=32,map=new Float32Array(size*size);
 function project({p,index,depth},x,y,z){
  for(let i=0,k=0;i<p.length;i+=3,k++){
   const a=p[i],b=p[i+1]-2.47,c=p[i+2];
   const u=128+Math.floor((x.x*a+x.y*b+x.z*c)*scale);
   const v=128+Math.floor((y.x*a+y.y*b+y.z*c)*scale);
   const j=index[k]=u+v*size,d=depth[k]=z.x*a+z.y*b+z.z*c;
   if(d>map[j])map[j]=d;
   if(d>map[j+1])map[j+1]=d;
   if(d>map[j+size])map[j+size]=d;
   if(d>map[j+1+size])map[j+1+size]=d
  }
 }
 function accumulate({n,shade,index,depth},dir,channel){
  for(let i=0,k=0;i<n.length;i+=3,k++){
   const facing=n[i]*dir.x+n[i+1]*dir.y+n[i+2]*dir.z;
   if(facing<=0)continue;
   const j=index[k],gap=Math.min(map[j],map[j+1],map[j+size],map[j+size+1])-depth[k];
   shade[k*2+channel]+=facing*smooth(.036,.122,gap)
  }
 }
 const samples=mobile?14:24;
 for(let i=0;i<samples;i++){
  const z=V().setFromSphericalCoords(1,Math.acos(1-(2*i+1)/samples),i*2.399963);
  const x=V(z.z,0,-z.x).normalize(),y=V().crossVectors(z,x);
  map.fill(-20);
  for(const item of surfaces)project(item,x,y,z);
  for(const item of surfaces)accumulate(item,z,0);
  for(const item of clothes)project(item,x,y,z);
  for(const item of surfaces)accumulate(item,z,1)
 }
 for(const {obj,shade} of surfaces){
  for(let i=0;i<shade.length;i++)shade[i]=1-.88*clamp(4.4*shade[i]/samples);
  const {geometry:g}=obj;
  g.setAttribute('lightAccess',new T.BufferAttribute(shade,2));
  const strands=g.userData.strands;
  if(!strands)continue;
  const roots=strands.userData.roots,light=new Uint8Array(roots.length*6);
  for(let j=0;j<roots.length;j++){
   const a=roots[j]*2;
   for(let h=0;h<3;h++){
    light[j*6+h*2]=255*shade[a];
    light[j*6+h*2+1]=255*shade[a+1]
   }
  }
  strands.setAttribute('lightAccess',new T.BufferAttribute(light,2,true));
  delete strands.userData.roots;
  delete g.userData.strands
 }
}
