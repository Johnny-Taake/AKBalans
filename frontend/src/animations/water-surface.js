import * as THREE from 'three';
import { Water } from 'three/addons/objects/Water.js';
import { Sky } from 'three/addons/objects/Sky.js';

// Seamless height noise with many directions and warped coordinates breaks up
// the regular interference grid of the previous five-wave normal map.
function waterNormals(){
  const size=256,data=new Uint8Array(size*size*4),heights=new Float32Array(size*size);
  let seed=7319;
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  const modes=Array.from({length:40},()=>{
    const angle=random()*Math.PI*2,frequency=3+random()*22;
    const kx=Math.round(Math.cos(angle)*frequency),ky=Math.round(Math.sin(angle)*frequency);
    return {kx,ky,phase:random()*Math.PI*2,amplitude:(.6+random()*.4)/frequency};
  });
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const u=x/size,v=y/size;
    const wx=u+.026*Math.sin(2*Math.PI*(2*v+u))+.011*Math.sin(2*Math.PI*(3*v-u));
    const wy=v+.022*Math.sin(2*Math.PI*(2*u-v))+.013*Math.cos(2*Math.PI*(u+3*v));
    let h=0;
    for(const m of modes)h+=Math.sin(2*Math.PI*(m.kx*wx+m.ky*wy)+m.phase)*m.amplitude;
    heights[y*size+x]=h;
  }
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const dx=(heights[y*size+(x+1)%size]-heights[y*size+(x+size-1)%size])*1.8;
    const dy=(heights[((y+1)%size)*size+x]-heights[((y+size-1)%size)*size+x])*1.8;
    const n=new THREE.Vector3(-dx,-dy,1).normalize(),i=(y*size+x)*4;
    data[i]=(n.x*.5+.5)*255;data[i+1]=(n.y*.5+.5)*255;data[i+2]=(n.z*.5+.5)*255;data[i+3]=255;
  }
  const texture=new THREE.DataTexture(data,size,size);
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
  texture.minFilter=THREE.LinearMipmapLinearFilter;texture.magFilter=THREE.LinearFilter;
  texture.generateMipmaps=true;texture.needsUpdate=true;return texture;
}
export function createWaterSurface(scene,simulation){
  const sun=new THREE.Vector3(-.23,.53,-.82).normalize();
  const sky=new Sky();sky.scale.setScalar(1000);
  sky.material.uniforms.showSunDisc.value=0;
  sky.material.uniforms.turbidity.value=2.8;
  sky.material.uniforms.rayleigh.value=1.5;
  sky.material.uniforms.mieCoefficient.value=.003;
  sky.material.uniforms.mieDirectionalG.value=.78;
  sky.material.uniforms.sunPosition.value.copy(sun);scene.add(sky);
  // Soft, static high clouds supply broad reflections. Water normals move them.
  const clouds=new THREE.Mesh(new THREE.SphereGeometry(800,32,16),new THREE.ShaderMaterial({
    side:THREE.BackSide,transparent:true,depthWrite:false,
    vertexShader:`varying vec3 direction;void main(){direction=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
      varying vec3 direction;
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}
      void main(){vec3 d=normalize(direction);vec2 p=d.xz/max(d.y,.18)*1.2;
        float n=noise(p)*.57+noise(p*2.13)*.28+noise(p*4.37)*.15;
        float a=smoothstep(.43,.74,n)*smoothstep(.08,.4,d.y)*.44;
        gl_FragColor=vec4(vec3(.72,.80,.86),a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));scene.add(clouds);
  const surface=new Water(new THREE.PlaneGeometry(40,40,320,320),{
    textureWidth:1024,textureHeight:1024,
    waterNormals:waterNormals(),sunDirection:sun,sunColor:0xfff5e7,
    waterColor:0x004e69,distortionScale:1.45,
  });
  surface.rotation.x=-Math.PI/2;surface.frustumCulled=false;
  const material=surface.material;
  material.uniforms.size.value=19;
  material.uniforms.heightField={value:simulation.texture};
  material.uniforms.rippleFade={value:0};
  material.uniforms.impactCenter={value:new THREE.Vector2()};
  const waveGLSL=`
    uniform sampler2D heightField;uniform float rippleFade;uniform vec2 impactCenter;
    vec3 wave(vec2 p){
      // Gentle spatial warping and irregular fading break the perfect circular ridge.
      vec2 drift=vec2(sin(p.y*2.1+p.x*.8),cos(p.x*1.7-p.y*.6))*.035;
      vec2 uv=(p+drift)/40.+.5;vec2 d=vec2(1./512.,0.);
      float h=texture2D(heightField,uv).r;
      vec2 slope=vec2(texture2D(heightField,uv+d).r-texture2D(heightField,uv-d).r,
        texture2D(heightField,uv+d.yx).r-texture2D(heightField,uv-d.yx).r)/(80./512.);
      // No singular bright flash directly below the HTML button.
      float mask=smoothstep(.20,.58,length((p-impactCenter)*vec2(.65,1.)));
      float waveVariation=.76+.14*sin(p.x*1.9+p.y*1.2)*cos(p.y*2.3-p.x*.7)
        +.10*sin(p.x*3.7-p.y*1.6);
      return vec3(slope,h)*rippleFade*mask*waveVariation;
    }
  `;
  material.vertexShader=waveGLSL+material.vertexShader;
  material.vertexShader=material.vertexShader.replace('worldPosition = mirrorCoord.xyzw;',
    'worldPosition = mirrorCoord.xyzw; worldPosition.y += wave(worldPosition.xz).z;');
  material.vertexShader=material.vertexShader.replace('vec4 mvPosition =  modelViewMatrix * vec4( position, 1.0 );',
    'vec4 mvPosition = viewMatrix * worldPosition;');
  material.fragmentShader=waveGLSL+material.fragmentShader;
  const normalLine='vec3 surfaceNormal = normalize( noise.xzy * vec3( 1.5, 1.0, 1.5 ) );';
  if(!material.fragmentShader.includes(normalLine))throw new Error('Water shader changed: normal integration must be reviewed.');
  material.fragmentShader=material.fragmentShader.replace(normalLine,`
    vec3 buttonWave=wave(worldPosition.xz);
    // Broad reflected skylight, broken into slowly drifting, softly warped patches.
    vec2 lightUv=worldPosition.xz*vec2(.19,.11);
    lightUv+=vec2(.055*sin(lightUv.y*2.7+time*.08),.035*cos(lightUv.x*3.1-time*.06));
    vec2 cloudA=(lightUv-vec2(-.30,-.55))/vec2(.62,.85);
    vec2 cloudB=(lightUv-vec2(.62,-.95))/vec2(.48,.65);
    float skySheen=clamp(exp(-dot(cloudA,cloudA)*1.3)*.9
      +exp(-dot(cloudB,cloudB)*1.4)*.65,0.,1.);
    float capillaryStrength=mix(1.,.32,skySheen);
    vec2 fine=texture2D(normalSampler,worldPosition.xz*.43+vec2(time*.021,-time*.017)).rg*2.-1.;
    vec3 surfaceNormal=normalize(vec3((noise.x*.29+fine.x*.035)*capillaryStrength-buttonWave.x*2.35,
      max(noise.z,.65),(noise.y*.29+fine.y*.035)*capillaryStrength-buttonWave.y*2.35));
  `);
  // Keep diffuse daylight and sky reflections, but remove the direct solar highlight.
  material.fragmentShader=material.fragmentShader.replace(
    '100.0, 2.0, 0.5, diffuseLight, specularLight',
    '85.0, 0.0, 0.5, diffuseLight, specularLight');
  // Cool teal grading and paired crest/trough contrast match the reference.
  // The crest response follows the simulated slopes and vanishes with the wave.
  material.fragmentShader=material.fragmentShader.replace('vec3 outgoingLight = albedo;', `
    float crest=clamp(dot(buttonWave.xy,vec2(-.25,.95)),-.28,.28);
    vec3 outgoingLight=albedo*vec3(.46,.82,.92);
    outgoingLight*=1.+crest*.65;
    outgoingLight+=vec3(.11,.24,.29)*max(crest,0.);
    // A broad luminous veil, not a sun disc: retain the moving wave crests beneath it.
    vec3 softSky=vec3(.105,.235,.29)+reflectionSample*vec3(.10,.15,.17);
    float veil=skySheen*.36;
    outgoingLight=mix(outgoingLight,outgoingLight*.72+softSky,veil);

  `);
  material.needsUpdate=true;scene.add(surface);
  return {surface,update(time,fade,impact){
    material.uniforms.time.value=time*.42;
    material.uniforms.heightField.value=simulation.texture;
    material.uniforms.rippleFade.value=fade;
    material.uniforms.impactCenter.value.set(impact.x,impact.z);
  }};
}
