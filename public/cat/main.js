import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {group,mobile,clamp,pi,smooth} from './geometry.js';
import {makeBody,makeTail} from './body.js';
import {makeHead} from './face.js';
import {antlers,outfit} from './costume.js';
import {winter} from './winter.js';

const status=document.querySelector('#status');
const canvas=document.createElement('canvas');
canvas.setAttribute('aria-label','Grumpy Christmas Cat. Drag to rotate, scroll or pinch to zoom, and tap the cat.');
function fail(msg){status.className='';status.textContent=msg;canvas.remove()}
const context=canvas.getContext('webgl2',{antialias:true,alpha:false});
if(!context)fail('This 3D cat needs WebGL 2. Try a browser with hardware acceleration enabled.');
else try{start()}catch(e){fail('Couldn’t load the 3D cat. Please reload the page.');console.error(e)}

function start(){
 const renderer=new T.WebGLRenderer({canvas,context,antialias:true});
 document.body.append(canvas);
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(29,1,.05,110);
 scene.background=new T.Color(0x132d55);
 const light=(color,power,x,y,z)=>{let l=new T.DirectionalLight(color,power);l.position.set(x,y,z);scene.add(l)};
 scene.add(new T.HemisphereLight(0xfff0de,0xd4caff,1.42));
 light(0xffdfbf,2.1,-4,6,5);light(0xd0e5ff,1.14,4,3,3);
 light(0xffbd76,3.8,-3,3,-4);light(0xabcaff,3,3,4,-3);

 const cat=group(scene),body=makeBody(cat),tail=makeTail(cat),{head,blink,ears}=makeHead(cat);
 antlers(head);
 const {scarf,bell}=outfit(cat);
 head.rotation.order='YXZ';
 const snow=winter(scene);
 // Camera preview parameters: yaw and elev in degrees, zoom as a factor, y in scene units.
 const params=new URLSearchParams(location.search);
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 const controls=new OrbitControls(camera,canvas);
 controls.enablePan=false;controls.enableDamping=!motion.matches;controls.dampingFactor=.085;
 controls.minPolarAngle=.39;controls.maxPolarAngle=pi/2+.047;
 controls.rotateSpeed=.7;controls.zoomSpeed=.8;
 controls.minDistance=5.28;controls.maxDistance=18.6;
 const distance=12.56;
 // Expand the vertical field in portrait, keeping the same perspective on the face.
 function resize(){
  let w=innerWidth,h=innerHeight,ratio=w/h;
  renderer.setPixelRatio(Math.min(devicePixelRatio,mobile?1.65:2,Math.sqrt(2300000/(w*h))));
  renderer.setSize(w,h,false);camera.aspect=ratio;
  camera.fov=360/pi*Math.atan(Math.max(.2586,.197/ratio));camera.updateProjectionMatrix();
  const x=-.096-.164*smooth(.92,.56,ratio);
  camera.position.x+=x-controls.target.x;controls.target.x=x;
 }
 resize();addEventListener('resize',resize);
 let yaw=Number(params.get('yaw'))*pi/180,elev=Number(params.get('elev')??4)*pi/180;
 controls.target.y=clamp(Number(params.get('y')??2.535),1.35,3.92);
 camera.position.setFromSphericalCoords(distance/(+params.get('zoom')||1),pi/2-elev,yaw).add(controls.target);controls.update();

 let pressed=null,reacted=-1e4,direction=1;
 const ray=new T.Raycaster();
 canvas.addEventListener('pointerdown',e=>{
  pressed=e.isPrimary&&e.button===0?{id:e.pointerId,x:e.clientX,y:e.clientY}:null
 });
 canvas.addEventListener('pointermove',e=>{
  if(pressed&&Math.hypot(e.clientX-pressed.x,e.clientY-pressed.y)>7)pressed=null
 });
 canvas.addEventListener('pointercancel',()=>pressed=null);
 canvas.addEventListener('pointerup',e=>{
  if(pressed?.id!==e.pointerId)return;
  pressed=null;
  const coords=new T.Vector2(2*e.clientX/innerWidth-1,1-2*e.clientY/innerHeight);
  ray.setFromCamera(coords,camera);
  if(ray.intersectObject(cat,true).length){
   reacted=performance.now()/1000;direction=coords.x<0?-1:1
  }
 });
 const {sin,cos,exp}=Math;
 const pulse=(t,c,d)=>exp(-(((t-c)/d)**2));
 let lastBlink=0;
 function animate(t,elapsed,still){
  const r=elapsed<1.53?elapsed:10;
  const flinch=still?0:pulse(r,.175,.1);
  const glare=still?0:smooth(0,.19,r)*smooth(1.33,.53,r);
  const breath=still?0:sin(t*1.94)*.014;
  const flick=still?0:pulse(t%7.3,4.75,.25)*sin(t*31)*.133;
  const idle=still?0:.026*sin(t*.71)+.011*sin(t*1.16);
  body.scale.y=1+breath;body.scale.x=1+breath*.45;
  head.position.y=3.119+breath+.066*flinch-.034*glare;
  head.position.z=.228-.053*flinch;
  head.rotation.set(-.021+breath*.38-.078*flinch+.076*glare,.155+idle+.128*direction*glare,.145+idle*.34-.089*glare);
  scarf.position.y=breath*.76;
  bell.rotation.z=-.064-breath*1.2+(still?0:.41*sin(16*r)*exp(-r*3.21));
  bell.position.x=.18+.184*sin(bell.rotation.z+.064);
  ears[0].rotation.z=.38*glare+flick;
  ears[1].rotation.z=-.47*glare+(still?0:pulse(t%9.1,6.51,.24)*sin(29*t)*.164);
  tail.rotation.y=still?0:.046*sin(t*1.26)+.058*sin(t*3)*pulse(t%8.5,2.14,.72)+.177*sin(r*11)*exp(-r*2.7);
  tail.rotation.z=still?0:-.021*(1-cos(t*1.17))-.095*glare;
  const blinkTime=t%11.2;
  const b=still?(r<.4 ? .41 : 0):Math.max(pulse(blinkTime,3.91,.094),pulse(blinkTime,9.21,.107),pulse(blinkTime,9.54,.074),pulse(r,.126,.069),.48*glare);
  const amount=b<.002?0:b;
  if(amount!==lastBlink){blink(amount);lastBlink=amount}
  snow(t,canvas.height)
 }
 const startTime=performance.now()/1000;
 let dirty=true;
 controls.addEventListener('change',()=>dirty=true);
 motion.addEventListener('change',()=>{controls.enableDamping=!motion.matches;dirty=true});
 addEventListener('resize',()=>dirty=true);
 function draw(){
  const now=performance.now()/1000,still=motion.matches;
  controls.update();
  if(!still||dirty||now-reacted<.53||lastBlink!==0){
   animate(still?0:now-startTime,now-reacted,still);
   renderer.render(scene,camera);dirty=false
  }
  requestAnimationFrame(draw)
 }
 draw();status.remove()
}
