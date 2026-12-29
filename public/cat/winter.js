import * as T from 'three';
import {V,rand,grid,mesh,tau,smooth,mobile} from './geometry.js';
const {cos,sin}=Math;
const noise=`
 float hash(vec2 p){
  vec3 p3=fract(vec3(p.xyx)*.1031);
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
 }
 float noise(vec2 p){
  vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);
 }`;
function sky(scene){
 const mat=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,
 vertexShader:`varying vec3 dir;
 void main(){dir=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);}`,
 fragmentShader:`varying vec3 dir;
 ${noise}
 void main(){
  vec3 d=normalize(dir);
  float h=d.y+.027*noise(d.xz*4.3)+.013*sin(d.x*14.+d.z*9.);
  vec3 col=mix(vec3(.004,.01,.022),vec3(.029,.059,.098),1.-smoothstep(-.19,.21,h));
  col+=vec3(.046,.068,.106)*exp(-pow(abs(h+.21)*6.,2.));
  float mist=noise(d.xy*6.+d.z*7.)*.6+noise(d.xy*17.+d.z*9.)*.25;
  col+=vec3(.027,.043,.064)*mist*(1.-smoothstep(-.13,.22,h));
  gl_FragColor=vec4(col,1.);
  #include <colorspace_fragment>
 }`});
 let dome=mesh(scene,new T.SphereGeometry(62,48,32),mat);dome.frustumCulled=false;dome.renderOrder=-5
}
function snowField(scene,tail){
 const arc=tail.userData.shadow.map(()=>new T.Vector2());
 const shape=(u,v)=>{
  const a=u*tau,r=13*v,x=r*sin(a),z=r*cos(a);
  let y=.019+smooth(2.42,3.98,r)*(.076*sin(2.46*x+z)+.061*cos(z*2.7-x)+.079*cos(1.56*x-1.11*z)+.039*sin(4.29*x+3.1*z));
  y-=smooth(3.12,8,r)*1.13;
  return V(x,y,z)
 };
 let g=grid(220,108,shape);
 const snow=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{arc:{value:arc}},
 vertexShader:`varying vec3 p,n;
 void main(){p=position;n=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`
 varying vec3 p,n;
 ${noise}
 uniform vec2 arc[11];
 float shadow(vec2 center,vec2 size){vec2 q=(p.xz-center)/size;return exp(-dot(q,q));}
 void main(){
  float r=length(p.xz);
  vec3 N=normalize(n);if(N.y<0.)N=-N;
  float L=dot(N,normalize(vec3(-.72,.44,-.52)));
  float dust=hash(floor(p.xz*109.));
  float banks=noise(p.xz*2.3)*.65+noise(p.xz*6.)*.29;
  vec3 col=mix(vec3(.168,.246,.349),vec3(.604,.69,.79),smoothstep(-.28,.75,L+.21*banks));
  col+=vec3(.12,.11,.08)*exp(-.65*length(p.xz-vec2(-1.6,-.64)));
  col+=.059*(dust-.4)+.27*smoothstep(.993,.999,dust);
  float s=.89*shadow(vec2(.26,-.46),vec2(1.64,1.53))+.28*shadow(vec2(1.,-1.),vec2(1.29,1.86));
  col=mix(col,vec3(.073,.104,.143),min(.96,s));
  float feet=0.;
  for(int i=0;i<2;i++){
   float b=float(i)*2.-1.;
   feet+=1.36*shadow(vec2(b*.216,1.),vec2(.238,.302))+1.1*shadow(vec2(b*.571,.373),vec2(.235,.303));
   feet+=1.36*shadow(vec2(b*.72-.055,-.52),vec2(.565,.839));
  }
  feet+=1.19*shadow(vec2(0.,-.76),vec2(.923,.895));
  float tailDistance=10.;
  if(r<3.6){
   for(int i=1;i<11;i++){
    vec2 v=arc[i]-arc[i-1],q=p.xz-arc[i-1];
    vec2 d=q-v*clamp(dot(q,v)/dot(v,v),0.,1.);
    tailDistance=min(tailDistance,dot(d,d));
   }
   feet+=1.02*exp(-tailDistance*17.)+.23*exp(-tailDistance*3.);
  }
  col=mix(col,vec3(.011,.017,.024),min(.99,feet));
  float haze=smoothstep(3.,12.,r);
  col=mix(col,vec3(.106,.158,.217),haze*.94);
  gl_FragColor=vec4(col,1.-smoothstep(8.5,12.95,r));
  #include <colorspace_fragment>
 }`});
 snow.transparent=true;mesh(scene,g,snow).renderOrder=-1;
 const point=V();
 return ()=>{
  tail.updateMatrix();
  tail.userData.shadow.forEach((v,i)=>{
   point.copy(v).applyMatrix4(tail.matrix);
   arc[i].set(point.x,point.z)
  })
 }
}
function particles(scene,count,kind){
 const geo=new T.BufferGeometry(),pts=[],props=[];
 for(let i=0;i<count;i++){
  const angle=rand()*tau,r=kind===0?18+22*rand():kind===1?2.54+rand()*11:1.55+rand()*1.62;
  let y=kind===0?(rand()-.44)*r*.76+2:kind===1?rand()*11:.054;
  pts.push(r*sin(angle),y,r*cos(angle));props.push(rand(),rand(),rand())
 }
 geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));geo.setAttribute('data',new T.Float32BufferAttribute(props,3));
 const mat=new T.ShaderMaterial({
 uniforms:{time:{value:0},pixels:{value:1000}},
 defines:{KIND:kind},
 vertexShader:`
 attribute vec3 data;uniform float time,pixels;
 varying float alpha,blur;varying vec3 tint;
 void main(){
  vec3 p=position;
  #if KIND == 1
   p.y=mod(p.y-time*(.12+.17*data.x),11.);
   p.x+=sin(time*.41+data.y*63.)*.27;
   p.z+=cos(time*.38+data.x*43.)*.23;
  #endif
  vec4 v=modelViewMatrix*vec4(p,1.);
  float d=-v.z;
  gl_Position=projectionMatrix*v;
  float size=.003+.023*pow(data.z,5.);
  blur=smoothstep(.006,.018,size);
  alpha=(.28+.58*data.y)*(1.-.78*blur);
  tint=mix(vec3(.53,.73,1.),vec3(.99,.88,.68),step(.88,data.x));
  #if KIND == 1
   size=(.026+.074*data.y*data.y)/max(1.,d);
   blur=clamp(abs(d-11.)/8.,.25,1.);
   alpha=.52*(1.-blur*.64)*smoothstep(2.,7.,d);
   tint=vec3(.82,.92,1.);
  #elif KIND == 2
   alpha=.37+.13*sin(data.x*44.+time*1.47);
   size=.001+data.z*.005;
   tint=vec3(1.);
  #endif
  gl_PointSize=clamp(size*pixels,1.,pixels*.052);
 }`,
 fragmentShader:`
 varying float alpha,blur;varying vec3 tint;
 void main(){
  vec2 q=gl_PointCoord*2.-1.;
  float r=length(q);
  float a=mix(1.-smoothstep(.36,1.,r),exp(-3.8*r*r),blur);
  gl_FragColor=vec4(tint,alpha*a);
  #include <colorspace_fragment>
 }`,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
 let obj=new T.Points(geo,mat);obj.frustumCulled=false;scene.add(obj);
 return mat.uniforms
}
export function winter(scene,tail){
 sky(scene);const shadow=snowField(scene,tail);
 let layers=[particles(scene,1560,0),particles(scene,mobile?340:610,1),particles(scene,270,2)];
 return(t,h)=>{shadow();for(let u of layers){u.time.value=t;u.pixels.value=h}}
}
