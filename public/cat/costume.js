import * as T from 'three';
import {V,C,clamp,sq,smooth,rand,pi,tau,group,grid,mesh,ball,tube,matte,coat,fur,batchDetails} from './geometry.js';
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
 let step=.026,nx=48,ny=54,nz=19,dims=[1,nx,nx*ny],size=nx*ny*nz;
 let f=new Float32Array(size),vid=new Int32Array(size),points=[],indices=[],uv=[];
 const at=(x,y,z)=>x+nx*(y+ny*z),world=(x,y,z)=>[.22+x*step,.59+y*step,-.194+z*step];
 for(let z=0;z<nz;z++)for(let y=0;y<ny;y++)for(let x=0;x<nx;x++)f[at(x,y,z)]=field(...world(x,y,z));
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
export function antlers(head){
 const band=tube(head,[[-.858,.537,.32],[-.74,.698,.375],[-.43,.855,.301],[0,.904,.253],[.43,.855,.301],[.74,.698,.375],[.858,.537,.32]],t=>.048+.036*sin(pi*t),matte(0x753210),64,18);
 fur(head,band.geometry,4100,(p,n)=>[n,.025,.003,.55],()=>C(0x843d18));
 let geo=antlerGeometry();
 for(let s of [-1,1]){
  const root=group(head,0,0,.202);root.scale.x=s;
  coat(root,geo,p=>C(0x763309).lerp(C(0x591e06),.28+.18*sin(8*p.x+6*p.y)),5600,(p,n)=>[n.clone().add(V(0,.66,0)),.023,.003,.69]);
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
 const mat=new T.MeshStandardMaterial({vertexColors:true,map,color:0xe5cfcc,roughness:.93,side:T.DoubleSide,bumpMap:map,bumpScale:.0018});
 return mat
}
function yarn(root,g,mat,collar=false){
 const color=[],pos=g.attributes.position;
 for(let i=0;i<pos.count;i++){
  const y=pos.getY(i),z=pos.getZ(i),x=pos.getX(i);
  const a=collar?(.31+.69*smooth(2.36,2.05,y))*smooth(.43,.88,Math.hypot(x*.87,z)):.84-.26*smooth(1.51,1.99,y);
  color.push(.064+.947*a,.064+.947*a,.064+.947*a)
 }
 g.setAttribute('color',new T.Float32BufferAttribute(color,3));
 mesh(root,g,mat);
 fur(root,g,1960,(p,n,u,v)=>[V(.46,-.57,.14).addScaledVector(n,1.014),.024,.0027,.74],()=>C(rand()<.14?0xff5561:0xc0000b))
}
function wrap(parent,upper,mat){
 const g=grid(164,52,(u,v)=>{
  let a=(u-.5)*tau,b=(v-.5)*tau;
  let w=.191*cos(b)+.019*sin(6*a+2*b)+.01*sin(13*a-b),front=cos(a);
  let y=2.125+.195*sin(b)-.147*front+.019*cos(3*a+.3);
  y+=upper ? .141+.089*sin(a-.43)-.059*front:-.078-.061*sin(a+.18);
  return V((.962+w)*sin(a),y,(.807+w+(upper?-.03:0))*front-.026)
 });
 let uv=g.attributes.uv;
 for(let i=0;i<uv.count;i++)uv.setY(i,(uv.getY(i)-.5)*3.65+.5);
 yarn(parent,g,mat,true)
}
function end(parent,short,mat){
 const center=short?[[-.78,2.214,.47],[-1.074,2.05,.46],[-1.31,1.82,.496],[-1.483,1.64,.579]]:[[-.69,2.043,.577],[-.829,1.828,.831],[-.919,1.454,.942],[-.985,1.003,1.022]];
 let path=new T.CatmullRomCurve3(center.map(a=>V(...a)));
 const half=short ? .214 : .35;
 function surface(x,v,side=1){
  let p=path.getPoint(v),b=short?-.8:-.251-.073*(1-v);
  return p.add(V(half*x*cos(b),half*x*sin(b)-.038*sq(x)+.022*cos(x*4),.072*side+.042*sin(x*5+.6*v)-.04*sq(x)))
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
 tube(parent,Array.from({length:15},(_,i)=>surface(i/7-1,1,0)),.077,hem);
 const colors=[matte(0x93000a),matte(0xbf0210)];
 let yarnMaterial;
 for(let i=0;i<16;i++){
  let x=i/7.5-1,p=surface(x,1,rand()-.5),l=.204+rand()*.131;
  let a=short?-.75+rand()*.32:-.12+.27*x+.25*(rand()-.5);
  const delta=V(sin(a)*l,-cos(a)*l,.081+rand()*.04),tip=p.clone().add(delta);
  let fringe=tube(parent,[p,p.clone().addScaledVector(delta,.48).add(V(rand()*.05-.025,0,.027)),tip],t=>.024+.006*sin(4*t),colors[i%3===0?0:1],12,8);
  yarnMaterial=fur(parent,fringe.geometry,2400,(p,n)=>[delta.clone().normalize().addScaledVector(n,.4),.029,.003,.55],()=>C(0xb8070e)).material;
  ball(parent,tip,[.022,.026,.023],fringe.material,8)
 }
 for(const mat of [...colors,yarnMaterial])batchDetails(parent,mat);
}
function jingle(parent){
 const root=group(parent,.18,1.562,.935);
 const gold=new T.ShaderMaterial({vertexShader:`varying vec3 N,E;
 void main(){vec4 p=modelViewMatrix*vec4(position,1.);N=normalMatrix*normal;E=-p.xyz;gl_Position=projectionMatrix*p;}`,
 fragmentShader:`varying vec3 N,E;
 void main(){
 vec3 n=normalize(N),r=reflect(-normalize(E),n);
 float f=.52+.28*r.y+.31*(1.-smoothstep(-.92,-.4,r.y))+.22*cos(6.*r.y);
 vec3 c=vec3(1.,.51,.012)*f+vec3(.39,.052,0.)+vec3(.64,.36,.06)*smoothstep(.0,.73,r.y);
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
