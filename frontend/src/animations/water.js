import * as THREE from 'three';
import { WaterIdle } from './water-idle.js';
import { WaterSimulation } from './water-simulation.js';
import { createWaterSurface } from './water-surface.js';
import { disposeScene } from './lifecycle.js';

export function createWater(canvas, button) {
  const renderer = new THREE.WebGLRenderer({canvas, antialias:false, alpha:true, powerPreference:'high-performance'});
  renderer.debug.onShaderError=()=>{throw new Error('Water shader compilation failed');};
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
  let time=0, waveDuration=9, buttonVisible=false, started=false, running=false;
  let viewportWidth=0, viewportHeight=0;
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
  let pressedPointer=null, pointerGesture=false, cancelledPress=false, isTouchPress=false;
  const insideButton=event=>{
    const rect=button.getBoundingClientRect();
    return event.clientX>=rect.left && event.clientX<=rect.right
      && event.clientY>=rect.top && event.clientY<=rect.bottom;
  };
  on('pointerdown',event=>{
    if(!event.isPrimary || event.button!==0)return;
    pointerGesture=true;
    isTouchPress=event.pointerType==='touch';
    cancelledPress=false;
    pressedPointer=event.pointerId;
    button.classList.add('is-water-pressed');
    activity();emit(.036);
    // Timestamp the actual press impulse, not hover or the idle animation.
    if(!motion.matches)button.dataset.waterPressStarted=String(performance.now());
    else delete button.dataset.waterPressStarted;
  });
  const trackPress=event=>{
    if(event.pointerId!==pressedPointer)return;
    if(isTouchPress && !insideButton(event))cancelledPress=true;
    button.classList.toggle('is-water-pressed', insideButton(event) && !cancelledPress);
    activity();
  };
  window.addEventListener('pointermove',trackPress,{signal:events.signal,passive:true});
  window.addEventListener('pointerup',event=>{
    if(event.pointerId!==pressedPointer)return;
    trackPress(event);
    if(!insideButton(event))cancelledPress=true;
    pressedPointer=null;
    button.classList.remove('is-water-pressed');
  },{signal:events.signal,passive:true});
  window.addEventListener('pointercancel',event=>{
    if(event.pointerId!==pressedPointer)return;
    cancelledPress=true;pressedPointer=null;button.classList.remove('is-water-pressed');activity();
    delete button.dataset.waterPressStarted;
  },{signal:events.signal,passive:true});
  window.addEventListener('blur',()=>{
    cancelledPress=true;pressedPointer=null;button.classList.remove('is-water-pressed');activity();
    delete button.dataset.waterPressStarted;
  },{signal:events.signal});
  // Capture runs before the Vue click handler that opens the contact form.
  button.addEventListener('click',event=>{
    if(!pointerGesture || event.detail===0)return;
    if(cancelledPress){event.preventDefault();event.stopImmediatePropagation();}
  },{capture:true,signal:events.signal});
  on('click',event=>{
    activity();
    if(!pointerGesture || event.detail===0)emit(.036);
    pointerGesture=false;
  });
  on('contextmenu',event=>{if(pointerGesture && isTouchPress)event.preventDefault();});
  on('pointermove',activity);on('keydown',activity);
  const observer=new IntersectionObserver(([entry])=>{buttonVisible=entry.isIntersecting && entry.intersectionRatio>=.8;activity();},{threshold:[0,.8]});
  observer.observe(button);
  return {
    resize(width,height) {
      // ResizeObserver's initial notification must not cancel the opening pair.
      if(width===viewportWidth&&height===viewportHeight)return;
      viewportWidth=width;viewportHeight=height;
      renderer.setSize(width,height,false);camera.aspect=width/height;
      camera.updateProjectionMatrix();camera.updateMatrixWorld();locateImpact();activity();
    },
    pause() {running=false;activity();},
    resume() {running=true;},
    render(dt) {
      time+=dt;
      if(pressedPointer!==null)idle.activity(time);
      const allowed=buttonVisible&&!motion.matches&&(dt>0||(running&&!started));
      // The first visible cycle uses the same jumps and impact timing as idle.
      // No independent opening impulse before the button has moved.
      if(!started&&allowed){started=true;idle.next=time;}
      const state=idle.update(time,allowed);
      button.style.translate=`0 ${state.offset}px`;
      for(let i=0;i<state.pulses;i++)emit(.016);
      simulation.update(dt,time);water.update(time,simulation.fade(time),impact);renderer.render(scene,camera);
    },
    dispose() {
      observer.disconnect();events.abort();button.style.translate='';button.classList.remove('is-water-pressed');
      delete button.dataset.waterPressStarted;
      simulation.gpu.dispose();disposeScene(scene);renderer.dispose();
    },
  };
}
