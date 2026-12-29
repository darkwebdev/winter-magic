import * as T from 'three';
import {V,C,sq,gauss,smooth,tau,group,grid,coat,oval} from './geometry.js';
const {sin,cos,abs}=Math;
const buff=C(0xf3d3b9),dark=C(0x41343d),silver=C(0x9b8582);
const flow=(p,n)=>[V(.3*p.x,-1,-.25).addScaledVector(n,.62),.125,.006,.42];
function paw(parent,x,y,z,scale){
 let foot=group(parent,x,y,z);foot.scale.setScalar(scale);
 const arch=group(foot,0,.169,-.064);
 coat(arch,oval(.337,.201,.289,p=>{p.y=Math.max(p.y,-.16);return p},48,32),p=>buff.clone().lerp(silver,smooth(.13,-.126,p.z)*.65).multiplyScalar(.69+.26*smooth(-.15,.087,p.y)),2400,(p,n)=>[V(.24*p.x,-.77,.57).addScaledVector(n,.61),.051,.004,.42]);
 for(let i=-1;i<=1;i++){
  const toe=group(foot,i*.191,.143-.014*abs(i),.077-.041*abs(i));
  toe.rotation.z=.17*i;
  const g=oval(.159,.182-.02*abs(i),.261,p=>{p.y=Math.max(-.15,p.y);return p},36,23);
  coat(toe,g,p=>buff.clone().multiplyScalar((.46+.48*smooth(-.15,.06,p.y))*(1-.66*smooth(.072,.121,abs(p.x)))),1900,(p,n)=>[V(0,-.8,.4).addScaledVector(n,.83),.032,.004,.44])
 }
}
export function makeBody(parent){
 const torso=group(parent,0,1.291,-.156);
 coat(torso,oval(1.11,1.269,.95,p=>{p.x*=1-.16*p.y;p.z*=1-.069*p.y;p.z+=.105*gauss(p.x,.362)*gauss(p.y,.401)*smooth(.24,.57,p.z);return p}),p=>{
  let c=silver.clone().lerp(dark,smooth(-.21,.83,sin(17*p.y+3*sin(p.x*3)+cos(p.z*6)))*.74);
  let bib=abs(p.x)-.44-p.y*.36+.05*sin(25*p.x+7*p.y);
  c.lerp(buff,smooth(.23,-.104,bib)*smooth(.21,.62,p.z));
  return c.multiplyScalar((.21+.90*smooth(.558,.085,p.y))*(1-.51*gauss(p.x-.18,.169)*gauss(p.y-.243,.21)))
 },3700,(p,n)=>[V(p.x*.41,-1,-.225).addScaledVector(n,.83),.138+.085*smooth(.48,.92,p.z),.006,.41]);
 for(let s of [-1,1]){
  let back=group(parent,s*.989,.569,-.161);back.rotation.z=s*.251;
  coat(back,oval(.514,.676,.737,p=>{p.y=Math.max(p.y,-.523);return p}),p=>silver.clone().lerp(dark,.38+.39*cos(14*p.y+4*sin(4*p.z)+3*p.x)).multiplyScalar(.52+.38*smooth(-.5,.36,p.y)),3400,flow);
  paw(parent,s*1.065,.001,.439,.924);
  let arm=group(parent,s*.402,.903,.65);arm.rotation.z=-s*.12;arm.rotation.x=-.188;
  coat(arm,oval(.392,.836,.408,p=>{p.x*=1+.16*p.y;return p}),p=>{
   let phase=19*p.y+2.29*sq(p.x/.419)+.25*sin(p.x*24+p.z*6);
   let c=C(0xc0a49a).lerp(dark,.84*smooth(-.53,.81,cos(phase)));
   c.lerp(buff,smooth(-.465,-.735,p.y));return c.multiplyScalar((.20+.69*smooth(.73,.076,p.y))*(1-.48*gauss(p.x+s*.36,.066)))
  },3800,(p,n)=>[V(.21*p.x,-1,.012).addScaledVector(n,.58),.092,.005,.35]);
  paw(parent,s*.358,.003,.994,1.033);
 }
 return torso
}
export function makeTail(parent){
 const tail=group(parent,-.65,.43,-.65);
 let path=new T.CatmullRomCurve3([[0,0,0],[-.59,-.085,-.36],[-1.077,-.047,-.134],[-1.286,.048,.295],[-1.158,.23,.718],[-.94,.388,.862]].map(a=>V(...a)));
 let frames=path.computeFrenetFrames(90,false);
 let g=grid(56,90,(u,v)=>{
  let i=Math.round(v*90),r=(.316+.126*v)*Math.sqrt(1-sq(Math.max(0,(v-.756)/.244)));
  return path.getPointAt(v).addScaledVector(frames.normals[i],r*cos(tau*u)).addScaledVector(frames.binormals[i],r*sin(tau*u))
 });
 coat(tail,g,(p,u,v)=>C(0x977b73).lerp(dark,.18+.78*smooth(-.48,.65,cos(27*v+sin(u*tau)))).multiplyScalar(.72+.19*sin(p.y*4)),4200,(p,n,u,v)=>[path.getTangentAt(v).addScaledVector(n,.6),.156,.006,.48]);
 return tail
}
