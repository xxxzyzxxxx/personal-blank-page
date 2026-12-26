import * as THREE from '/personal-blank-page/public/vendor/three/three.module.js';
import {solarCoordinates} from './solar.js';
import {backgroundPalette} from './sky.js';
import {CITIES} from './cities.js';
import {AURORA_LATS,AURORA_LONS} from './live.js';

// Future markers: attach meshes to markerRoot. All visual layers share this rotation root.
export function latLonToVector(latitude, longitude, radius=1.025) {
  const lat=latitude*Math.PI/180,lon=longitude*Math.PI/180;
  return new THREE.Vector3(radius*Math.cos(lat)*Math.cos(lon),radius*Math.sin(lat),-radius*Math.cos(lat)*Math.sin(lon));
}

function texturePoint(u,v,radius) {
  const phi=u*Math.PI*2,theta=v*Math.PI,sinTheta=Math.sin(theta);
  return [-Math.cos(phi)*sinTheta*radius,Math.cos(theta)*radius,Math.sin(phi)*sinTheta*radius];
}

function imagePixels(image) {
  const canvas=document.createElement('canvas');
  canvas.width=image.naturalWidth||image.width;canvas.height=image.naturalHeight||image.height;
  const context=canvas.getContext('2d',{willReadFrequently:true});
  context.drawImage(image,0,0,canvas.width,canvas.height);
  return {width:canvas.width,height:canvas.height,data:context.getImageData(0,0,canvas.width,canvas.height).data};
}

let dotSprite;
function getDotSprite() {
  if(dotSprite)return dotSprite;
  const canvas=document.createElement('canvas');canvas.width=32;canvas.height=32;
  const context=canvas.getContext('2d');
  const gradient=context.createRadialGradient(16,16,1,16,16,16);
  gradient.addColorStop(0,'rgba(255,255,255,1)');
  gradient.addColorStop(.48,'rgba(255,255,255,.96)');
  gradient.addColorStop(.78,'rgba(255,255,255,.46)');
  gradient.addColorStop(1,'rgba(255,255,255,0)');
  context.fillStyle=gradient;context.fillRect(0,0,32,32);
  dotSprite=new THREE.CanvasTexture(canvas);dotSprite.generateMipmaps=false;dotSprite.minFilter=THREE.LinearFilter;
  return dotSprite;
}

// A white-hot core with an amber halo for the head of the travel meteor.
function getMeteorSprite() {
  const canvas=document.createElement('canvas');canvas.width=64;canvas.height=64;
  const context=canvas.getContext('2d');
  const gradient=context.createRadialGradient(32,32,1,32,32,32);
  gradient.addColorStop(0,'rgba(255,255,250,1)');
  gradient.addColorStop(.16,'rgba(255,236,190,.95)');
  gradient.addColorStop(.36,'rgba(255,190,110,.38)');
  gradient.addColorStop(.7,'rgba(255,150,70,.08)');
  gradient.addColorStop(1,'rgba(255,140,60,0)');
  context.fillStyle=gradient;context.fillRect(0,0,64,64);
  const sprite=new THREE.CanvasTexture(canvas);sprite.generateMipmaps=false;sprite.minFilter=THREE.LinearFilter;
  return sprite;
}

function buildSurfacePoints(image,sunDirection) {
  const {width,height,data}=imagePixels(image),step=4;
  const positions=[],colors=[],coastPositions=[],coastColors=[];
  const sample=(x,y)=>{
    const px=((Math.max(0,Math.min(height-1,y))*width+((x%width)+width)%width)*4);
    const r=data[px],g=data[px+1],b=data[px+2];
    const ocean=b>r*1.10&&b>g*1.015&&b>42;
    return {r,g,b,ocean};
  };
  let seed=0x19a7f31d;
  const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
  for(let y=Math.max(step,Math.floor(height*.035));y<height-Math.floor(height*.035);y+=step) {
    const latitude=Math.abs(.5-y/height)*2;
    const keepAtPole=Math.max(.24,Math.cos(latitude*Math.PI/2));
    for(let x=0;x<width;x+=step) {
      const pixel=sample(x,y);if(pixel.ocean||random()>keepAtPole*.68)continue;
      const jx=(random()-.5)*step*1.36,jy=(random()-.5)*step*1.36;
      const u=(x+jx)/width,v=(y+jy)/height;
      const edge=sample(x-step,y).ocean||sample(x+step,y).ocean||sample(x,y-step).ocean||sample(x,y+step).ocean;
      positions.push(...texturePoint(u,v,1.011));
      const tone=.62+random()*.32+(edge?.12:0);
      colors.push(tone*.66,tone*.88,tone);
      if(edge&&random()>.22) {
        coastPositions.push(...texturePoint(u,v,1.018));
        const bright=.88+random()*.16;coastColors.push(bright*.76,bright*.93,bright);
      }
    }
  }
  const makePoints=(pointPositions,pointColors,size,opacity,nightTint)=>{
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(pointPositions,3));
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(pointColors,3));
    const material=new THREE.PointsMaterial({size,map:getDotSprite(),vertexColors:true,transparent:true,opacity,alphaTest:.025,depthWrite:false,blending:THREE.AdditiveBlending,sizeAttenuation:true,toneMapped:false});
    material.onBeforeCompile=shader=>{
      shader.uniforms.sunDirection=sunDirection;
      shader.uniforms.nightTint={value:nightTint};
      shader.vertexShader=`uniform vec3 sunDirection;
        uniform vec3 nightTint;
        ${nightLightGLSL}
      `+shader.vertexShader.replace('#include <color_vertex>',`
        #include <color_vertex>
        vec3 radial=normalize(position);
        float night=nightLight(dot(radial,sunDirection));
        vec3 toEye=normalize(-(modelViewMatrix*vec4(position,1.0)).xyz);
        float facing=dot(normalize(normalMatrix*radial),toEye);
        // Reduce overlap at grazing angles without blurring individual dots.
        float edgeGain=mix(.42,1.0,smoothstep(.0,.34,facing));
        vColor.rgb*=mix(vec3(1.0),nightTint*edgeGain,night);
      `);
    };
    return new THREE.Points(geometry,material);
  };
  return [
    makePoints(positions,colors,.0105,.94,new THREE.Vector3(.54,.79,1.0)),
    makePoints(coastPositions,coastColors,.0135,1,new THREE.Vector3(.62,1.03,1.32))
  ];
}

// Night lights emerge after the surface has already started to lose daylight.
const nightLightGLSL=`float nightLight(float solar){return 1.0-smoothstep(-.32,.08,solar);}`;

function buildLightPoints(image,sunDirection) {
  const {width,height,data}=imagePixels(image),positions=[],colors=[];
  let seed=0x72c3b1a9;
  const random=()=>{seed=(seed*1103515245+12345)>>>0;return seed/4294967296;};
  // Finer sources are sampled more sparsely so the dot count stays stable.
  const step=width>1024?3:2;
  for(let y=step;y<height-step;y+=step) for(let x=0;x<width;x+=step) {
    const i=(y*width+x)*4;
    const intensity=(data[i]*.30+data[i+1]*.59+data[i+2]*.11)/255;
    if(intensity<.10||random()>Math.min(.94,intensity*1.28))continue;
    positions.push(...texturePoint((x+(random()-.5)*step)/width,(y+(random()-.5)*step)/height,1.024));
    const glow=.66+Math.min(.34,intensity*.52)+random()*.07;
    colors.push(glow*1.35,glow*.82,glow*.27);
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  const material=new THREE.PointsMaterial({size:.012,map:getDotSprite(),vertexColors:true,transparent:true,opacity:.96,alphaTest:.025,depthWrite:false,blending:THREE.AdditiveBlending,sizeAttenuation:true,toneMapped:false});
  material.onBeforeCompile=shader=>{
    shader.uniforms.sunDirection=sunDirection;
    shader.vertexShader=`uniform vec3 sunDirection; varying float vNightLight; ${nightLightGLSL}\n`+shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\n vNightLight=nightLight(dot(normalize(position),sunDirection));'
    );
    shader.fragmentShader='varying float vNightLight;\n'+shader.fragmentShader.replace(
      '#include <alphatest_fragment>',
      'diffuseColor.a*=mix(.22,1.0,vNightLight);\n#include <alphatest_fragment>'
    );
  };
  return new THREE.Points(geometry,material);
}

function addStars(scene) {
  const positions=[],colors=[];let seed=0xaec741;
  const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
  for(let i=0;i<520;i++) {
    const radius=5.5+random()*5.5,theta=Math.acos(2*random()-1),phi=random()*Math.PI*2;
    positions.push(radius*Math.sin(theta)*Math.cos(phi),radius*Math.cos(theta),radius*Math.sin(theta)*Math.sin(phi));
    const strength=.22+random()*.5;colors.push(strength*.58,strength*.78,strength);
  }
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  scene.add(new THREE.Points(geometry,new THREE.PointsMaterial({size:.016,vertexColors:true,transparent:true,opacity:.62,depthWrite:false,blending:THREE.AdditiveBlending,sizeAttenuation:true})));
}

export async function createEarth(element,onMessage,onCitySelect=()=>{},onCityPosition=()=>{}) {
  const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.92;
  element.prepend(renderer.domElement);
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(45,1,.1,100);camera.position.z=3.18;
  const pitchRoot=new THREE.Group(),earthRoot=new THREE.Group();scene.add(pitchRoot);pitchRoot.add(earthRoot);
  const markerRoot=new THREE.Group();earthRoot.add(markerRoot);addStars(scene);
  const cityLayer=document.createElement('div');cityLayer.className='city-label-layer';cityLayer.hidden=true;element.append(cityLayer);
  const cityEntries=CITIES.map(city=>{
    const label=document.createElement('button');label.type='button';label.className='city-label';label.textContent=city.english;label.setAttribute('aria-label',`查看${city.name}时间`);
    label.addEventListener('pointerdown',event=>event.stopPropagation());
    label.addEventListener('click',event=>{event.stopPropagation();onCitySelect(city);});
    cityLayer.append(label);
    return {city,label,local:latLonToVector(city.latitude,city.longitude,1.033)};
  });
  const cityGeometry=new THREE.BufferGeometry();
  cityGeometry.setAttribute('position',new THREE.Float32BufferAttribute(cityEntries.flatMap(entry=>entry.local.toArray()),3));
  const cityPoints=new THREE.Points(cityGeometry,new THREE.PointsMaterial({size:.024,map:getDotSprite(),color:0xffba72,transparent:true,opacity:1,alphaTest:.025,depthWrite:false,blending:THREE.AdditiveBlending,sizeAttenuation:true,toneMapped:false}));
  cityPoints.visible=false;markerRoot.add(cityPoints);
  const selectedGeometry=new THREE.BufferGeometry();selectedGeometry.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0],3));
  const selectedPoint=new THREE.Points(selectedGeometry,new THREE.PointsMaterial({size:.075,map:getDotSprite(),color:0x8df5ff,transparent:true,opacity:1,alphaTest:.025,depthWrite:false,blending:THREE.AdditiveBlending,sizeAttenuation:true,toneMapped:false}));
  selectedPoint.visible=false;markerRoot.add(selectedPoint);

  const loader=new THREE.TextureLoader();
  let surfaceTexture,lightsTexture;
  try {
    // VIIRS Black Marble (2016) gives crisper city lights than the 2012 map; the
    // older JPEG stays as a fallback for copies made before it was added.
    surfaceTexture=await loader.loadAsync('/personal-blank-page/public/assets/earth.jpg');
    try {lightsTexture=await loader.loadAsync('/personal-blank-page/public/assets/earth-lights-2016.png');}
    catch {lightsTexture=await loader.loadAsync('/personal-blank-page/public/assets/earth-lights.jpg');}
  } catch {
    onMessage('地球纹理未能加载。请关闭服务后重新运行 start.cmd 下载资源。');
    throw new Error('Local Earth textures are incomplete.');
  }
  surfaceTexture.colorSpace=THREE.SRGBColorSpace;lightsTexture.colorSpace=THREE.SRGBColorSpace;
  surfaceTexture.anisotropy=lightsTexture.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());

  const sunDirection={value:new THREE.Vector3(1,0,0)};
  let solarState=solarCoordinates();
  // Live layers start empty: a 1 × 1 black cloud map and zeroed aurora values
  // are indistinguishable from "no clouds", so the globe is complete offline.
  const cloudMap={value:new THREE.DataTexture(new Uint8Array([0,0,0,0]),1,1,THREE.RGBAFormat)};cloudMap.value.needsUpdate=true;
  const cloudReady={value:0},liveTime={value:0},auroraIntensity={value:0};
  let auroraTarget=0,cloudTarget=0;
  const centerNormal=new THREE.Vector3(),xAxis=new THREE.Vector3(1,0,0),yAxis=new THREE.Vector3(0,1,0);
  const normalizeLongitude=value=>((value+180)%360+360)%360-180;
  const updateBackground=()=>{
    centerNormal.set(0,0,1).applyAxisAngle(xAxis,-pitchRoot.rotation.x).applyAxisAngle(yAxis,-earthRoot.rotation.y);
    const longitude=Math.atan2(-centerNormal.z,centerNormal.x)*180/Math.PI;
    const hourAngle=normalizeLongitude(longitude-solarState.longitude);
    const palette=backgroundPalette(centerNormal.dot(sunDirection.value),hourAngle);
    const root=document.documentElement.style;
    root.setProperty('--sky-top',palette.top);root.setProperty('--sky-mid',palette.mid);
    root.setProperty('--sky-bottom',palette.bottom);root.setProperty('--sky-glow',palette.glow);
    root.setProperty('--sky-x',(50-Math.sin(hourAngle*Math.PI/180)*22).toFixed(1)+'%');
    document.body.dataset.sky=palette.phase;
  };
  const updateSun=()=>{
    solarState=solarCoordinates();
    const [x,y,z]=texturePoint((solarState.longitude+180)/360,(90-solarState.latitude)/180,1);
    sunDirection.value.set(x,y,z).normalize();
    updateBackground();
  };
  const sphereGeometry=new THREE.SphereGeometry(1,160,96);
  const sphere=new THREE.Mesh(sphereGeometry,new THREE.ShaderMaterial({
    uniforms:{surfaceMap:{value:surfaceTexture},lightsMap:{value:lightsTexture},sunDirection,cloudMap,cloudReady},
    // View-space normal, sun and view direction drive the ocean sun glint.
    vertexShader:`uniform vec3 sunDirection;varying vec2 vUv;varying vec3 vLocalNormal;varying vec3 vNormalView;varying vec3 vSunView;varying vec3 vViewDir;
      void main(){vUv=uv;vLocalNormal=normalize(position);vec4 mv=modelViewMatrix*vec4(position,1.0);vNormalView=normalize(normalMatrix*normal);vSunView=normalize((modelViewMatrix*vec4(sunDirection,0.0)).xyz);vViewDir=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}`,
    fragmentShader:`uniform sampler2D surfaceMap;uniform sampler2D lightsMap;uniform sampler2D cloudMap;uniform float cloudReady;uniform vec3 sunDirection;varying vec2 vUv;varying vec3 vLocalNormal;varying vec3 vNormalView;varying vec3 vSunView;varying vec3 vViewDir;
      ${nightLightGLSL}
      float gridLine(vec2 uv,vec2 cells,float widthScale){vec2 p=abs(fract(uv*cells)-.5);vec2 w=fwidth(uv*cells)*widthScale;vec2 line=smoothstep(vec2(.5)-w,vec2(.5),p);return max(line.x,line.y);}
      void main(){vec3 surface=texture2D(surfaceMap,vUv).rgb;vec3 night=texture2D(lightsMap,vUv).rgb;
        float cloud=cloudReady*texture2D(cloudMap,vUv).r;
        float terrain=dot(surface,vec3(.2126,.7152,.0722));float light=max(night.r,max(night.g,night.b));
        float maxRG=max(surface.r,surface.g);float blue=max(0.0,surface.b-max(surface.r*1.05,surface.g*.96));
        float blueRatio=surface.b/(maxRG+.002);float blueWater=smoothstep(1.05,1.30,blueRatio);
        float darkWater=1.0-smoothstep(.22,.44,terrain);float ocean=max(smoothstep(.003,.055,blue),blueWater*darkWater);
        vec3 landBase=vec3(.003,.007,.011)+terrain*vec3(.11,.12,.13);
        vec3 oceanDetail=pow(surface,vec3(.55))*vec3(.105,.145,.205);
        vec3 oceanBase=vec3(.008,.038,.088)+terrain*vec3(.045,.085,.140)+oceanDetail;
        vec3 darkBase=mix(landBase,oceanBase,ocean);
        float solar=dot(normalize(vLocalNormal),normalize(sunDirection));
        float daylight=smoothstep(-.24,.35,solar);
        float dusk=smoothstep(-.34,.04,solar)*(1.0-smoothstep(.04,.52,solar));
        vec3 dayLand=vec3(.018,.030,.038)+terrain*vec3(.27,.32,.35)+surface*vec3(.045,.055,.060);
        vec3 dayOcean=vec3(.012,.072,.162)+pow(surface,vec3(.58))*vec3(.065,.125,.205);
        vec3 daySurface=mix(dayLand,dayOcean,ocean);
        float city=smoothstep(.10,.68,light);
        vec3 color=mix(darkBase*.72,daySurface,daylight);
        // City lights dim under cloud; cloud tops are bright by day, barely lit at night.
        color+=city*nightLight(solar)*vec3(1.18,.70,.30)*(1.0-.72*cloud);
        // Tint the existing surface across a broad area without adding a luminous band.
        color*=mix(vec3(1.0),mix(vec3(1.12,.95,.91),vec3(1.06,.97,.94),ocean),dusk);
        float minorGrid=gridLine(vUv,vec2(72.0,36.0),1.05);
        float majorGrid=gridLine(vUv,vec2(12.0,6.0),1.35);
        vec3 N=normalize(vNormalView);
        vec3 V=normalize(vViewDir);
        float facing=clamp(dot(N,V),0.0,1.0);
        // Thin lines disappear first as the sphere curves away from the viewer.
        float fine=minorGrid*.52*smoothstep(.19,.73,facing);
        float major=majorGrid*.92*smoothstep(.10,.62,facing);
        float grid=max(fine,major);
        vec3 gridNight=vec3(.035,.18,.31);vec3 gridDay=vec3(.10,.42,.58);
        color=mix(color,mix(gridNight,gridDay,daylight),ocean*grid*.58);
        color=mix(color,mix(vec3(.035,.045,.055),vec3(.17,.19,.21),daylight),cloud*.42);
        // Sun glint on the daylit ocean: a tight highlight with a broad tail, stronger at grazing angles.
        vec3 L=normalize(vSunView);vec3 H=normalize(L+V);
        float ndh=max(dot(N,H),0.0);
        float tight=pow(ndh,220.0);float broad=pow(ndh,12.0);
        float fresnel=pow(1.0-facing,3.0);
        float glint=(tight*1.6+broad*.22)*(.25+.75*fresnel)*ocean*smoothstep(.02,.42,solar);
        color+=glint*vec3(1.0,.90,.74);
        gl_FragColor=vec4(color,1.0);}`
  }));
  earthRoot.add(sphere);
  for(const layer of buildSurfacePoints(surfaceTexture.image,sunDirection))earthRoot.add(layer);
  earthRoot.add(buildLightPoints(lightsTexture.image,sunDirection));
  // The atmosphere lives in earthRoot so its fragments share the sun's local space:
  // the rim is amber toward day/night boundary, blue on the day side and dim at night.
  const atmosphere=new THREE.Mesh(new THREE.SphereGeometry(1.016,128,80),new THREE.ShaderMaterial({
    uniforms:{sunDirection},
    transparent:true,depthWrite:false,side:THREE.BackSide,blending:THREE.AdditiveBlending,
    vertexShader:'varying vec3 n;varying vec3 v;varying vec3 vLocal;void main(){vec4 p=modelViewMatrix*vec4(position,1.0);n=normalize(normalMatrix*normal);v=normalize(-p.xyz);vLocal=normalize(position);gl_Position=projectionMatrix*p;}',
    fragmentShader:`uniform vec3 sunDirection;varying vec3 n;varying vec3 v;varying vec3 vLocal;
      void main(){float r=pow(1.0-abs(dot(normalize(n),normalize(v))),5.6);
        float sunFacing=dot(normalize(vLocal),normalize(sunDirection));
        float daylight=smoothstep(-.32,.40,sunFacing);
        float amber=smoothstep(-.44,.03,sunFacing)*(1.0-smoothstep(.03,.58,sunFacing));
        vec3 tint=mix(vec3(.04,.19,.39),vec3(.08,.43,.86),daylight);
        tint=mix(tint,vec3(.62,.36,.25),amber*.66);
        float strength=r*mix(.24,.60,daylight);
        gl_FragColor=vec4(tint,strength);}`
  }));earthRoot.add(atmosphere);
  // Aurora: one triangle mesh per polar cap, values from NOAA's forecast grid.
  // Additive green-teal curtains that only appear on the night side and drift.
  const auroraValues=new Float32Array(AURORA_LATS*AURORA_LONS*2),auroraPositions=new Float32Array(AURORA_LATS*AURORA_LONS*2*3),auroraIndices=[];
  for(const sign of [1,-1]) {
    const base=(sign===1?0:AURORA_LATS*AURORA_LONS);
    for(let row=0;row<AURORA_LATS;row++)for(let col=0;col<AURORA_LONS;col++) {
      const point=latLonToVector(sign===1?90-row:-90+row,col,1.04),index=(base+row*AURORA_LONS+col)*3;
      auroraPositions[index]=point.x;auroraPositions[index+1]=point.y;auroraPositions[index+2]=point.z;
    }
    for(let row=0;row<AURORA_LATS-1;row++)for(let col=0;col<AURORA_LONS;col++) {
      const a=base+row*AURORA_LONS+col,b=base+row*AURORA_LONS+(col+1)%AURORA_LONS,c=a+AURORA_LONS,d=b+AURORA_LONS;
      auroraIndices.push(a,c,b,b,c,d);
    }
  }
  const auroraGeometry=new THREE.BufferGeometry();
  auroraGeometry.setAttribute('position',new THREE.BufferAttribute(auroraPositions,3));
  auroraGeometry.setAttribute('aAurora',new THREE.BufferAttribute(auroraValues,1));
  auroraGeometry.setIndex(auroraIndices);
  const auroraMaterial=new THREE.ShaderMaterial({
    uniforms:{sunDirection,uTime:liveTime,uIntensity:auroraIntensity},
    transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,
    vertexShader:`attribute float aAurora;varying float vAurora;varying vec3 vLocal;varying float vLon;
      void main(){vAurora=aAurora;vLocal=normalize(position);vLon=atan(position.z,position.x);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader:`uniform vec3 sunDirection;uniform float uTime;uniform float uIntensity;varying float vAurora;varying vec3 vLocal;varying float vLon;
      void main(){float solar=dot(vLocal,normalize(sunDirection));float night=1.0-smoothstep(-.12,.02,solar);
        float curtain=.72+.28*sin(uTime*.9+vLon*7.0+vLocal.y*30.0);
        float a=vAurora*uIntensity*night*curtain;if(a<.004)discard;
        vec3 tint=mix(vec3(.30,.95,.62),vec3(.45,.80,1.0),vAurora*.55);
        gl_FragColor=vec4(tint*a*1.1,a);}`
  });
  const aurora=new THREE.Mesh(auroraGeometry,auroraMaterial);aurora.visible=false;earthRoot.add(aurora);
  // Clouds as a dot matrix: an even Fibonacci sphere whose per-point cloud value
  // comes from the GIBS mask, lit like the surface below it. A little
  // deterministic jitter keeps the lattice from showing its spirals.
  const CLOUD_POINTS=16000,cloudPositions=new Float32Array(CLOUD_POINTS*3),cloudValues=new Float32Array(CLOUD_POINTS),cloudLonLat=new Float32Array(CLOUD_POINTS*2);
  const cloudRandom=(()=>{let seed=0x5ea9c1;return()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};})();
  const golden=Math.PI*(3-Math.sqrt(5)),cloudRadius=1.029;
  for(let i=0;i<CLOUD_POINTS;i++) {
    const y=1-(i/(CLOUD_POINTS-1))*2,ring=Math.sqrt(Math.max(0,1-y*y)),theta=golden*i;
    const x=Math.cos(theta)*ring,z=Math.sin(theta)*ring,lat=Math.asin(y)*180/Math.PI,lon=Math.atan2(-z,x)*180/Math.PI;
    cloudPositions[i*3]=x*cloudRadius;cloudPositions[i*3+1]=y*cloudRadius;cloudPositions[i*3+2]=z*cloudRadius;
    cloudLonLat[i*2]=(lon<0?lon+360:lon)+(cloudRandom()-.5)*1.2;cloudLonLat[i*2+1]=Math.max(-89.5,Math.min(89.5,lat+(cloudRandom()-.5)*1.2));
  }
  const cloudGeometry=new THREE.BufferGeometry();
  cloudGeometry.setAttribute('position',new THREE.BufferAttribute(cloudPositions,3));
  cloudGeometry.setAttribute('aCloud',new THREE.BufferAttribute(cloudValues,1));
  const cloudMaterial=new THREE.ShaderMaterial({
    uniforms:{sunDirection,uSize:{value:10},uFade:cloudReady},
    transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    vertexShader:`attribute float aCloud;uniform vec3 sunDirection;uniform float uSize;uniform float uFade;varying float vAlpha;
      void main(){vec3 n=normalize(position);float solar=dot(n,normalize(sunDirection));float light=mix(.06,.85,smoothstep(-.15,.15,solar));
        vec4 mv=modelViewMatrix*vec4(position,1.0);vec3 nView=normalize(normalMatrix*n);
        // Dots seen edge-on at the limb would crowd into a bright ring, so they fade as they turn away.
        float facing=clamp(dot(nView,normalize(-mv.xyz)),0.0,1.0);float limb=smoothstep(.18,.5,facing);
        vAlpha=aCloud*light*uFade*limb;gl_PointSize=uSize/-mv.z;gl_Position=projectionMatrix*mv;}`,
    fragmentShader:`varying float vAlpha;
      void main(){float d=length(gl_PointCoord-.5);float a=smoothstep(.5,.1,d)*vAlpha;if(a<.012)discard;gl_FragColor=vec4(vec3(.84,.9,.96)*a*.85,a);}`
  });
  const clouds=new THREE.Points(cloudGeometry,cloudMaterial);clouds.visible=false;earthRoot.add(clouds);
  const cloudPointMaterial={setSize:height=>{cloudMaterial.uniforms.uSize.value=.010*height/(2*Math.tan(22.5*Math.PI/180));}};
  updateSun();

  const resize=()=>{
    const w=element.clientWidth,h=element.clientHeight;renderer.setSize(w,h);camera.aspect=w/h;cloudPointMaterial.setSize(h);
    camera.fov=2*Math.atan(Math.tan(45*Math.PI/360)/Math.min(1,camera.aspect))*180/Math.PI;camera.updateProjectionMatrix();
  };
  let selectedCity=null;
  const projected=new THREE.Vector3(),worldPoint=new THREE.Vector3(),worldNormal=new THREE.Vector3(),toCamera=new THREE.Vector3();
  const overlaps=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
  const updateCityLabels=()=>{
    if(cityLayer.hidden){onCityPosition(null);return;}
    const width=element.clientWidth,height=element.clientHeight,placed=[];let selectedPosition=null;
    for(const entry of [...cityEntries].sort((a,b)=>(b.city===selectedCity)-(a.city===selectedCity))) {
      worldPoint.copy(entry.local).applyMatrix4(markerRoot.matrixWorld);
      worldNormal.copy(entry.local).normalize().transformDirection(markerRoot.matrixWorld);
      toCamera.copy(camera.position).sub(worldPoint).normalize();
      const facing=worldNormal.dot(toCamera);
      projected.copy(worldPoint).project(camera);
      if(facing<=.04||projected.z<-1||projected.z>1){entry.label.hidden=true;continue;}
      const x=(projected.x*.5+.5)*width,y=(-projected.y*.5+.5)*height;
      if(entry.city===selectedCity)selectedPosition={x,y,width,height,opacity:Math.min(1,(facing-.04)/.26)};
      const opacity=Math.min(1,(facing-.04)/.26);
      entry.label.hidden=false;entry.label.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translateY(-50%)`;
      entry.label.style.opacity=opacity.toFixed(2);
      entry.label.classList.toggle('selected',entry.city===selectedCity);
      const labelWidth=entry.label.offsetWidth||42,labelHeight=entry.label.offsetHeight||16;
      const rect={left:x+8,right:x+18+labelWidth,top:y-labelHeight/2-3,bottom:y+labelHeight/2+3};
      if(placed.some(other=>overlaps(rect,other))){entry.label.hidden=true;continue;}
      placed.push(rect);
    }
    onCityPosition(selectedPosition);
  };
  new ResizeObserver(resize).observe(element);resize();
  // Travel arc as a meteor: a thin tube along a lifted great circle. The shader
  // reveals a white-hot head with a thinning amber tail that slides from one city
  // to the other in step with the fly-in, then slips off the far end and fades.
  let arc=null;
  const ARC_FLIGHT=900,ARC_TAIL=.55,ARC_SLIDE=450,ARC_LIFT_MIN=.16,ARC_LIFT_SPAN=.24;
  function clearArc(){if(arc){markerRoot.remove(arc.mesh);markerRoot.remove(arc.head);arc.mesh.geometry.dispose();arc.mesh.material.dispose();arc.head.material.map?.dispose();arc.head.material.dispose();arc=null;}}
  function flyArc(from,to) {
    clearArc();if(!from||!to||from===to)return;
    const a=latLonToVector(from.latitude,from.longitude,1.045),b=latLonToVector(to.latitude,to.longitude,1.045);
    const lift=ARC_LIFT_MIN+ARC_LIFT_SPAN*(a.angleTo(b)/Math.PI),point=new THREE.Vector3(),points=[];
    for(let i=0;i<=32;i++) {
      const t=i/32;point.copy(a).lerp(b,t);
      if(point.lengthSq()<1e-6)point.set(0,1,0);
      point.normalize().multiplyScalar(1.045+Math.sin(t*Math.PI)*lift);points.push(point.clone());
    }
    const curve=new THREE.CatmullRomCurve3(points),tubular=64,radial=6,geometry=new THREE.TubeGeometry(curve,tubular,.0028,radial,false);
    // Per-vertex tube centre, so the shader can thin the tail towards its end.
    const centers=new Float32Array(geometry.attributes.position.count*3),center=new THREE.Vector3();
    for(let i=0;i<=tubular;i++){curve.getPointAt(i/tubular,center);for(let j=0;j<=radial;j++){const k=(i*(radial+1)+j)*3;centers[k]=center.x;centers[k+1]=center.y;centers[k+2]=center.z;}}
    geometry.setAttribute('aCenter',new THREE.BufferAttribute(centers,3));
    const material=new THREE.ShaderMaterial({
      uniforms:{uHead:{value:0},uTail:{value:ARC_TAIL},uFade:{value:1}},
      transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,
      vertexShader:`attribute vec3 aCenter;uniform float uHead;uniform float uTail;varying float vD;
        void main(){float d=uHead-uv.x;vD=d;float thin=mix(1.0,.3,clamp(d/uTail,0.0,1.0));vec3 p=aCenter+(position-aCenter)*thin;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0);}`,
      fragmentShader:`uniform float uFade;varying float vD;
        void main(){if(vD<0.0)discard;float along=1.0-smoothstep(0.0,.55,vD);float a=along*along*uFade;if(a<.01)discard;
          vec3 color=mix(vec3(1.0,.96,.86),vec3(1.0,.70,.34),smoothstep(0.0,.14,vD));gl_FragColor=vec4(color*a*1.5,a);}`
    });
    const mesh=new THREE.Mesh(geometry,material);markerRoot.add(mesh);
    const head=new THREE.Sprite(new THREE.SpriteMaterial({map:getMeteorSprite(),transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false}));
    head.scale.setScalar(.055);head.position.copy(curve.getPointAt(0));markerRoot.add(head);
    arc={mesh,head,curve,start:null};
  }
  function updateArc(time) {
    if(!arc)return;
    if(arc.start===null)arc.start=time;
    const elapsed=time-arc.start,flight=Math.min(1,elapsed/ARC_FLIGHT),head=1-Math.pow(1-flight,2.2),slide=Math.max(0,(elapsed-ARC_FLIGHT)/ARC_SLIDE);
    arc.mesh.material.uniforms.uHead.value=head+slide*(ARC_TAIL+.05);
    arc.mesh.material.uniforms.uFade.value=1-Math.min(1,slide);
    arc.head.visible=head<1;
    if(arc.head.visible){arc.head.position.copy(arc.curve.getPointAt(head));arc.head.material.opacity=1-Math.min(1,slide*1.5);}
    if(elapsed>ARC_FLIGHT+ARC_SLIDE)clearArc();
  }
  let running=true,nextSunUpdate=0,liveVisible=true;
  renderer.domElement.addEventListener('webglcontextlost',event=>{event.preventDefault();running=false;onMessage('图形上下文已丢失，请刷新页面恢复地球。');});
  renderer.setAnimationLoop(time=>{if(!running)return;if(time>=nextSunUpdate){updateSun();nextSunUpdate=time+60000;}liveTime.value=time*.001;auroraIntensity.value+=(auroraTarget-auroraIntensity.value)*.04;cloudReady.value+=(cloudTarget-cloudReady.value)*.04;updateArc(time);renderer.render(scene,camera);updateCityLabels();});onMessage('');
  // Live layers. Both accept whatever a fetch or the cache produced and are a
  // no-op without data, so callers never need to know whether the network worked.
  function setAurora(parsed) {
    if(!parsed||!parsed.north||!parsed.south){auroraTarget=0;aurora.visible=false;return;}
    for(let row=0;row<AURORA_LATS;row++)for(let col=0;col<AURORA_LONS;col++) {
      auroraValues[row*AURORA_LONS+col]=parsed.north[row*AURORA_LONS+col]??0;
      auroraValues[(AURORA_LATS+row)*AURORA_LONS+col]=parsed.south[row*AURORA_LONS+col]??0;
    }
    auroraGeometry.attributes.aAurora.needsUpdate=true;
    // Normalise to the forecast's own peak so a quiet oval is still legible.
    auroraTarget=Math.min(4,Math.max(.9,.9/Math.max(parsed.max||0,.28)));
    aurora.visible=liveVisible;
  }
  function setClouds(mask) {
    if(!mask?.data?.length){cloudTarget=0;clouds.visible=false;return;}
    for(let i=0;i<CLOUD_POINTS;i++) {
      const lon=cloudLonLat[i*2],lat=cloudLonLat[i*2+1];
      const x=Math.min(mask.width-1,Math.floor(lon/360*mask.width)),y=Math.min(mask.height-1,Math.floor((90-lat)/180*mask.height));
      cloudValues[i]=Math.pow(Math.min(1,Math.max(0,(mask.data[y*mask.width+x]/255-.3)/.55)),1.4);
    }
    cloudGeometry.attributes.aCloud.needsUpdate=true;
    const texture=new THREE.DataTexture(mask.data,mask.width,mask.height,THREE.RedFormat);
    texture.magFilter=THREE.LinearFilter;texture.minFilter=THREE.LinearFilter;texture.wrapS=THREE.RepeatWrapping;texture.needsUpdate=true;
    if(cloudMap.value.userData?.disposable)cloudMap.value.dispose();
    cloudMap.value=texture;cloudMap.value.userData={disposable:true};cloudTarget=1;clouds.visible=liveVisible;
  }
  return {markerRoot,camera,sunDirection,
      flyArc,clearArc,
      get liveVisible(){return liveVisible;},
      setLiveVisible(visible){liveVisible=Boolean(visible);aurora.visible=liveVisible&&auroraTarget>0;clouds.visible=liveVisible&&cloudTarget>0;},
      setAurora,setClouds,
     setCityLabelsVisible(visible){cityLayer.hidden=!visible;cityPoints.visible=visible;selectedPoint.visible=visible&&Boolean(selectedCity);if(visible)updateCityLabels();else onCityPosition(null);},
    selectCity(city){selectedCity=city;selectedPoint.visible=!cityLayer.hidden&&Boolean(city);if(city)selectedGeometry.attributes.position.setXYZ(0,...latLonToVector(city.latitude,city.longitude,1.044).toArray());selectedGeometry.attributes.position.needsUpdate=true;selectedGeometry.computeBoundingSphere();if(city)updateCityLabels();else onCityPosition(null);},
    isCityDay(city){return latLonToVector(city.latitude,city.longitude,1).normalize().dot(sunDirection.value)>=0;},
    apply(state){earthRoot.rotation.y=state.yaw;pitchRoot.rotation.x=state.pitch;camera.position.z=state.distance;updateBackground();}
  };
}
