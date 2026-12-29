import * as T from 'three';
import {ruff,bodyColor,groom} from './body.js';
import {V,C,dressed,clamp,sq,gauss,smooth,mix,rand,pi,tau,group,grid,mesh,ball,tube,matte,coat,batchDetails,mobile,noise} from './geometry.js';
const {sin,cos,abs,pow,sqrt,max,min,sign}=Math;
const ivory=C(0xfffefa),charcoal=C(0x37393b),silver=C(0xd1d2d0);
const dome=y=>y>0?pow(max(0,1-pow(y/.715,2.6)),1/2.15):sqrt(max(0,1-sq(y/.807)));
const width=y=>(.9-.05*y+.17*gauss(y+.27,.33)+.17*gauss(y+.57,.2)+.075*gauss(y-.17,.26))*dome(y);
const depth=y=>.746*(y>0?sqrt(max(0,1-pow(y/.715,2.4))):sqrt(max(0,1-sq(y/.807))));
const eyeY=.063;
const aperture=x=>clamp((abs(x)-.21)/.276);
const arch=t=>sqrt(max(0,4*t*(1-t)));
const slant=.018;
const lidTop=t=>eyeY+slant*(t-.5)+.096*arch(t)*(.86+.2*t);
const lidBottom=t=>eyeY+slant*(t-.5)-.112*arch(t)*(1.04-.08*t);
const cornea=(x,y)=>.459+sqrt(max(.001,.24**2-sq(abs(x)-.301)-sq(y-eyeY-.009)));
function faceZ(x,y){
 x=abs(x);
 const f=sqrt(max(0,1-sq(x/(width(y)||.0001))));
 const jowl=.17*gauss(x-.56,.3)*gauss(y+.3,.27);
 const brow=.066*gauss(x-.372,.256)*gauss(y-.206-.141*(x-.35),.11);
 const muzzle=.11*gauss(x,.27)*gauss(y+.4,.2)+.29*gauss(x-.21,.225)*gauss(y+.4,.17)-.018*gauss(x,.115)*gauss(y+.272,.082);
 const bridge=.115*Math.exp(-pow(x/.165,4))*gauss(y+.17,.22)+.091*gauss(x,.104)*gauss(y+.237,.106);
 const chin=.45*gauss(x,.29)*gauss(y+.62,.15)+.07*gauss(x,.34)*gauss(y-.3,.2);
 const cleft=.052*gauss(x,.027)*gauss(y+.389,.09)+.02*gauss(y+.495+.06*smooth(.03,.16,x),.024)*gauss(x,.17);
 const base=depth(y)*f+f*f*(jowl+brow+muzzle+bridge+chin-cleft);
 const t=aperture(x),dy=y-mix(lidBottom(t),lidTop(t),.5);
 const d=Math.hypot((x-.348)/.14,dy/.1);
 const socket=.05*gauss(x-.348,.194)*gauss(dy,.123);
 let z=base-socket;
 const k=min(1,1.06/max(d,.001)),mid=y-dy;
 const lip=cornea(.348+(x-.348)*k,mid+dy*k)-.014+.012*gauss(d-1.2,.16);
 return mix(z,lip,smooth(1.95,1.02,d))
}
// A single loft runs from the crown down past the jaw to the shoulders.
// Blend higher at the back to keep the curve of the nape unbroken.
const rest=new T.Matrix4().makeRotationZ(-.126).setPosition(.13,3.744,.87);
const local=rest.clone().invert();
function neckWeight(y,a){
 const front=smooth(.12,.98,cos(a)),back=smooth(.15,-.94,cos(a));
 return smooth(-.36-.189*front+.751*back,-.8+.045*front+.52*back,y)
}
function headShape(u,v){
 const a=tau*(u-.5),y=v<.61?mix(-1.36,.017,v/.61):.017+.697*sin((v-.61)/.39*pi/2);
 const x=width(y)*sin(a);
 const p=V(x,y,cos(a)>0?faceZ(x,y):1.086*depth(y)*cos(a));
 const w=neckWeight(y,a);
 if(!w)return p;
 const level=3.744+y-.126*sin(a)*.863*smooth(-1.2,-.33,y);
 return p.lerp(ruff(level,a).applyMatrix4(local),w)
}
function ruffBlend(p,u){
 const a=tau*(u-.5);
 return neckWeight(p.y,a)
}
const ripple=(x,y,z)=>.009*sin(35*x+14*y+6*z)+.005*sin(77*x-27*y+z*13)+.004*sin(114*x+51*y);
// Measure length continuously along the sagittal arc so that markings
// crossing the crown do not reverse or terminate at the top.
function crown(c,p){
 const {x,y,z}=p;
 if(abs(x)>.51||y<-.63||(z>0&&y<.059))return c;
 const arc=Math.atan2(y,z)+(y<0?tau:0);
 const fine=noise(102*x,arc*17),tuft=noise(37*x,arc*5);
 const a=abs(x+.01*tuft+.006*fine+.006*sin(arc*14+37*x));
 const brow=gauss(arc-.36,.319);
 const span=.204+.114*smooth(.28,1.27,arc)-.145*smooth(1.81,3.54,arc);
 const q=(a+.011*sin(8*arc+12*x))/span;
 const end=.113+.074*gauss(a-.091,.042)+.113*smooth(.165,.291,a);
 const fade=smooth(end-.051,end+.113,y+.021*tuft);
 const mask=smooth(1.69,.75,q)*(z>.21?fade:smooth(-.635,-.245,y));
 const fork=q-.278*brow*gauss(q-.57,.39);
 const channels=abs(sin(pi*(3.41*fork+.132*sin(arc*6+19*x))));
 const line=gauss(channels,.603+.085*tuft);
 const broken=clamp(.823+.298*noise(x*28,arc*7)+.142*fine);
 const forkLine=gauss(a-.054-.095*brow,.028)*gauss(arc-.43,.338);
 const center=gauss(a-.013-.029*brow,.047)*gauss(arc-.47,.53);
 const pigment=clamp(.309+.102*tuft+.138*fine+.711*broken*line+.244*center+.28*forkLine);
 return c.lerp(charcoal,mask*pigment*.96)
}
function pattern(p,u){
 const w=ruffBlend(p,u);
 const c=w===1?bodyColor(p.clone().applyMatrix4(rest)):markings(p);
 if(w>0&&w<1)c.lerp(bodyColor(p.clone().applyMatrix4(rest)),w);
 return crown(c,p)
}
function markings(p){
 const {x,y,z}=p,a=abs(x),j=ripple(x,y,z),h=y+j,f=smooth(.03,.54,z);
 let c=silver.clone();
 const locks=noise(35*x+14*z,17*y-9*z);
 if(z<.38){
  let lines=cos(h*27+3*sin(3*x)+sin(z*6));
  c.lerp(charcoal,.23*smooth(-.36,.97,lines)*smooth(.38,-.16,z)*smooth(.72,.18,y)*smooth(.18,.48,a));
  c.lerp(charcoal,.25*smooth(.0,-.55,z)*gauss(x,.24))
 }
 if(f>0){
  const brow=gauss(a-.424,.317)*gauss(h-.235-.18*(a-.41),.147);
  const cheeks=smooth(.14,.46,a)*gauss(h+.205,.254);
  c.lerp(C(0xaeb0ae),.5*f*smooth(.02,.3,y)*(1-.5*brow));
  c.lerp(ivory,clamp(.42*f*brow+.5*smooth(-.04,.36,z)*cheeks));
  let cheek=h+.021*locks+.131-.38*(a-.37)+.17*sq(a-.4);
  c.lerp(charcoal,smooth(.1,.34,z)*smooth(.161,.321,a)*(.72*gauss(cheek,.049)+.39*gauss(cheek+.111,.037)+.17*gauss(cheek+.217,.048))*(1-.45*smooth(.398,.81,a)));
  c.lerp(ivory,f*smooth(-.082,-.279,h-.082*cos(7*a))*smooth(.831,.389,a));
  c.lerp(ivory,.96*gauss(a-.222,.21)*gauss(h+.32,.164)*f);
  let t=aperture(a),dy=y-mix(lidBottom(t),lidTop(t),.5);
  let d=Math.hypot((a-.348)/.14,dy/.1);
  c.lerp(ivory,.8*f*gauss(d-1.33,.2));
  c.lerp(charcoal,.22*f*gauss(y-lidTop(t)-.03,.016)*gauss(a-.33,.1));
  c.lerp(charcoal,.46*f*gauss(a-.247,.096)*gauss(h+.122,.076));
  c.lerp(charcoal,.36*f*gauss(h+.156-.29*(a-.32),.033)*gauss(a-.348,.183));
  const lower=lidBottom(t)-y;
  c.lerp(ivory,f*smooth(.178,.26,a)*smooth(.593,.497,a)*gauss(lower-.041+.004*locks,.022));
  c.lerp(charcoal,(.53+.15*locks+.12*noise(x*101,y*59))*f*gauss(a,.108)*gauss(h+.084,.24));
  c.lerp(charcoal,.38*f*gauss(a-.147-.17*y,.036)*gauss(h+.093,.152));
  c.lerp(charcoal,f*.77*smooth(1.26,1.025,d)*(1-.59*smooth(.011,.041,lower)));
  c.lerp(charcoal,f*.97*gauss(a-.178-.19*(h+.04),.027)*gauss(h+.006,.081));
  c.multiplyScalar(1-.55*f*gauss(a-.181,.03)*gauss(y-.006,.058));
  c.lerp(charcoal,.96*f*gauss(a,.104)*gauss(h+.219,.041));
  c.multiplyScalar(1-.39*gauss(a-.062,.061)*gauss(y+.255,.035)*f);
  for(let row=0;row<3;row++){
   let whiskers=gauss(y+.298+.041*row-.13*(a-.23)+.48*j,.009)*gauss(a-.267,.097);
   c.lerp(charcoal,.64*f*whiskers)
  }
  let seam=gauss(y+.489+.062*smooth(.03,.16,a),.017)*smooth(.2,.13,a);
  c.multiplyScalar(1-.45*f*seam-.88*f*gauss(x,.028)*gauss(y+.396,.081))
 }
 return c.multiplyScalar((.96+.04*smooth(-.838,-.647,y))*(1+.107*locks+.074*noise(75*x+33*z,39*y-z*32)+.041*sin(37*y+12*x+3*sin(21*x+z))+.054*sin(78*x-18*y+28*z+sin(52*y))))
}
function headFur(p,n,u){
 const blend=ruffBlend(p,u);
 if(blend>0){
  const [down,length,breadth,scatter]=groom(p.clone().applyMatrix4(rest),n.clone().transformDirection(rest));
  down.transformDirection(local);
  if(blend===1)return [down,length,breadth,scatter];
  const [dir,l,w,j]=faceFur(p,n);
  return [dir.lerp(down,blend),mix(l,length,blend),mix(w,breadth,blend),mix(j,scatter,blend)]
 }
 return faceFur(p,n)
}
function faceFur(p,n){
 const {x,y,z}=p,a=abs(x),front=smooth(.18,.614,z);
 let t=aperture(x),dy=y-mix(lidBottom(t),lidTop(t),.5);
 let eye=Math.hypot((a-.348)/.14,dy/.1);
 if(z>.37&&eye<1.066)return null;
 let short=clamp(smooth(2.37,1.02,eye)+gauss(a,.31)*gauss(y+.267,.32)*1.28)*front;
 let side=smooth(.35,.8,a)*smooth(.46,.0,y),up=smooth(-.064,.19,y);
 let wave=.19*sin(29*y+sin(11*x+15*z)+2*sin(13*y+7*x));
 wave+=.214*noise(42*x+11*z,19*y-9*z)+.095*sin(65*x+11*sin(y*17+z*3));
 let d=V(x*.89,-.82+up*.64+wave,-.8);
 if(z>0)d.lerp(V(x*(2.18-up*1.52),-.53+up*1.71+.24*cos(10*x+6*y)+.29*side+wave+1.17*gauss(x,.145)*gauss(y+.119,.203),-.32),front);
 d.addScaledVector(n,-d.dot(n)).normalize().addScaledVector(n,.22+.38*rand());
 const root=smooth(.27,.42,y)*smooth(.27,.42,a)*smooth(-.25,.02,z);
 if(root>0)d.lerp(V(x*.75,1,.12),.8*root);
 return [d,(.1*root*(.3+rand())+.052+.026*side+.014*smooth(-.38,-.76,y)+.012*wave)*(1-.55*short),(.0019-.0007*short),.34]
}
function eye(parent,s){
 const mat=new T.ShaderMaterial({side:T.DoubleSide,
 vertexShader:`varying vec3 P,E;
 void main(){
  P=position; E=(cameraPosition-(modelMatrix*vec4(position,1.)).xyz)*mat3(modelMatrix);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`,
 fragmentShader:`
 varying vec3 P,E;
 float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
 float noise(vec2 p){
  vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
 }
 void main(){
  float s=sign(P.x);
  vec3 n=normalize(P-vec3(s*.301,.072,.459)),v=normalize(E);
  vec3 ray=refract(-v,n,.738);
  vec2 p=P.xy-vec2(s*.346,.084)+ray.xy*max(.0,P.z-.628);
  float d=length(p),a=atan(p.y,p.x);
  float cells=noise(p*218.)+.53*noise(p*487.);
  float fibers=noise(vec2(51.*a+cells,d*36.))+.55*noise(vec2(a*22.,d*53.));
  vec3 iris=mix(vec3(.107,.156,.043),vec3(.296,.285,.09),.45*fibers+.23*cells);
  iris*=.49+.58*cells+.26*sin(d*86.+fibers);
  iris+=vec3(.148,.134,.066)*(1.-smoothstep(.028,.115,d))*(.62+.48*fibers);
  iris=mix(iris,vec3(.023,.026,.008),smoothstep(.113,.157,d+.006*fibers));
  float slit=length(vec2(p.x/.026,p.y/.074));
  vec3 col=mix(vec3(.0017,.003,.0024),iris,smoothstep(.86,1.12,slit));
  float u=clamp((abs(P.x)-.21)/.276,0.,1.);
  float h=.063+.018*(u-.5)+.096*sqrt(4.*u*(1.-u))*(.86+.2*u)-P.y;
  col*=.13+.93*smoothstep(-.016,.113,h);
  vec3 optic=normalize(n-vec3(s*.191,-.014,0.));
  vec3 r=reflect(-v,optic);
  float fres=pow(1.-max(0.,dot(n,v)),4.);
  col+=vec3(.053,.081,.099)*(.32+fres)*smoothstep(.015,.72,r.y);
  vec2 w=(r.xy-vec2(-.225,.174))*vec2(1.14,.86);
  float sky=(1.-smoothstep(.058,.118,length(w)+.018*cells))*(.28+.72*smoothstep(.0,.032,abs(w.x+.017)));
  sky+=.45*(1.-smoothstep(.014,.055,length(w-vec2(.066,-.116))));
  col+=vec3(1.,.965,.876)*sky*smoothstep(.22,.6,r.z)*.73;
  col+=vec3(.56,.71,.86)*pow(max(0.,dot(r,normalize(vec3(.303,.242,1.)))),420.);
  gl_FragColor=vec4(col,1.);
  #include <colorspace_fragment>
 }`});
 const rim=matte(0x191513,.52),layers=[];
 // Small recessed inner canthus at the end of the lower lid.
 const duct=grid(15,9,(u,v)=>{
  const x=.18+.046*u,y=.001+.026*u+.02*arch(u)*(v-.44);
  return V(s*x,y,faceZ(x,y)+.004+.004*sin(pi*v))
 });
 mesh(parent,duct,matte(0x392724,.32));
 function layer(material,cols,rows,fn){
  const g=grid(cols,rows,()=>V());mesh(parent,g,material);
  layers.push(b=>{
   const pos=g.attributes.position;
   for(let j=0,k=0;j<=rows;j++)for(let i=0;i<=cols;i++,k++){
    const u=.5-.5*cos(pi*i/cols),v=j/rows;
    const top=mix(lidTop(u),lidBottom(u),b);
    const [x,y,offset]=fn(u,v,top,b);
    pos.setXYZ(k,x*s,y,cornea(x,y)+offset)
   }
   pos.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere()
  })
 }
 layer(mat,54,24,(u,v,t)=>[.21+.276*u,mix(lidBottom(u),t,v),.001]);
 for(let dir of [-1,1])layer(rim,64,6,(u,v,t)=>{
  const y=dir===1?t:lidBottom(u),w=dir===1?.0095:.0105;
  return [.21+.276*u+(2*u-1)*(.012*v-.001),y+dir*w*(v-.09)*arch(u),.004+.004*sin(pi*v)]
 });
 // Grow the upper lid out of the brow. The outer fold stays attached to
 // the skull while the wet margin slides over the cornea.
 const lid=grid(52,12,()=>V());
 const skin=mesh(parent,lid,new T.ShaderMaterial({
  side:T.DoubleSide,
  vertexShader:`varying vec2 q;
  void main(){ q=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader:`varying vec2 q;
  float hash(vec2 p){return fract(sin(dot(p,vec2(57.619,16.182)))*16325.719);}
  void main(){
   vec2 p=vec2(217.*q.x+38.*q.y+4.*sin(4.*q.y+5.*q.x),q.y*5.);
   float grain=hash(floor(p))+.57*hash(floor(p*1.72));
   float l=(.13+.114*grain)*(.34+.66*sin(q.x*3.14159))*(1.-.72*smoothstep(.71,1.,q.y));
   gl_FragColor=vec4(l,l,l*.97,1.);
   #include <colorspace_fragment>
  }`
 }));
 layers.push(b=>{
  skin.visible=b>.001;
  if(!skin.visible)return;
  let pos=lid.attributes.position;
  for(let j=0,k=0;j<=12;j++)for(let i=0;i<=52;i++,k++){
   let t=i/52,x=.21+.276*t,v=j/12;
   const crease=lidTop(t)+.041*arch(t)*smooth(.001,.12,b);
   const y=mix(crease,mix(lidTop(t),lidBottom(t),b),v);
   const z=mix(faceZ(x,y)-.004,cornea(x,y)+.002,smooth(0,.39,v))+.009*sin(pi*v);
   pos.setXYZ(k,s*x,y,z)
  }
  pos.needsUpdate=true;lid.computeVertexNormals();lid.computeBoundingSphere()
 });
 layers.forEach(fn=>fn(0));return b=>layers.forEach(fn=>fn(b))
}
function nose(parent){
 const g=grid(68,32,(u,v)=>{
  let a=tau*u,b=(v-.5)*pi;
  let x=.088*sin(a)*cos(b)*(1+.54*sin(b)),y=.053*sin(b)-.269-.007*sq(x/.11)+.006*gauss(abs(x)-.056,.027);
  y-=.006*gauss(x,.026)*smooth(-.264,-.219,y);
  return V(x,y,1.003+.064*cos(a)*cos(b)+.106*(y+.27)-.031*gauss(abs(x)-.057,.029)*gauss(y+.278,.015)-.008*gauss(x,.006)*smooth(-.264,-.316,y))
 });
 coat(parent,g,p=>{
  let border=smooth(1.020,1.058,p.z+.011*noise(p.x*128,p.y*132));
  const nostril=gauss(abs(p.x)-.055,.03)*gauss(p.y+.277-.31*(abs(p.x)-.055),.011);
  return C(0x2b1f1f).lerp(C(0xa8745c),border*(.85+.11*cos(32*p.x)+.131*noise(310*p.x,p.y*313)))
    .multiplyScalar(1-.83*nostril)
 },0);
 // Short guard hairs overlap the upper boundary of the nose leather.
 const velvet=matte(0x534d4b);
 for(let i=0;i<174;i++){
  const x=(rand()-.5)*.167,y=-.219-.012*sq(x/.085)-.007*gauss(x,.022);
  const h=.005+.015*rand(),z=1.021+.019*rand()-.011*sq(x/.082);
  tube(parent,[[x,y-h*.51,z],[x+.013*x,y+.003,z-.006],[x*1.04,y+h,faceZ(x,y+h)]],
    t=>.00093*(1-t),velvet,3,3)
 }
 batchDetails(parent,velvet);
 const dark=matte(0x251b1b),pore=matte(0x928e87);
 const whisker=new T.MeshStandardMaterial({color:0xebe9e1,vertexColors:true,emissive:0x161615,roughness:.53});
 function vibrissa(points,thickness,length,root){
  const strand=tube(parent,points,thickness,whisker,length,4).geometry;
  const uv=strand.attributes.uv,tint=[];
  for(let i=0;i<uv.count;i++){
   const k=mix(root,1,smooth(.014,.326,uv.getY(i)));
   tint.push(k,k,k)
  }
  strand.setAttribute('color',new T.Float32BufferAttribute(tint,3))
 }
 const line=(x,y,d=.007)=>[x,y,faceZ(x,y)+d];
 tube(parent,[[0,-.311,1.026],[0,-.359,0.961],line(0,-.44,.02),line(0,-.496,.003)],t=>.005+.023*sq(1-t),dark);
 for(let s of [-1,1]){
  tube(parent,[[.098*s,-.248,1.014],[.073*s,-.263,1.039],[.048*s,-.275,1.045],[.027*s,-.301,1.037],[.018*s,-.32,1.017]],t=>.0088*sin(pi*t)**.88+.0007,dark);
  tube(parent,[line(0,-.487,.003),line(.05*s,-.499,.001),line(.112*s,-.512,.001),line(.168*s,-.532,.001)],t=>.0052-.0022*t+.003*gauss(t-.97,.07),dark);
  for(let i=0;i<12;i++){
   let x=.197+.044*(i%4)+.012*Math.floor(i/4)+.012*rand(),y=-.302-.041*Math.floor(i/4)+.007*(i%4)+.009*rand();
   ball(parent,line(s*x,y,.004),[.006,.004,.004],pore,8);
   let h=.052-.05*i+.154*rand(),l=1.11+.43*rand()-.083*sq(i/11);
   const p=line(s*x,y,.001),depth=.8+.36*rand();
   vibrissa([p,[s*(x+.231),y+.002+rand()*.026+h*.21,p[2]+.086],[s*(l*.76),y+.002+rand()*.089+h*.55,depth+.093],[s*l,y+h-.083,depth-.214*rand()]],t=>.00169*(1-t**1.5)+.00023,26,i%4===0?.55:.207)
  }
  for(let i=0;i<5;i++){
   const x=.227+rand()*.178,h=.719+.445*rand();
   vibrissa([line(x*s,.255),[s*(x+.061),.482,.734],[s*(x+.094+i*.062),h,.63-rand()*.21]],t=>.00177*(1-t),22,.84)
  }
 }
 for(const m of [whisker,pore,dark])batchDetails(parent,m)
}
function ear(parent,s){
 const root=group(parent,s*.6,.37,.03);root.scale.setScalar(.93);
 const outline=new T.CatmullRomCurve3([
  [-.376,.093],[-.263,.283],[.08,.531],[.204,.573],[.285,.545],
  [.34,.392],[.348,.178],[.289,-.057],[.168,-.195],[-.221,-.152]
 ].map(([x,y])=>V(x,y,0)),true);
 // Both faces roll together at the helix, with a deeper hollow at the base.
 function pinna(u,v){
  const q=outline.getPointAt(u),r=sin(v*pi),x=.072+(q.x-.072)*r,y=.165+(q.y-.165)*r;
  const depth=.066+.159*r*r-.225*x-.194*y+.031*cos(pi*v)
    +.032*gauss(r-.94,.077)*smooth(.53,.32,v)-.053*gauss(y-.083,.121)*gauss(x-.092,.147);
  return V(s*x,y,depth)
 }
 const g=grid(100,48,pinna,s<0);
 const paint=(p,u,v)=>{
  const outside=C(0xc9cac8).lerp(ivory,.68*gauss(v-.486,.11));
  const inside=C(0xd9cfca).lerp(C(0xb79f9d),.55*gauss(p.y-.127,.207));
  const mottling=noise(p.x*24,p.y*32);
  return outside.lerp(inside,smooth(.454,.306,v))
    .multiplyScalar((.89+.14*smooth(-.04,.38,p.y))*(1+.08*mottling))
 };
 coat(root,g,paint,17200,(p,n,u,v)=>[
  V(s*.43,.78,-.19).addScaledVector(n,.46),v<.35?.015:.021,.00123,.34
 ]);
 const tuft=matte(0xe4e1da);
 for(let i=0;i<(mobile?188:387);i++){
  const t=rand(),u=.032+.262*t,v=.187+.233*rand(),p=pinna(u,v);
  const l=(.06+.15*rand())*(1-.64*t),rise=.013+.058*rand()-.039*t;
  tube(root,[p,p.clone().add(V(s*l*.48,rise,.039)),
   p.clone().add(V(s*l,rise*1.3+.05*rand(),.02))],
   t=>(1-t)*.0021,tuft,12,3)
 }
 batchDetails(root,tuft);
 return root
}
export function makeHead(parent){
 const head=group(parent,0,3.8,.87);
 coat(head,grid(mobile?246:348,mobile?166:226,headShape),pattern,28500,headFur);
 // The bottom of the loft follows the chest through breathing and head turns.
 const neckFrame={value:rest.clone()};
 for(const part of head.children){
  part.material=part.material.clone();
  part.material.defines={RUFF:1};
  part.material.uniforms.neckFrame=neckFrame;
  part.material.uniforms.dressed=dressed
 }
 const eyes=[eye(head,-1),eye(head,1)];
 nose(head);
 const ears=[ear(head,-1),ear(head,1)];
 return {head,ears,follow:body=>{body.updateMatrix();neckFrame.value.multiplyMatrices(body.matrix,rest)},blink:b=>eyes.forEach(fn=>fn(b))}
}
