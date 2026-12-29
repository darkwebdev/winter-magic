import * as T from 'three';
import {V,C,clamp,sq,gauss,smooth,mix,rand,pi,tau,group,grid,mesh,ball,tube,matte,coat,batchDetails} from './geometry.js';
const {sin,cos,abs,pow,sqrt}=Math;
const ivory=C(0xffe8ce),charcoal=C(0x231a22),silver=C(0x6a6066);
const width=y=>1.316-.281*y-.033*y*y;
const ring=y=>pow(Math.max(0,1-pow(abs(y/.826),2.28)),1/2.28);
function relief(x,y){
 x=abs(x);
 return .149*gauss(x-.21,.3)*gauss(y+.196,.226)+.074*gauss(x,.16)*gauss(y,.36)
 +.084*gauss(x-.52,.4)*gauss(y-.34,.128)-.078*gauss(x-.5,.29)*gauss(y-.149,.139)
 +.06*gauss(x,.3)*gauss(y+.39,.26)
}
function faceZ(x,y){
 const r=ring(y),f=sqrt(Math.max(0,1-sq(x/(width(y)*r||.00001))));
 return 1.026*r*f+relief(x,y)*f*f
}
function headShape(u,v){
 const a=tau*(u-.5),y=.826*sin((v-.5)*pi),r=ring(y),x=width(y)*r*sin(a);
 return V(x,y,1.026*r*cos(a)+relief(x,y)*sq(Math.max(0,cos(a))))
}
const wobble=(x,y)=>.012*sin(34*x+15*y)+.009*sin(75*x-28*y)+.008*sin(117*x-55*y);
function pattern(p){
 const {x,y,z}=p, a=abs(x),j=wobble(x,y),f=smooth(.03,.57,z);
 const c=silver.clone().lerp(C(0x483e4a),.33+.21*sin(x*9+y*5)+.2*cos(y*21-x*4));
 const h=y+j,xx=a+.017*sin(y*13+x*12)+j;
 // Bands extend from the nape over the crown, tapering into an M.
 let fade=smooth(.151,.37,h+.065*cos(a*14));
 let m=xx-.12*(y-.35)-.032*sin(y*9);
 let dark=Math.max(gauss(xx+.014,.058),gauss(m-.134,.051),gauss(m-.293-.15*(y-.45),.055),gauss(m-.56-.27*(y-.5),.087));
 c.lerp(charcoal,clamp(dark*fade*1.61));
 c.lerp(C(0xe4c6a9),f*(.89*gauss(m-.222,.059)*gauss(h-.453,.208)+.45*gauss(xx-.066,.035)*gauss(h-.447,.2)));
 if(z<.42){
  let lines=cos(y*24+2*sin(3*x)+sin(z*6)+j*17);
  c.lerp(charcoal,.72*smooth(.0,.8,lines)*smooth(.46,.02,z)*smooth(.83,.46,y));
 }
 if(f>0){
  c.lerp(C(0xf5dfcc),f*.98*gauss(a-.58,.271)*gauss(h-.347-.09*(a-.5),.126));
  c.lerp(C(0xc9a592),f*.56*gauss(a,.19)*gauss(h-.041,.21));
  let stripe=h-.241+.82*(a-.77)+.12*sq(a-.77);
  c.lerp(charcoal,smooth(.0,.32,z)*clamp(gauss(stripe,.097)*smooth(.52,.77,a)+.82*gauss(stripe+.304,.065)*smooth(.53,.87,a)+.63*gauss(stripe+.552,.069)*smooth(.58,.93,a)));
  c.lerp(C(0xffeadb),f*.97*gauss(a-.49,.345)*gauss(h-.096-.16*(a-.5),.15));
  let muzzle=.535-.36*h-.19*gauss(h,.139)-.17*sin(5*h+1.6)+j;
  c.lerp(ivory,f*smooth(.097,-.04,h-.029*sin(7*a))*smooth(muzzle+.12,muzzle-.11,a));
  c.lerp(C(0xffeed9),f*.93*gauss(a-.21,.329)*gauss(h+.17,.201));
  let shadow=gauss(a-.48,.319)*gauss(h-.20-.225*(a-.48),.125);
  c.lerp(C(0x442d28),f*shadow*.87);
  c.lerp(C(0x362622),f*.93*gauss(a-.21-.183*(h-.2),.042)*gauss(h-.267,.109));
  c.lerp(C(0xffdfbd),f*.82*gauss(a-.338-.23*(h-.3),.074)*gauss(h-.381,.112));
 }
 return c.multiplyScalar((1+.156*gauss(a,.56)*gauss(y+.351,.228)*f)*(.35+.65*smooth(-.88,-.604,y))*(1-.54*gauss(h-.249-.205*(a-.49),.066)*gauss(a-.485,.346)*f))
}
function headFur(p,n){
 const {x,y,z}=p,a=abs(x),front=smooth(.3,.82,z);
 let eye=front*gauss(a-.495,.381)*gauss(y-.184-.19*(a-.48),.193);
 let snout=front*gauss(a,.48)*gauss(y+.09,.34);
 let short=clamp(eye*1.55+snout*1.27),side=smooth(.56,1.28,a)*smooth(.56,.05,y);
 let sweep=smooth(.06,.34,y);
 let clump=sin(26*y+sin(11*x+15*z)+2*sin(13*y+7*x));
 let d=V(x*.85,-.7+sweep*1.6-.21*cos(9*x+3*y)+.21*clump,-.7);
 if(z>0)d.lerp(V(x*(1.31-sweep*.93),-.42+sweep*1.52+.12*cos(13*x+5*y)+.46*side+.141*clump,-.16),front);
 d.addScaledVector(n,-d.dot(n)).normalize().addScaledVector(n,.28+.36*rand());
 return [d,(.084+.148*side*(1+.29*clump)+.042*smooth(-.41,-.8,y))*(1-.83*short),(.0064-.0029*short),.26]
}
const lidTop=x=>.192+.108*x+.028*sin(x*pi);
const lidBottom=x=>.192+.108*x-.174*pow(Math.max(0,sin(x*pi)),.52);
function eye(parent,s){
 const mat=new T.ShaderMaterial({side:T.DoubleSide,
 vertexShader:`varying vec2 coord;
 void main(){coord=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`
 varying vec2 coord;
 void main(){
  vec2 p=vec2(abs(coord.x)-.469,coord.y-.226);
  p.x*=1.025;
  float d=length(p);
  float a=atan(p.y,p.x);
  float ray=.04*sin(a*79.+sin(a*39.)*2.+d*23.)+.025*sin(a*157.-d*23.);
  vec3 iris=mix(vec3(.493,.539,.003),vec3(1.,.861,.012),smoothstep(.138,.181,d));
  iris+=vec3(ray,ray,.0);
  iris*=.56+.5*smoothstep(.03,.159,-p.y);
  vec3 col=mix(iris,vec3(.023,.011,.008),smoothstep(.195,.215,d));
  col=mix(col,vec3(.771,.586,.513),smoothstep(.216,.229,d));
  col=mix(vec3(.003,.002,.006),col,smoothstep(.112,.119,length((p+vec2(.016,.01))*vec2(1.,1.02))));
  col+=vec3(.009,.007,.012)*smoothstep(-.082,.04,p.y);
  col*=.36+.64*smoothstep(.0,.065,.258+p.x*.18-coord.y+.035);
  vec2 q=vec2(coord.x-sign(coord.x)*.469,coord.y-.226);
  col+=vec3(.79,.89,1.)*(1.-smoothstep(.013,.021,length(q-vec2(.044,-.035))));
  col+=vec3(1.)*(1.-smoothstep(.004,.01,length(q-vec2(.071,-.056))));
  gl_FragColor=vec4(col,1.);
  #include <colorspace_fragment>
 }`});
 let edge=matte(0x1c0d0e),lip=matte(0x321f20);
 let layers=[];
 function layer(material,cols,rows,fn){
  let g=grid(cols,rows,()=>V());mesh(parent,g,material);
  layers.push(b=>{
   let pos=g.attributes.position;
   for(let j=0,k=0;j<=rows;j++)for(let i=0;i<=cols;i++,k++){
    let u=i/cols,v=j/rows;
    const top=mix(lidTop(u),lidBottom(u)+.004*sin(pi*u),b);
    let [x,y,offset]=fn(u,v,top,b);
    pos.setXYZ(k,x*s,y,faceZ(x,y)+offset)
   }
   pos.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere()
  })
 }
 layer(mat,48,14,(u,v,t,b)=>[.187+.556*u,mix(lidBottom(u),t,v),.025+.049*sin(u*pi)*sin(v*pi)*(1-b)]);
 layer(lip,48,6,(u,v)=>[.187+.556*u,lidBottom(u)+(.005-.023*v)*sin(pi*u),.023+.008*sin(v*pi)]);
 layer(edge,60,8,(r,v,t,b)=>{
  let u=clamp((r-.048)/.842),h=mix(lidTop(u),lidBottom(u)+.004*sin(pi*u),b);
  let w=.059*pow(sin(pi*r),.54);
  return [.187+.556*(r-.048)/.842,h+(v-.21)*w+.008*(r-.5),.031+.018*sin(pi*v)]
 });
 layers.forEach(fn=>fn(0));return b=>layers.forEach(fn=>fn(b))
}
function nose(parent){
 const g=grid(48,24,(u,v)=>{
  let a=tau*u,b=(v-.5)*pi;
  let x=.119*sin(a)*cos(b)*(1+.41*sin(b)),y=.069*sin(b)-.014-.009*sq(x/.12);
  return V(x,y,faceZ(x,y)+.036+.071*cos(a)*cos(b))
 });
 coat(parent,g,p=>C(0xcc4c3b).lerp(C(0xffac89),smooth(-.042,.059,p.y)*.87),0);
 const dark=matte(0x3c1919),pore=matte(0x967064);
 const whisker=new T.MeshBasicMaterial({color:0xfff3e5});
 const line=(x,y,d=.016)=>[x,y,faceZ(x,y)+d];
 tube(parent,[line(0,-.061,.064),line(0,-.107),line(0,-.162)],t=>.014-.005*t,dark);
 for(let s of [-1,1]){
  tube(parent,[[.108*s,-.013,faceZ(.108,-.013)+.069],[.086*s,-.024,faceZ(.086,-.024)+.087],[.055*s,-.042,faceZ(.055,-.042)+.083],[.028*s,-.07,faceZ(.028,-.07)+.056]],t=>.014*sin(pi*t)**.52+.002,dark);
  tube(parent,[line(0,-.152),line(.059*s,-.178),line(.135*s,-.218),line(.229*s,-.284)],t=>.014*(1-t**1.3)+.001,dark);
  for(let i=0;i<7;i++){
   let x=s*(.255+.06*(i%4)+.034*Math.floor(i/4)),y=-.089-.046*Math.floor(i/4)+.009*(i%4);
   ball(parent,line(x,y,.012),[.012,.009,.009],pore,10)
  }

  for(let i=0;i<6;i++){
   let x=.29+.04*(i%3),y=-.107-.022*i,z=faceZ(x,y);
   let h=.026-.112*i,l=1.533-.061*i+.041*cos(4*i+s);
   tube(parent,[[s*x,y,z+.013],[s*.616,y+.034+h*.24,1.238],[s*(l*.745),y+.034+h*.67,1.18-.018*i],[s*l,y+h-.076,1.016-.024*i]],t=>.0066*(1-t**1.6)+.0007,whisker,28,5)
  }
  for(let i=0;i<2;i++)tube(parent,[line(.29*s,.39),[s*.428,.59+i*.025,1.02],[s*(.753-i*.16),.828+i*.126,.981]],t=>.004*(1-t),whisker,16,5)
 }
 for(const m of [whisker,pore,dark])batchDetails(parent,m);
}
function ear(parent,s){
 const root=group(parent,s*.954,.464,.074);
 // Soft triangular pinna with a recessed concha and a rolled outer edge.
 let outline=new T.CatmullRomCurve3([[.025,.454],[-.37,.102],[-.415,-.22],[-.15,-.332],[.36,-.227],[.47,.155],[.479,.59],[.352,.602]].map(([x,y])=>V(x,y,0)),true);
 let rim=(u,v)=>{
  let q=outline.getPointAt(u),a=v*pi,r=sin(a);
  return V(s*(.106+(q.x-.106)*r+.075*Math.max(0,q.y)*r),.045+(q.y-.045)*r,-.22*cos(a)+.109*r-.135*q.y*r-.291*smooth(.66,1,v))
 };
 let g=grid(100,50,rim,s<0);
 // Ensure the fur follows outward-facing normals on the back and lip.
 let n=g.attributes.normal;if(n.getZ(101*32+4)<0)for(let i=0;i<n.count;i++)n.setXYZ(i,-n.getX(i),-n.getY(i),-n.getZ(i));
 const paint=(p,u,v)=>{
  let c=C(0x2a1e22).lerp(C(0x41323a),.38+.27*sin(p.y*18));
  return c.lerp(C(0xfea38b).lerp(C(0xa04348),smooth(.59,1,v)),smooth(.678,.728,v)).multiplyScalar(.77+.3*smooth(-.1,.4,p.y))
 };
 coat(root,g,paint,3100,(p,n,u,v)=>v>.701?null:[V(s*.46,.51,-.22).addScaledVector(n,.63),.066,.0047,.55]);
 let tuft=matte(0xffddd0);
 for(let i=0;i<54;i++){
  let h=rand()*.32,l=rand()*.21+.063;
  let x=-.067+h*.45;
  tube(root,[[s*x,h-.062,.153],[s*(x+.067),h+.042,.206],[s*(x+l),h+.085+.078*rand(),.175]],t=>(1-t)*.007,tuft,7,3)
 }
 batchDetails(root,tuft);
 return root
}
export function makeHead(parent){
 const head=group(parent,0,3.119,.228);
 coat(head,grid(160,94,headShape),pattern,6500,headFur);
 let eyes=[eye(head,-1),eye(head,1)];
 nose(head);
 const ears=[ear(head,-1),ear(head,1)];
 return {head,ears,blink:b=>eyes.forEach(fn=>fn(b))}
}
