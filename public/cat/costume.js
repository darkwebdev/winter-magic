import * as T from 'three';
import {surface,V,C,clamp,sq,smooth,rand,pi,tau,group,grid,mesh,ball,tube,matte,coat,fur,batchDetails} from './geometry.js';
const {sin,cos,abs,pow,sqrt}=Math;

// Sample the smooth union of rounded branches. A vertex at the mean
// crossing of each cell makes continuous velvet, including in the forks.
function antlerGeometry(){
 const paths=[
  [[.417,.723,0],[.634,1.08,-.013],[.81,1.337,0],[.819,1.588,.015],[.744,1.836,.024]],
  [[.776,1.26,0],[1.04,1.365,.02],[1.212,1.44,.078],[1.281,1.54,.114]],
  [[.604,1.053,0],[.565,1.241,.044],[.45,1.415,.106]]
 ];
 const lines=paths.map((path,i)=>{
  let curve=new T.CatmullRomCurve3(path.map(a=>V(...a)));
  return curve.getPoints(12).slice(1).map((b,j)=>{
   let a=curve.getPoint(j/12),d=b.clone().sub(a);
   return {a,d,w:1/d.lengthSq(),r:i===0 ? .092+j*.003 : i===1 ? .101 : .089}
  })
 });
 function field(x,y,z){
  let val=10;
  for(let branch of lines){
   let best=10;
   for(let {a,d,w,r} of branch){
    let u=x-a.x,v=y-a.y,q=z-a.z,t=clamp((u*d.x+v*d.y+q*d.z)*w);
    best=Math.min(best,sqrt(sq(u-t*d.x)+sq(v-t*d.y)+sq(q-t*d.z))-r)
   }
   val=Math.min(val,best)-.026*sq(Math.max(.0,1-abs(val-best)/.104))
  }return val
 }
 return surface(field,.026,48,54,19,.22,.59,-.194)
}
export function antlers(head){
 const band=tube(head,[[-.858,.537,.32],[-.74,.698,.375],[-.43,.855,.301],[0,.904,.253],[.43,.855,.301],[.74,.698,.375],[.858,.537,.32]],t=>.048+.036*sin(pi*t),matte(0x633e2e),64,18);
 fur(head,band.geometry,4100,(p,n)=>[n,.025,.003,.55],()=>C(0x70462e));
 let geo=antlerGeometry();
 for(let s of [-1,1]){
  const root=group(head,0,0,.202);root.scale.x=s;
  coat(root,geo,p=>C(0x815338).lerp(C(0x503329),.28+.18*sin(8*p.x+6*p.y)),5600,(p,n)=>[n.clone().add(V(0,.66,0)),.023,.003,.69]);
 }
}

// Fair Isle pattern drawn one knit stitch at a time.
function knit(repeats,rows){
 const motif=[
 '......#......','...#..#..#...','#...#.#.#...#','.#...###...#.','..#...#...#..','...#..#..#...',
 '#############','...#..#..#...','..#...#...#..','.#...###...#.','#...#.#.#...#','...#..#..#...','......#......'
 ];
 const cols=20*repeats,w=cols*7,h=rows*8,canvas=document.createElement('canvas');
 canvas.width=w;canvas.height=h;let ctx=canvas.getContext('2d');
 ctx.fillStyle='#9e0011';ctx.fillRect(0,0,w,h);
 ctx.lineCap='round';
 for(let j=0;j<=rows;j++)for(let i=0;i<cols;i++){
  const m=i%20,r=j-Math.floor(rows/2)+6;
  let white=motif[r]?.[m]==='#'||(abs(r-6)===8&&i%2===0)||abs(m-16)+abs(r-6)===2||(m===16&&r%6===0);
  let shade=rand();
  const x=i*7+3.5,y=j*8+1;
  for(let s of [-1,1]){
   ctx.beginPath();ctx.moveTo(x+s*2.7,y-3);ctx.lineTo(x+s*.6,y+2.6);
   ctx.strokeStyle=white?'#ffe9dc':'#af000c';ctx.lineWidth=4.2;ctx.stroke();
   ctx.strokeStyle=white?'#fff5ec':'rgb('+Math.floor(203+shade*49)+',5,24)';ctx.lineWidth=3.1;ctx.stroke();
   ctx.strokeStyle=white?'#fffefa':'rgba(255,37,35,.49)';ctx.lineWidth=1.1;ctx.stroke()
  }
 }
 let map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=4;
 const mat=new T.MeshStandardMaterial({vertexColors:true,map,color:0xd8ceca,roughness:.93,side:T.DoubleSide,bumpMap:map,bumpScale:.0018});
 return mat
}
function yarn(root,g,mat,collar=false){
 const color=[],pos=g.attributes.position;
 for(let i=0;i<pos.count;i++){
  const y=pos.getY(i),z=pos.getZ(i),x=pos.getX(i);
  const a=collar?(.49+.47*smooth(3.21,2.24,y))*smooth(.47,.96,Math.hypot(x,z-.59)):.88-.26*smooth(1.78,2.49,y);
  color.push(.064+.947*a,.064+.947*a,.064+.947*a)
 }
 g.setAttribute('color',new T.Float32BufferAttribute(color,3));
 mesh(root,g,mat);g.userData.coat=true;
 fur(root,g,1960,(p,n,u,v)=>[V(.46,-.57,.14).addScaledVector(n,1.014),.024,.0027,.74],()=>C(rand()<.14?0xc34c4c:0x930917))
}
function wrap(parent,upper,mat){
 const g=grid(164,52,(u,v)=>{
  let a=(u-.5)*tau,b=(v-.5)*tau;
  let w=.112*cos(b)+.012*sin(6*a+2*b)+.006*sin(13*a-b),front=cos(a);
  let y=2.731+.161*sin(b)-.371*front+.019*cos(3*a+.3);
  y+=upper ? .1+.059*sin(a-.43)-.028*front:-.087-.051*sin(a+.18);
  return V((.931+w-.078*front+(upper?-.021:0))*sin(a),y,(.956+w+.051*front)*front+.478+(upper?.047:-.015))
 });
 let uv=g.attributes.uv;
 for(let i=0;i<uv.count;i++)uv.setY(i,(uv.getY(i)-.5)*3.65+.5);
 yarn(parent,g,mat,true)
}
function end(parent,short,mat){
 const center=short?[[-.64,2.54,1.172],[-.87,2.303,1.069],[-.992,2.002,.915],[-1.072,1.749,.834]]:[[-.556,2.46,1.299],[-.603,2.213,1.385],[-.693,1.923,1.24],[-.762,1.44,1.022]];
 let path=new T.CatmullRomCurve3(center.map(a=>V(...a)));
 const half=short ? .171 : .247;
 function surface(x,v,side=1){
  let p=path.getPoint(v),b=short?-.47:-.158-.061*(1-v);
  return p.add(V(half*x*cos(b),half*x*sin(b)-.038*sq(x)+.022*cos(x*4),.054*side+.026*sin(x*5+.6*v)-.038*sq(x)+.103*x))
 }
 let g=grid(84,46,(u,v)=>{
  let a=(u-.5)*tau,x=Math.sign(sin(a))*pow(abs(sin(a)),.63),z=Math.sign(cos(a))*pow(abs(cos(a)),.61);
  return surface(x,v,z)
 },true);
 const uv=g.attributes.uv;
 for(let i=0;i<uv.count;i++){
  let a=(uv.getX(i)-.5)*tau;
  uv.setXY(i,.5+.524*Math.sign(sin(a))*pow(abs(sin(a)),.63),uv.getY(i)*(short?1.15:1.55))
 }
 yarn(parent,g,mat);
 let hem=matte(0xa0010c);
 tube(parent,Array.from({length:15},(_,i)=>surface(i/7-1,1,0)),.056,hem);
 const colors=[matte(0x93000a),matte(0xbf0210)];
 let yarnMaterial;
 for(let i=0;i<16;i++){
  let x=i/7.5-1,p=surface(x,1,rand()-.5),l=.155+rand()*.087;
  let a=short?-.47+rand()*.32:-.12+.27*x+.25*(rand()-.5);
  const delta=V(sin(a)*l,-cos(a)*l,.081+rand()*.04),tip=p.clone().add(delta);
  let fringe=tube(parent,[p,p.clone().addScaledVector(delta,.48).add(V(rand()*.05-.025,0,.027)),tip],t=>.016+.004*sin(4*t),colors[i%3===0?0:1],12,8);
  yarnMaterial=fur(parent,fringe.geometry,2400,(p,n)=>[delta.clone().normalize().addScaledVector(n,.4),.029,.003,.55],()=>C(0xb8070e)).material;
  ball(parent,tip,[.016,.019,.016],fringe.material,8)
 }
 for(const mat of [...colors,yarnMaterial])batchDetails(parent,mat);
}
function jingle(parent){
 const root=group(parent,.124,1.967,1.461);root.scale.setScalar(.76);
 const gold=new T.ShaderMaterial({vertexShader:`varying vec3 N,E;
 void main(){vec4 p=modelViewMatrix*vec4(position,1.);N=normalMatrix*normal;E=-p.xyz;gl_Position=projectionMatrix*p;}`,
 fragmentShader:`varying vec3 N,E;
 void main(){
 vec3 n=normalize(N),r=reflect(-normalize(E),n);
 float f=.41+.27*r.y+.33*(1.-smoothstep(-.92,-.4,r.y))+.24*cos(7.*r.y)+.11*sin(16.*r.y);
 vec3 c=vec3(.79,.48,.082)*f+vec3(.085,.041,.009)+vec3(.54,.36,.13)*smoothstep(.0,.73,r.y);
 c+=vec3(1.,1.,.76)*pow(max(0.,dot(r,normalize(vec3(-.39,.63,1.)))),40.);
 c+=vec3(.9,.64,.26)*pow(max(0.,dot(r,normalize(vec3(.64,.48,-.44)))),10.);
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }`});
 ball(root,[0,0,0],[.166,.164,.161],gold);
 let band=mesh(root,new T.TorusGeometry(.164,.015,10,48),gold);band.rotation.x=pi/2;
 let loop=mesh(root,new T.TorusGeometry(.054,.021,10,26),gold);loop.position.y=.181;
 let slit=matte(0x5b2602);
 for(let s of [-1,1]){
  ball(root,[s*.069,-.094,.111],[.019,.02,.015],slit,14);
  tube(root,[[s*.069,-.094,.111],[s*.036,-.124,.103],[0,-.133,.096]],.006,slit,9,5)
 }
 root.rotation.y=-.63;root.rotation.z=-.064;return root
}
export function outfit(cat){
 let scarf=group(cat);
 let large=knit(12,21),small=knit(1,21);
 wrap(scarf,false,large);wrap(scarf,true,large);
 end(scarf,true,small);end(scarf,false,small);
 let bell=jingle(scarf);
 return {scarf,bell}
}
