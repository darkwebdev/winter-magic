import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {group,dressed,mobile,clamp,pi,smooth} from './geometry.js';
import {makeBody,makeTail} from './body.js';
import {makeHead} from './face.js';
import {antlers,outfit} from './costume.js';
import {bakeShade} from './shade.js';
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
 scene.add(new T.HemisphereLight(0xfffdfa,0xd6e0ea,1.35));
 light(0xfff5e7,2.0,-4,6,5);light(0xe5f0ff,.75,4,3,3);
 light(0xfff6ea,1.35,-3,3,-4);light(0xe2edff,1.55,3,4,-3);

 const cat=group(scene),body=makeBody(cat),tail=makeTail(cat),{head,blink,ears,follow}=makeHead(cat);
 const band=group(head);antlers(band);band.scale.setScalar(.74);band.position.set(0,.1,.1);
 const {scarf,bell}=outfit(cat);
 head.rotation.order='YXZ';
 head.position.set(.13,3.744,.87);head.rotation.z=-.126;
 scarf.position.x=.071;
 bakeShade(cat,band,scarf);
 // Enlarge the head only after baking, so the neck is not shaded as if it were inside it.
 head.scale.setScalar(1.24);
 const snow=winter(scene,tail);
 // Camera preview parameters: yaw and elev in degrees, zoom as a factor, y in scene units.
 const params=new URLSearchParams(location.search);
 const toggle=document.querySelector('#outfit');
 function dress(on){
  scarf.visible=band.visible=on;dressed.value=Number(on);
  toggle.setAttribute('aria-pressed',String(on));
 }
 dress(params.get('outfit')==='1');
 toggle.hidden=false;
 toggle.onclick=()=>{dress(!scarf.visible);dirty=true};
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 const controls=new OrbitControls(camera,canvas);
 controls.enablePan=false;controls.enableDamping=!motion.matches;controls.dampingFactor=.085;
 controls.minPolarAngle=.39;controls.maxPolarAngle=pi/2+.047;
 controls.rotateSpeed=.7;controls.zoomSpeed=.8;
 controls.minDistance=3.29;controls.maxDistance=18.6;
 const distance=13.1;
 // Expand the vertical field in portrait, keeping the same perspective on the face.
 function resize(){
  let w=innerWidth,h=innerHeight,ratio=w/h;
  renderer.setPixelRatio(Math.min(devicePixelRatio,mobile?1.65:2,Math.sqrt(2300000/(w*h))));
  renderer.setSize(w,h,false);camera.aspect=ratio;
  camera.updateProjectionMatrix();
  const x=.032-.179*smooth(.77,.51,ratio);
  camera.position.x+=x-controls.target.x;controls.target.x=x;
 }
 resize();addEventListener('resize',resize);
 let yaw=Number(params.get('yaw'))*pi/180,elev=Number(params.get('elev')??8)*pi/180;
 const initialHeight=clamp(Number(params.get('y')??2.62),1.35,4.5);
 controls.target.y=initialHeight;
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
  if(ray.intersectObjects([body,head,tail,scarf],true).some(hit=>{
   for(let p=hit.object;p;p=p.parent)if(!p.visible)return false;
   return true
  })){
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
  const breath=still?0:sin(t*1.94)*.004;
  const flick=still?0:pulse(t%7.3,4.75,.25)*sin(t*31)*.133;
  const idle=still?0:.026*sin(t*.71)+.011*sin(t*1.16);
  body.scale.y=1+breath;body.scale.x=1+breath*.45;
  head.position.y=3.744+breath*3+.066*flinch-.034*glare;
  head.position.z=.87-.053*flinch;
  head.rotation.set(.008+breath*.38-.078*flinch+.076*glare,-.029+idle+.128*direction*glare,-.126+idle*.34-.089*glare);
  follow(body);
  scarf.position.y=breath*.76;
  bell.rotation.z=-.064-breath*1.2+(still?0:.41*sin(16*r)*exp(-r*3.21));
  bell.position.x=.124+.132*sin(bell.rotation.z+.064);
  ears[0].rotation.z=.289*glare+flick;
  ears[1].rotation.z=-.322*glare+(still?0:pulse(t%9.1,6.51,.24)*sin(29*t)*.164);
  tail.rotation.y=still?0:.046*sin(t*1.26)+.058*sin(t*3)*pulse(t%8.5,2.14,.72)+.177*sin(r*11)*exp(-r*2.7);
  tail.rotation.z=still?0:-.004*(1-cos(t*1.17))-.029*glare;
  const blinkTime=t%11.2;
  const b=still?(r<.4 ? .41 : 0):Math.max(pulse(blinkTime,3.91,.094),pulse(blinkTime,9.21,.107),pulse(blinkTime,9.54,.074),pulse(r,.126,.069),.30*glare);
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
  const azimuth=controls.getAzimuthalAngle(),side=sin(azimuth);
  const rear=smooth(.14,-.94,cos(azimuth));
  // Preserve the portrait crop while orbiting the longer dimension of the pose.
  const halfHeight=.2586+.048*rear;
  const front=cos(azimuth),polar=controls.getPolarAngle();
  let halfWidth=.164+.018*side*side;
  for(const p of tail.userData.shadow){
   const x=p.x+tail.position.x-controls.target.x,z=p.z+tail.position.z;
   const depth=distance-(x*side+z*front)*sin(polar)+2.17*cos(polar);
   halfWidth=Math.max(halfWidth,(Math.abs(x*front-z*side)+.46)/depth)
  }
  const fov=360/pi*Math.atan(Math.max(halfHeight,halfWidth/camera.aspect));
  if(fov!==camera.fov){camera.fov=fov;camera.updateProjectionMatrix()}
  if(!params.has('y')){
   // Follow the face when zooming in and leave room for the tail when orbiting.
   const radius=controls.getDistance();

   const height=initialHeight+1.285*smooth(10.16,5.46,radius)
     -rear*(.28+.195*smooth(1.51,1.04,controls.getPolarAngle()))*smooth(8.7,11.8,radius);
   camera.position.y+=height-controls.target.y;
   controls.target.y=height
  }
  if(!still||dirty||now-reacted<.53||lastBlink!==0){
   animate(still?0:now-startTime,now-reacted,still);
   renderer.render(scene,camera);dirty=false
  }
  requestAnimationFrame(draw)
 }
 draw();status.remove()
}
