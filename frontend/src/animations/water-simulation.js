import { HalfFloatType, LinearFilter, Vector4 } from 'three';
import { GPUComputationRenderer } from 'three/addons/misc/GPUComputationRenderer.js';

// GPUComputationRenderer is the official Three.js ping-pong compute addon.
// This solver starts at exactly zero and has no perpetual noise or wind force.
export class WaterSimulation {
  constructor(renderer) {
    this.size=512;this.extent=40;this.accumulator=0;this.queue=[];this.active=false;
    this.quietAt=0;
    this.gpu=new GPUComputationRenderer(this.size,this.size,renderer);
    this.gpu.setDataType(HalfFloatType);
    this.zero=this.gpu.createTexture();this.zero.image.data.fill(0);
    this.field=this.gpu.addVariable('heightField',`
      uniform vec4 impulse;
      void main(){
        vec2 uv=gl_FragCoord.xy/resolution.xy;
        vec2 texel=1./resolution.xy;
        vec2 state=texture2D(heightField,uv).rg;
        float axial=texture2D(heightField,uv+vec2(texel.x,0.)).r
          +texture2D(heightField,uv-vec2(texel.x,0.)).r
          +texture2D(heightField,uv+vec2(0.,texel.y)).r
          +texture2D(heightField,uv-vec2(0.,texel.y)).r;
        float diagonal=texture2D(heightField,uv+texel).r+texture2D(heightField,uv-texel).r
          +texture2D(heightField,uv+vec2(texel.x,-texel.y)).r
          +texture2D(heightField,uv+vec2(-texel.x,texel.y)).r;
        // Nine-point isotropic stencil reduces cross-shaped lattice dispersion.
        float lap=(4.*axial+diagonal-20.*state.r)/6.;
        float velocity=(state.g+.116508*lap)*.9990;
        float height=state.r+velocity;
        vec2 world=(uv-.5)*40.;
        vec2 offset=world-impulse.xy;
        float angle=atan(offset.y,offset.x);
        float radius=length(offset);
        float angularFade=smoothstep(.07,.28,radius);
        // Smooth uneven sectors, with a different orientation for each disturbance.
        float shape=1.+angularFade*(.10*sin(3.*angle+impulse.w)
          +.055*sin(5.*angle-impulse.w*1.7));
        float d2=dot(offset,offset)/(.36*.36*shape*shape);
        float sectors=1.+angularFade*(.24*sin(2.*angle+impulse.w)
          +.18*cos(5.*angle-impulse.w*.8));
        height+=impulse.z*sectors*(1.-d2)*exp(-d2);
        float edge=min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y));
        float damping=mix(.88,1.,smoothstep(0.,.075,edge));
        gl_FragColor=vec4(height*damping,velocity*damping,0.,1.);
      }`,this.zero);
    this.field.material.uniforms.impulse={value:new Vector4(0,0,0,0)};
    this.field.minFilter=LinearFilter;this.field.magFilter=LinearFilter;
    this.gpu.setVariableDependencies(this.field,[this.field]);
    const error=this.gpu.init();if(error)throw new Error(error);
  }
  disturb(x,z,strength,time,duration){
    // A small rebound produces a short train of rings, rather than one broad ridge.
    const orientation=Math.random()*Math.PI*2;
    for(const [delay,weight] of [[0,1],[.19,-.48],[.39,.24]]){
      const shift=delay*.24;
      this.queue.push({at:time+delay,value:new Vector4(
        x+Math.cos(orientation+delay*3.)*shift,
        z+Math.sin(orientation+delay*3.)*shift,
        strength*2.4*weight,orientation+delay*2.,
      )});
    }
    this.queue.sort((a,b)=>a.at-b.at);
    if(this.queue.length>24)this.queue.length=24;
    this.active=true;this.quietAt=time+duration+.39;
  }
  update(dt,time){
    if(!this.active)return;
    if(time>=this.quietAt){
      this.gpu.renderTexture(this.zero,this.gpu.getCurrentRenderTarget(this.field));
      this.gpu.renderTexture(this.zero,this.gpu.getAlternateRenderTarget(this.field));
      this.active=false;this.accumulator=0;this.queue.length=0;return;
    }
    this.accumulator+=Math.min(dt,.05);
    while(this.accumulator>=1/120){
      const stepTime=time-this.accumulator+1/120;
      const impulse=this.field.material.uniforms.impulse.value;
      impulse.set(0,0,0,0);
      if(this.queue.length&&this.queue[0].at<=stepTime)impulse.copy(this.queue.shift().value);
      this.gpu.compute();this.accumulator-=1/120;
    }
  }
  get texture(){return this.gpu.getCurrentRenderTarget(this.field).texture;}
  fade(time){return this.active?Math.min(1,Math.max(0,this.quietAt-time)):0;}
}
