import * as THREE from 'three';
import { disposeScene } from './lifecycle.js';
import background from './assets/background.png';
import metalReference from './assets/top-metal-reference.png';
import contactReference from './assets/top-contact.png';

export function createTop(canvas) {
const manager = new THREE.LoadingManager();
const texturesReady = new Promise((resolve, reject) => {
  manager.onLoad = resolve;
  manager.onError = url => reject(new Error(`Unable to load top texture: ${url}`));
});
const loader = new THREE.TextureLoader(manager);
let innerWidth = canvas.clientWidth, innerHeight = canvas.clientHeight;

// A clean plate extracted from the video sits behind the live, transparent 3D render.
const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, premultipliedAlpha: false, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
renderer.setClearColor(0x000000, 0);
const camera = new THREE.PerspectiveCamera(19, innerWidth / innerHeight, 0.1, 65);
camera.position.set(0, 1.85, 15.8);
camera.lookAt(0, 1.40, 0);

let seed = 86;
function random() { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; }
function canvasTexture(width, height, draw) {
  const element = document.createElement('canvas'); element.width = width; element.height = height;
  draw(element.getContext('2d'), width, height);
  const texture = new THREE.CanvasTexture(element); texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
const ground = new THREE.Mesh(new THREE.PlaneGeometry(100, 100), new THREE.ShadowMaterial({ opacity: .16, depthWrite: false }));
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
scene.add(new THREE.HemisphereLight('#d4d1c5', '#17150f', .3));
const key = new THREE.DirectionalLight('#fff5e3', .65);
key.position.set(-5, 7, 4); key.castShadow = false;
key.shadow.mapSize.set(2048, 2048); key.shadow.camera.left = -7; key.shadow.camera.right = 7;
key.shadow.camera.top = 6; key.shadow.camera.bottom = -6; key.shadow.normalBias = .018; key.shadow.bias = -.00015; key.shadow.radius = 4;
scene.add(key);
const fill = new THREE.DirectionalLight('#e2e5e5', .15); fill.position.set(3, 4, -2); scene.add(fill);

// Silhouette measured in the same source frame as the photographic material.
// Coordinates are radius in pixels and vertical position in the 1280x752 video.
const sourceProfile=[
  [0,568],[9,565],[16,555],[25,537],[38,513],[53,491],[73,471],[101,453],[139,443],
  [156,440],[158,437],[158,419],[155,416],[129,414],[98,408],[72,396],
  [53,376],[39,349],[29,315],[23,278],[19,237],[17,197],[16,184],[12,177],[6,174],[0,173],
];
const profile=[];
// Keep the machined rim crisp, while interpolating the curved body sections.
const points=sourceProfile.map(([r,y])=>new THREE.Vector2(r/155,(568-y)/155));
profile.push(...new THREE.SplineCurve(points.slice(0,10)).getPoints(100));
profile.push(...points.slice(10,14));
profile.push(...new THREE.SplineCurve(points.slice(14)).getPoints(180));
const pivot = new THREE.Group(); scene.add(pivot);
const spinning = new THREE.Group(); pivot.add(spinning); pivot.scale.set(1.10,1.12,1.10);
const metalPhoto=loader.load(metalReference);
metalPhoto.colorSpace=THREE.SRGBColorSpace;
metalPhoto.anisotropy=renderer.capabilities.getMaxAnisotropy();
const tableReflection=loader.load(background);
tableReflection.colorSpace=THREE.SRGBColorSpace;
tableReflection.anisotropy=renderer.capabilities.getMaxAnisotropy();
// Camera-facing projection onto a real lathed mesh. The original lighting is
// baked into this image: it is a reference-matched material, not a relightable PBR scan.
const metal=new THREE.ShaderMaterial({
  uniforms:{metalPhoto:{value:metalPhoto},spin:{value:0},defocus:{value:0},tableReflection:{value:tableReflection},tableOffset:{value:new THREE.Vector2()}},
  vertexShader:`
    uniform float spin;
    varying vec2 metalUv;
    varying vec3 surfaceNormal;
    varying vec3 viewPosition;
    varying float localHeight;
    void main(){
      surfaceNormal=normalize(normalMatrix*normal);
      viewPosition=(modelViewMatrix*vec4(position,1.)).xyz;
      localHeight=position.y;
      float frontX=cos(spin)*position.x+sin(spin)*position.z;
      float sourceHeight=position.y<=.969?position.y/1.02:position.y-.019;
      metalUv=vec2((170.+frontX*155.+sourceHeight*1.3)/340.,(12.+sourceHeight*155.)/420.);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
  fragmentShader:`
    uniform sampler2D metalPhoto;
    uniform float defocus;
    uniform sampler2D tableReflection;
    uniform vec2 tableOffset;
    uniform float spin;
    varying vec2 metalUv;
    varying vec3 surfaceNormal;
    varying vec3 viewPosition;
    varying float localHeight;
    void main(){
      // A small Gaussian footprint softens photographed machining details only.
      // At zero defocus all taps coincide, preserving the original sharp texture.
      vec2 d=vec2(defocus/340.,defocus/420.);
      vec3 color=texture2D(metalPhoto,metalUv).rgb*4.;
      color+=2.*texture2D(metalPhoto,metalUv+vec2(d.x,0.)).rgb;
      color+=2.*texture2D(metalPhoto,metalUv-vec2(d.x,0.)).rgb;
      color+=2.*texture2D(metalPhoto,metalUv+vec2(0.,d.y)).rgb;
      color+=2.*texture2D(metalPhoto,metalUv-vec2(0.,d.y)).rgb;
      color+=texture2D(metalPhoto,metalUv+d).rgb;
      color+=texture2D(metalPhoto,metalUv-d).rgb;
      color+=texture2D(metalPhoto,metalUv+vec2(d.x,-d.y)).rgb;
      color+=texture2D(metalPhoto,metalUv+vec2(-d.x,d.y)).rgb;
      color/=16.;
      // Sample the actual tabletop from the clean plate. Curved reflection
      // coordinates compress and bend its mottling across the lower cone.
      float lowerMask=smoothstep(.025,.14,localHeight)
        *(1.-smoothstep(.69,.83,localHeight));
      vec3 reflected=reflect(normalize(viewPosition),normalize(surfaceNormal));
      float projection=1./max(.38,abs(reflected.y));
      vec2 tableUv=vec2(
        .46+reflected.x*projection*.16+tableOffset.x,
        .135+reflected.z*projection*.045+tableOffset.y
      );
      tableUv=clamp(tableUv,vec2(.02,.025),vec2(.98,.265));
      // Only the photographed floor (bottom 26.5% of the frame) is sampled.
      vec2 blur=vec2(.0015,.002)+defocus*vec2(.001,.0015);
      vec3 reflectedTable=texture2D(tableReflection,tableUv).rgb*4.;
      reflectedTable+=texture2D(tableReflection,tableUv+blur).rgb;
      reflectedTable+=texture2D(tableReflection,tableUv-blur).rgb;
      reflectedTable+=texture2D(tableReflection,tableUv+vec2(blur.x,-blur.y)).rgb;
      reflectedTable+=texture2D(tableReflection,tableUv+vec2(-blur.x,blur.y)).rgb;
      reflectedTable/=8.;
      // Concentrate floor detail on the face toward the viewer, fading at the sides.
      float facing=max(dot(normalize(surfaceNormal),normalize(-viewPosition)),0.);
      float frontMask=pow(smoothstep(.18,.78,facing),2.);
      float tableLuma=dot(reflectedTable,vec3(.2126,.7152,.0722));
      float shimmer=.5+.5*sin(spin*.38+tableUv.x*37.+tableUv.y*21.);
      float glint=.0015*smoothstep(.025,.10,tableLuma)*pow(shimmer,3.);
      glint*=1.-.65*clamp(defocus/2.2,0.,1.);
      vec3 underside=color*.65+frontMask*(reflectedTable*.10+vec3(1.,.95,.86)*glint);
      color=mix(color,underside,lowerMask);
      // Separate tiny reflections of tabletop irregularities near the point.
      // Sample local contrast from the real floor, rather than drawing sparkles.
      float tipMask=smoothstep(.018,.065,localHeight)
        *(1.-smoothstep(.22,.36,localHeight))*frontMask;
      vec2 detailStep=vec2(.0035,.0025);
      float nearbyLuma=dot(texture2D(tableReflection,tableUv+detailStep).rgb,
        vec3(.2126,.7152,.0722));
      float surfaceDetail=smoothstep(.001,.013,abs(tableLuma-nearbyLuma));
      float tipPulse=pow(.5+.5*sin(spin*.57+tableUv.x*173.+tableUv.y*139.),6.);
      float tipGlint=.0022*tipMask*surfaceDetail*tipPulse;
      tipGlint*=1.-.8*clamp(defocus/2.2,0.,1.);
      color+=vec3(1.,.96,.88)*tipGlint;
      gl_FragColor=vec4(color,1.);
    }
  `,
});
const body = new THREE.Mesh(new THREE.LatheGeometry(profile, 192), metal);
const vertices=body.geometry.attributes.position;
for(let i=0;i<vertices.count;i++){
  const y=vertices.getY(i);
  vertices.setY(i,y+Math.min(y,.95)*.02);
}
for(let i=0;i<vertices.count;i++){
  const x=vertices.getX(i),z=vertices.getZ(i),y=vertices.getY(i);
  const angle=Math.atan2(z,x);
  const ripple=1+.0005*Math.sin(angle*31+y*19)+.0003*Math.sin(angle*57-y*33);
  vertices.setXYZ(i,x*ripple,y,z*ripple);
}
body.geometry.computeVertexNormals();
body.castShadow = true; body.receiveShadow = true; spinning.add(body);
const contactMap = canvasTexture(128,128,(ctx,w,h)=>{
  const grad=ctx.createRadialGradient(w/2,h/2,0,w/2,h/2,w/2);grad.addColorStop(0,'rgba(0,0,0,.8)');grad.addColorStop(.3,'rgba(0,0,0,.3)');grad.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);
});
const contact = new THREE.Mesh(new THREE.PlaneGeometry(.72,.65),new THREE.MeshBasicMaterial({map:contactMap,transparent:true,depthWrite:false}));
contact.rotation.x=-Math.PI/2;contact.position.y=.008;scene.add(contact);
const castShadow=new THREE.Mesh(new THREE.PlaneGeometry(2.5,1.5),
  new THREE.MeshBasicMaterial({map:contactMap,transparent:true,depthWrite:false,opacity:.15}));
castShadow.rotation.x=-Math.PI/2;castShadow.position.y=.0005;scene.add(castShadow);

// A darkening matte extracted from the original film against the clean tabletop.
// Anchor its upper edge at the tip; no synthetic mirrored mesh below the floor.
const contactPhoto=loader.load(contactReference);
const photoContact=new THREE.Sprite(new THREE.SpriteMaterial({
  map:contactPhoto,transparent:true,depthWrite:false,depthTest:false,opacity:1,
}));
photoContact.center.set(.5,1.);
photoContact.scale.set(1.24,1.24,1.);
photoContact.renderOrder=-1;
scene.add(photoContact);

// Temporal supersampling: render actual sub-frame positions across an exposure.
// Only the 3D layer blurs. The photographed background stays untouched.
const sampleCount = 6;
const samples = Array.from({length:sampleCount},()=>new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,depthBuffer:true}));
const resolveScene=new THREE.Scene();
const resolveCamera=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
const resolveMaterial=new THREE.ShaderMaterial({
  uniforms:Object.fromEntries(samples.map((target,i)=>['frame'+i,{value:target.texture}])),
  depthTest:false,depthWrite:false,
  vertexShader:`varying vec2 uvScreen; void main(){uvScreen=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader:`
    varying vec2 uvScreen;
    ${samples.map((_,i)=>`uniform sampler2D frame${i};`).join('\n')}
    void main(){
      vec4 sum=vec4(0.);
      ${samples.map((_,i)=>`{vec4 c=texture2D(frame${i},uvScreen);sum+=vec4(c.rgb*c.a,c.a);}`).join('\n')}
      sum/=6.;
      gl_FragColor=vec4(sum.rgb/max(sum.a,.00001),sum.a);
      // Preserve the source photograph exposure; only encode linear RGB for display.
      #include <colorspace_fragment>
    }`,
});
resolveScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2,2),resolveMaterial));
// A smooth closed orbit on the tabletop. Depth changes the apparent scale and
// contact height through perspective; the point never lifts off the surface.
function pose(t){
  const phase=t/4.466667*Math.PI*2-.34;
  const angle=phase+.055*Math.sin(phase*2);
  const x=-1.12+1.18*Math.sin(angle);
  const z=.08+.43*Math.cos(angle);
  pivot.position.set(x,0,z);
  // Gentle inward lean follows the orbit; rotation is around the contact point.
  // A smaller precession component avoids a mechanically rigid bank.
  pivot.rotation.set(
    -.022*Math.cos(angle)+.004*Math.sin(angle*2+.3),
    0,
    .032*Math.sin(angle)+.004*Math.cos(angle*2+.5),
  );
  spinning.rotation.y=t*16;
  metal.uniforms.spin.value=spinning.rotation.y;
  metal.uniforms.tableOffset.value.set(x*.065,z*.035);
  contact.position.set(x,.001,z);
  const darkTable=THREE.MathUtils.smoothstep(x,-1.7,-.25);
  contact.material.opacity=.62;
  photoContact.position.set(x,0,z);
  photoContact.material.opacity=.90-.70*darkTable;
  castShadow.position.set(x+.55,.0005,z-.18);
  castShadow.material.opacity=.025+.28*darkTable;

}
function renderExposure(){
  const phase=time/4.466667*Math.PI*2;
  const pulse=Math.pow(.5+.5*Math.sin(phase*2-1.1),3);
  const shutter=(.003+.023*pulse)*speed;
  // Follow the same focus cycle as motion blur, with clear intervals between peaks.
  metal.uniforms.defocus.value=2.2*THREE.MathUtils.smoothstep(pulse,.12,.95);
  for(let i=0;i<sampleCount;i++){
    pose(time+(i/(sampleCount-1)-.5)*shutter);
    const jitterAngle=i*2.399963;
    const jitterRadius=.4*Math.sqrt((i+.5)/sampleCount);
    camera.setViewOffset(innerWidth,innerHeight,Math.cos(jitterAngle)*jitterRadius,Math.sin(jitterAngle)*jitterRadius,innerWidth,innerHeight);
    renderer.setRenderTarget(samples[i]);renderer.clear();renderer.render(scene,camera);
    camera.clearViewOffset();
  }
  pose(time);renderer.setRenderTarget(null);renderer.render(resolveScene,resolveCamera);
}

let time=0;
const speed=1;
return {
  ready: texturesReady,
  resize(width,height) {
    innerWidth=width;innerHeight=height;
    camera.aspect=width/height;
    camera.fov=THREE.MathUtils.radToDeg(2*Math.atan(Math.tan(THREE.MathUtils.degToRad(19/2))*Math.min(1,(1280/752)/camera.aspect)));
    camera.updateProjectionMatrix();renderer.setSize(width,height,false);
    samples.forEach(target=>target.setSize(Math.round(width*Math.min(devicePixelRatio,1.25)),Math.round(height*Math.min(devicePixelRatio,1.25))));
  },
  render(dt) {time+=dt;renderExposure();},
  dispose() {
    samples.forEach(target=>target.dispose());
    disposeScene(scene);disposeScene(resolveScene);renderer.dispose();
  },
};
}
