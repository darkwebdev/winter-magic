import * as T from 'three';
import {V,C,sq,gauss,smooth,mix,clamp,tau,group,grid,coat,surface,rand,mobile,noise} from './geometry.js';
const {sin,cos,abs,min,max,sqrt}=Math;
const blend=(a,b,k)=>min(a,b)-.25*k*sq(max(0,1-abs(a-b)/k));
const white=C(0xfffefa),silver=C(0xd3d4d3),ash=C(0x616365);

// Horizontal sections, from the pelvis up to the nape, and from wrist to scapula.
// y, half width, rear and front extents, lateral offset
const trunk=[
 [-.15,.22,-1.09,-.59,0],[.116,.771,-1.504,-.068,0],[.46,1.025,-1.731,.34,0],
 [1,1.093,-1.782,.55,0],[1.54,1.041,-1.663,.86,0],[2.05,.964,-1.451,1.216,0],
 [2.41,.938,-1.106,1.373,0],[2.73,.896,-.717,1.446,0],
 [3.02,.856,-.413,1.416,0],[3.32,.831,-.177,1.402,0],[3.64,.828,-.019,1.398,0],[4.13,.714,.166,1.45,0]
];
const limb=[
 [.046,.09,.78,.96,.216],[.29,.183,.64,1.058,.221],[.61,.192,.612,1.038,.232],
 [1.01,.213,.531,1.014,.269],[1.43,.232,.36,1.034,.328],
 [1.72,.285,.202,1.058,.416],[2.19,.331,.077,1.152,.49],
 [2.57,.28,.05,.97,.487],[2.87,.02,.38,.45,.37]
];
function section(rows,y){
 let i=0;
 while(i<rows.length-2&&rows[i+1][0]<y)i++;
 const a=rows[i],b=rows[i+1],prev=rows[i-1]||a,next=rows[i+2]||b;
 const h=b[0]-a[0],t=clamp((y-a[0])/h);
 const [w,rear,front,x]=[1,2,3,4].map(k=>mix(a[k],b[k],t*t*(3-2*t))+
  h*t*(1-t)*((1-t)*(b[k]-prev[k])/(b[0]-prev[0])-t*(next[k]-a[k])/(next[0]-a[0])));
 return {w,z:(rear+front)/2,d:(front-rear)/2,x,cap:max(rows[0][0]-y,y-rows.at(-1)[0])}
}
const distance=(a,x,z)=>max(a.cap,(sqrt(sq((x-a.x)/a.w)+sq((z-a.z)/a.d))-1)*min(a.w,a.d));
function ellipsoid(x,y,z,w,h,d){
 return (sqrt(sq(x/w)+sq(y/h)+sq(z/d))-1)*min(w,h,d)
}
function bodyField(){
 const slices=new Map();
 return (x,y,z)=>{
  x=abs(x);
  if(!slices.has(y))slices.set(y,[section(trunk,y),section(limb,y)]);
  const [chest,arm]=slices.get(y);
  let d=distance(chest,x,z)+.23*smooth(2.771,3.2,y);
  if(y<2.32){
   const knee=ellipsoid(x-.774+.141*(y-1),y-.874-.221*(z+.43),z+.492-.167*(y-.88),.593,.928,1.059);
   const hock=ellipsoid(x-.79,y-.303,z+.61,.442,.34,.834);
   d=blend(d,blend(knee,hock,.243),.187);
  }
  if(y<2.95&&z>-.35){
   let leg=distance(arm,x,z);
   if(y<.54){
    // Metacarpal pad and four slightly staggered digits.
    let foot=(cx,cz,size)=>{
     let u=(x-cx)/size,v=(z-cz)/size,h=y/size;
     let f=ellipsoid(u,h-.165,v,.213,.153,.29);
     for(let i=0;i<4;i++){
      let a=i-1.5;
      f=blend(f,ellipsoid(u-.099*a,h-.126+.013*abs(a),v-.179+.041*sq(a),.077,.127,.162),.033)
     }
     return f*size
    };
    leg=blend(leg,foot(.216,.962,1),.093);
    d=blend(d,foot(.571,.316,.94),.088)
   }
   d=blend(d,leg,.06+.125*smooth(1.19,2.41,y))
  }
  return max(d,.009-y,y-3.18)
 }
}
const lean=(y,z)=>.106*smooth(1.24,3.54,y)-.075*smooth(.65,-.48,z)*smooth(2.6,.69,y);
export function ruff(y,angle){
 const {w,d,z}=section(trunk,y),inset=.095*smooth(2.763,2.51,y);
 const depth=z+(d-inset)*cos(angle);
 return V((w-inset)*sin(angle)+lean(y,depth),y,depth)
}
export function bodyColor(p){
 return markings({x:p.x-lean(p.y,p.z),y:p.y,z:p.z})
}
function markings(p){
 const {x,y,z}=p,a=abs(x),j=.023*sin(23*x+11*z+5*y)+.015*sin(31*y+22*z)+.011*sin(47*z+36*x);
 const locks=noise(26*x+17*z,11*y-8*z);
 let c=silver.clone();
 // The saddle follows the dorsal midline. Broader, scattered tips at
 // its edges carry the pigment partway down the ribs.
 const dorsal=smooth(.32,-.43,z-.88*max(y-2.27,0));
 const grain=noise(47*x+16*z,31*y-17*z);
 const tick=noise(84*x+69*z,48*y-38*z);
 const center=x+.018*sin(6*y+z*2)+.015*locks;
 const spine=gauss(center,.284+.026*sin(4*y+z*3)+.038*grain);
 const saddle=gauss(center,.619);
 const fleck=clamp(.45*grain+.47*tick+.27*locks,-.54,.56);
 const ridge=dorsal*(spine*.506+saddle*(.276+.565*fleck));
 const flank=smooth(.613,.034,z)*smooth(.12,.67,y);
 // Guide the tabby lines down the curved flanks, bending over the hip.
 const along=z+.274*y-.31*sq(y-1.42)+.161*sin(3.2*y+1.6*z)+.174*sq(a-.91);
 const phase=21.5*along+1.24*sin(4.44*z+2.7*y+x)+.45*locks+.23*grain;
 const bars=smooth(-.59,.978,cos(phase));
 const broken=clamp(.57+.57*noise(along*4.4+x,y*3.48-x*1.6)+.25*grain);
 const side=smooth(.18,.88,a);
 const pigment=ridge+flank*(.136+.13*fleck+.395*bars*broken*side);
 c.lerp(ash,clamp(pigment,0,.91));
 let bib=smooth(.16,.97,z)*smooth(1.09,.355,a+.043*sin(y*8)+j);
 const skirt=smooth(.91,.303,y+j+.044*locks)*smooth(.49,.912,a)*smooth(-1.27,-.32,z);
 c.lerp(white,max(bib,.93*skirt));
 c.lerp(white,smooth(-.23,.57,z)*smooth(1.04,.346,a)*smooth(2.23,1.43,y));
 let h=y-.31*a*a+j+.021*locks+.028*sin(x*6);
 let rings=gauss(h-2.52,.053)+.64*gauss(h-2.105,.056)+.39*gauss(h-1.848,.059);
 c.lerp(ash,.69*rings*smooth(.28,.92,z)*(.56+.44*smooth(.04,.44,a)));
 let fore=smooth(.45,.71,z)*smooth(2.15,1.57,y);
 const u=a-.211-.1*max(0,y-.61);
 let stripes=smooth(-.43,1,cos(20*(y-.76*u*u+.11*u+j)-2.4*z+.38*sin(8*y+x)));
 c.lerp(white,fore*(.35+.65*smooth(.118,-.142,u)));
 c.lerp(ash,fore*stripes*smooth(.22,.51,y)*smooth(-.147,.134,u)*.62);
 c.lerp(white,smooth(.43,.177,y)*smooth(-.03,.47,z)*.89);
 // The shoulder blade and folded thigh change the direction of the ticking.
 let fold=z-.392+.43*(y-1.402)+.19*sq(y-1.47);
 c.lerp(ash,.59*gauss(fold,.147)*gauss(y-1.7,.67)*smooth(.49,.778,a));
 c.lerp(ash,.457*gauss(fold+.181,.078)*gauss(y-2.27,.39)*smooth(.43,.78,a));
 let occlusion=(1-.23*gauss(x,.082)*smooth(1.77,.82,y))*(1-.33*gauss(z-.46,.171)*gauss(y-.89,.72));
 occlusion*=1-.157*smooth(2.7,3.44,y)*smooth(.412,1.23,z);
 if(y<.29&&z>.42){
  let q=abs(a-(z>.83?.216:.571));
  occlusion*=1-.52*(gauss(q,.014)+gauss(q-.10,.014))*smooth(.265,.12,y)*smooth(.13,.25,z-(z>.83?.962:.316))
 }
 return c.multiplyScalar(occlusion*(1+.101*locks+.071*noise(53*x+39*z,21*y-22*z)+.039*sin(32*x+sin(18*y)+z*18)+.039*sin(40*y+32*z)+.039*cos(74*x+sin(18*y)+z*36)))
}
export function groom(p,n){
 const {x,y,z}=p,leg=smooth(.25,.68,z)*smooth(1.99,1.29,y),paw=smooth(.42,.14,y)*smooth(.25,.64,z);
 let swirls=.235*noise(x*31+z*22,y*14-z*9)+.127*sin(23*y+11*z+sin(21*x))+.114*sin(63*x+y*19)+.106*sin(29*x-9*y+13*z);
 const flank=gauss(y-1.2,.573)*gauss(z+.42,.838)*smooth(.58,1.12,abs(x));
 let d=V(x*(.37+swirls),-1+swirls,-.81+swirls+.13*noise(y*10,x*11-z*12));
 const skirt=smooth(.927,.228,y)*smooth(.48,.944,abs(x))*smooth(-1.25,-.28,z);
 d.z-=.94*flank;d.y+=.49*flank-.37*skirt;
 d.z+=smooth(.55,1.15,z)*.59+.66*leg+1.23*paw;
 d.addScaledVector(n,-d.dot(n)).normalize().addScaledVector(n,.29+.47*rand());
 return [d,(.094+.061*skirt+.045*swirls-.037*leg-.032*paw+.022*gauss(y-2.36,.63)*smooth(.46,1.2,z)),.00211-.00054*paw,.34]
}
export function makeBody(parent){
 const torso=group(parent);
 const step=mobile ? .034 : .026;
 const g=surface(bodyField(),step,2*Math.ceil(1.546/step)+1,Math.ceil(3.43/step),Math.ceil(3.54/step),-Math.ceil(1.546/step)*step,-.117,-1.89);
 // The weight rests slightly to one side. Keep the markings in local coordinates.
 const pos=g.attributes.position;
 for(let i=0;i<pos.count;i++){
  pos.setX(i,pos.getX(i)+lean(pos.getY(i),pos.getZ(i)))
 }
 g.computeVertexNormals();
 coat(torso,g,bodyColor,10900,groom);
 return torso
}
export function makeTail(parent){
 const tail=group(parent,-.07,.394,-1.34);
 const path=new T.CatmullRomCurve3([[0,0,0],[-.05,-.101,-.48],[-.39,-.162,-.963],[-1.02,-.159,-1.102],[-1.59,-.158,-.821],[-1.876,-.191,-.36],[-1.95,-.232,.072]].map(a=>V(...a)));
 tail.userData.shadow=path.getSpacedPoints(10);
 const frames=path.computeFrenetFrames(138,false);
 let g=grid(56,138,(u,v)=>{
  let i=Math.round(v*138),r=(.207-.027*v-.021*smooth(.76,.963,v))*sqrt(max(0,1-sq(max(0,(v-.931)/.069))));
  return path.getPointAt(v).addScaledVector(frames.normals[i],r*cos(tau*u)).addScaledVector(frames.binormals[i],r*sin(tau*u))
 });
 coat(tail,g,(p,u,v)=>{
  const t=v+.009*noise(cos(u*tau)*6+sin(tau*u)*3,v*24)+.012*sin(u*tau*2+v*17)+.005*sin(7*tau*u);
  const top=smooth(-.323,-.032,p.y),tip=smooth(.806,.958,t);
  const bands=smooth(-.76,.94,cos(39*t+2.36));
  const c=C(0xeeefec).lerp(ash,(.102+.69*top)*(.182+.787*bands));
  // The darkest guard hairs gradually take over from the last dorsal band.
  return c.lerp(C(0x44464a),tip*(.982+.018*top)).multiplyScalar(.79+.21*top)
 },11900,(p,n,u,v)=>{
  const finish=smooth(.869,1,v);
  const flow=path.getTangentAt(v).addScaledVector(n,.47+.37*rand()-.212*finish);
  return [flow,.12-.055*finish,.00232,.302]
 });
 return tail
}
