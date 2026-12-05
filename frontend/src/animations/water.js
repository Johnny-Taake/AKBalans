import * as THREE from 'three';
import { WaterIdle } from './water-idle.js';
import { WaterSimulation } from './water-simulation.js';
import { createWaterSurface } from './water-surface.js';
import { disposeScene } from './lifecycle.js';

export function createWater(canvas, button) {
  const renderer = new THREE.WebGLRenderer({canvas, antialias:false, alpha:true, powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.75));
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=.66;
  const scene=new THREE.Scene();
  const camera=new THREE.PerspectiveCamera(35,1,.1,3000);
  camera.position.set(0,3,5);camera.lookAt(0,0,0);camera.updateMatrixWorld();
  let simulation;
  try { simulation=new WaterSimulation(renderer); }
  catch (error) {renderer.dispose();throw error;}
  const water=createWaterSurface(scene,simulation);
  const plane=new THREE.Plane(new THREE.Vector3(0,1,0),0);
  const raycaster=new THREE.Raycaster(), impact=new THREE.Vector3();
  const idle=new WaterIdle(), motion=matchMedia('(prefers-reduced-motion: reduce)');
  const events=new AbortController();
  let time=0, waveDuration=9, buttonVisible=false, started=false;
  function locateImpact() {
    const rect=canvas.getBoundingClientRect(), target=button.getBoundingClientRect();
    raycaster.setFromCamera(new THREE.Vector2((target.left+target.width/2-rect.left)/rect.width*2-1,1-(target.top+target.height/2-rect.top)/rect.height*2),camera);
    raycaster.ray.intersectPlane(plane,impact);
    let farthest=0;
    for(const x of [-1,1]) for(const y of [-1,1]) {
      raycaster.setFromCamera(new THREE.Vector2(x,y),camera);
      const hit=raycaster.ray.intersectPlane(plane,new THREE.Vector3());
      if(hit) farthest=Math.max(farthest,hit.distanceTo(impact));
    }
    waveDuration=(farthest+3)/3.2;
  }
  function activity() {idle.activity(time);button.style.translate='';}
  function emit(strength) {
    if(motion.matches)return;
    locateImpact();
    simulation.disturb(impact.x,impact.z,strength*1.65*(.85+Math.random()*.3),time,waveDuration);
  }
  const on=(type,handler)=>button.addEventListener(type,handler,{signal:events.signal});
  on('pointerenter',event=>{activity();if(event.pointerType!=='touch')emit(.018);});
  on('pointerleave',activity);
  on('focus',()=>{activity();if(button.matches(':focus-visible'))emit(.014);});
  let touchPointer=null, touchGesture=false, cancelledTouch=false;
  const insideButton=event=>{
    const rect=button.getBoundingClientRect();
    return event.clientX>=rect.left && event.clientX<=rect.right
      && event.clientY>=rect.top && event.clientY<=rect.bottom;
  };
  on('pointerdown',event=>{
    if(!event.isPrimary)return;
    touchGesture=event.pointerType==='touch';
    cancelledTouch=false;
    if(!touchGesture)return;
    touchPointer=event.pointerId;
    activity();emit(.036);
  });
  const trackTouch=event=>{
    if(event.pointerId!==touchPointer)return;
    if(!insideButton(event))cancelledTouch=true;
    activity();
  };
  window.addEventListener('pointermove',trackTouch,{signal:events.signal,passive:true});
  window.addEventListener('pointerup',event=>{
    if(event.pointerId!==touchPointer)return;
    trackTouch(event);touchPointer=null;
  },{signal:events.signal,passive:true});
  window.addEventListener('pointercancel',event=>{
    if(event.pointerId!==touchPointer)return;
    cancelledTouch=true;touchPointer=null;activity();
  },{signal:events.signal,passive:true});
  // Capture runs before the Vue click handler that opens the contact form.
  button.addEventListener('click',event=>{
    if(!touchGesture || event.detail===0)return;
    if(cancelledTouch){event.preventDefault();event.stopImmediatePropagation();}
  },{capture:true,signal:events.signal});
  on('click',event=>{
    activity();
    if(!touchGesture || event.detail===0)emit(.036);
    touchGesture=false;
  });
  on('contextmenu',event=>{if(touchGesture)event.preventDefault();});
  on('pointermove',activity);on('keydown',activity);
  const observer=new IntersectionObserver(([entry])=>{buttonVisible=entry.isIntersecting && entry.intersectionRatio>=.8;activity();},{threshold:[0,.8]});
  observer.observe(button);
  return {
    resize(width,height) {
      renderer.setSize(width,height,false);camera.aspect=width/height;
      camera.updateProjectionMatrix();camera.updateMatrixWorld();locateImpact();activity();
    },
    pause:activity,
    resume() {
      if (!started) {started=true;activity();emit(.016);}
    },
    render(dt) {
      time+=dt;
      if(touchPointer!==null)idle.activity(time);
      const state=idle.update(time,buttonVisible&&!motion.matches&&dt>0);
      button.style.translate=`0 ${state.offset}px`;
      for(let i=0;i<state.pulses;i++)emit(.016);
      simulation.update(dt,time);water.update(time,simulation.fade(time),impact);renderer.render(scene,camera);
    },
    dispose() {
      observer.disconnect();events.abort();button.style.translate='';
      simulation.gpu.dispose();disposeScene(scene);renderer.dispose();
    },
  };
}
