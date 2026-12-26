import {EarthController,attachMouse} from './controller.js';
import {attachKeyboard} from './keyboard.js';
import {PinchGesture} from './gesture.js';
import {HandTracker} from './hand-tracker.js';
import {searchCities,cityLocalTime,cityViewAngles,neighbourCity} from './cities.js';
import {landmarkImage,galleryListingUrl,galleryImages,galleryCaption} from './landmarks.js';
import {loadAurora,loadClouds,cacheClouds,writeCache,packAurora,AURORA_REFRESH_MS,CLOUD_REFRESH_MS} from './live.js';
const $=id=>document.getElementById(id);
// Live layers (aurora, clouds) are optional: cached copies apply at once, fresh
// data follows when the network allows, and the toggle turns the whole thing off.
let liveEnabled=true,liveTimers=[];
try{liveEnabled=localStorage.getItem('orbit.live')!=='off';}catch{}
function refreshAurora() {
  return loadAurora().then(({fresh,cached})=>{
    if(fresh){writeCache('orbit.aurora',packAurora(fresh));earth?.setAurora(fresh);}
    else if(cached)earth?.setAurora(cached);
  }).catch(()=>{});
}
function refreshClouds() {
  return loadClouds().then(({fresh,cached})=>{
    if(fresh){cacheClouds(fresh);earth?.setClouds(fresh);}
    else if(cached)earth?.setClouds(cached);
  }).catch(()=>{});
}
function scheduleLive() {
  liveTimers.forEach(clearInterval);liveTimers=[];
  if(!liveEnabled)return;
  refreshAurora();refreshClouds();
  liveTimers=[setInterval(refreshAurora,AURORA_REFRESH_MS),setInterval(refreshClouds,CLOUD_REFRESH_MS)];
}
function setLiveEnabled(enabled) {
  liveEnabled=Boolean(enabled);try{localStorage.setItem('orbit.live',liveEnabled?'on':'off');}catch{}
  earth?.setLiveVisible(liveEnabled);scheduleLive();
}
$('live-layers').checked=liveEnabled;
$('live-layers').addEventListener('change',event=>setLiveEnabled(event.target.checked));
const states={off:['未启用摄像头','可以先用鼠标探索地球。'],loading:['正在加载','正在准备本地手部识别…'],nohand:['未检测到手','将一只手放入画面，拇指与食指捏合。'],hand:['已检测到手','捏合抓取，保持捏合并移动即可旋转。'],dragging:['正在拖动','快速移动后松开，地球会逐渐减速。'],error:['发生错误','鼠标操作仍然可用。']};
let earth,uiState='off',selectedCity=null;
// Paintings for the selected city, listed by the server from its landmark folder.
const paintings={art:null,images:[],index:0,listings:new Map()};
function setState(state,detail) {
  uiState=state;$('status').textContent=states[state][0];$('status').parentElement.dataset.state=state;
  $('status-detail').textContent=detail??states[state][1];
  $('status-detail').hidden=state!=='error';
  $('camera').disabled=state==='loading';
  const cameraLabel=tracker?.active?'关闭摄像头':'启用摄像头';
  $('camera').title=cameraLabel;$('camera').setAttribute('aria-label',cameraLabel);
  $('camera').setAttribute('aria-pressed',String(Boolean(tracker?.active)));
  $('preview').hidden=!tracker?.stream || (state!=='hand'&&state!=='dragging');
}
const controller=new EarthController(state=>{earth?.apply(state);});
function updateCityCard() {
  if(!selectedCity||!earth)return;
  $('city-card-name').textContent=selectedCity.english;
  $('city-card-time').textContent=cityLocalTime(selectedCity);
  $('city-card-landmark').textContent=selectedCity.landmarkEnglish;
  if(paintings.art!==selectedCity.art&&$('city-landmark-art').dataset.art!==selectedCity.art) {
    // The cover shows at once; the folder listing replaces it when it arrives.
    const artwork=$('city-landmark-art');artwork.src=landmarkImage(selectedCity.art);artwork.dataset.art=selectedCity.art;
  }
  const day=earth.isCityDay(selectedCity);
  $('city-card').dataset.phase=day?'day':'night';
  $('city-card-phase').textContent=day?'Daylight':'Night';
}
function positionCityCard(position) {
  const card=$('city-card');
  if(!selectedCity||!position){card.classList.add('off-globe');return;}
  card.classList.remove('off-globe','place-left','place-below');
  if(position.width<620) {
    card.classList.add('place-below');
    const x=Math.max(142,Math.min(position.width-142,position.x));
    const y=Math.max(26,Math.min(position.height-card.offsetHeight-90,position.y+38));
    card.style.left=`${x}px`;card.style.top=`${y}px`;
  } else {
    const placeLeft=position.x>position.width*.62;
    card.classList.toggle('place-left',placeLeft);
    card.style.left=`${position.x+(placeLeft?-24:24)}px`;
    const half=card.offsetHeight/2;
    card.style.top=`${Math.max(half+16,Math.min(position.height-half-16,position.y))}px`;
  }
  card.style.setProperty('--anchor-opacity',position.opacity.toFixed(2));
}

// ---- city card paintings ----------------------------------------------------
async function loadPaintings(city) {
  if(!paintings.listings.has(city.art)) {
    paintings.listings.set(city.art,fetch(galleryListingUrl(city.art)).then(r=>r.ok?r.json():null).catch(()=>null));
  }
  return galleryImages(city.art,await paintings.listings.get(city.art));
}
function renderArtwork() {
  const artwork=$('city-landmark-art'),{images,index,art}=paintings;
  if(!art||!images.length)return;
  const file=images[index],title=galleryCaption(file).replace(/^\d+\s*/,'');
  const swap=()=>{artwork.src=file;artwork.alt=`${selectedCity?.landmarkEnglish??''} painting ${index+1}`;artwork.title=title;artwork.dataset.art=art;artwork.classList.remove('swapping');};
  if(artwork.getAttribute('src')===file)swap();
  else {artwork.classList.add('swapping');artwork.onload=swap;artwork.onerror=swap;artwork.src=file;}
  $('city-card').classList.toggle('multi',images.length>1);
  $('art-count').textContent=images.length>1?`${index+1} / ${images.length}`:'';
}
async function showPaintings(city) {
  const images=await loadPaintings(city);
  if(selectedCity!==city)return;
  Object.assign(paintings,{art:city.art,images,index:0});
  renderArtwork();
}
function stepPainting(delta) {
  const {images}=paintings;
  if(selectedCity&&images.length>1){paintings.index=(paintings.index+delta+images.length)%images.length;renderArtwork();}
}
$('art-prev').addEventListener('click',()=>stepPainting(-1));
$('art-next').addEventListener('click',()=>stepPainting(1));
// Swipe on the artwork cycles paintings; a drag on it must not turn the globe.
{
  const artwork=$('city-landmark-art');let start=null;
  artwork.addEventListener('pointerdown',event=>{start={x:event.clientX};});
  artwork.addEventListener('pointerup',event=>{if(start===null)return;const dx=event.clientX-start.x;start=null;if(Math.abs(dx)>30)stepPainting(dx<0?1:-1);});
  artwork.addEventListener('pointercancel',()=>{start=null;});
}

function selectCity(city,focus=false) {
  // Moving from one city to another draws a travel arc between them first.
  if(focus&&selectedCity&&selectedCity!==city)earth?.flyArc(selectedCity,city);
  if(!focus){controller.stopInertia();controller.focusMotion=null;}
  selectedCity=city;
  $('city-card').hidden=false;
  $('city-card').classList.remove('multi');$('art-count').textContent='';
  $('city-labels').checked=true;
  earth?.setCityLabelsVisible(true);
  earth?.selectCity(city);
  updateCityCard();
  showPaintings(city);
  if(focus) {
    releaseMouse();gesture.reset(true);
    const {yaw,pitch}=cityViewAngles(city);
    controller.focus(yaw,pitch);
  }
}
// Step through cities west → east; the globe flies to each one.
function switchCity(step) {
  if(!selectedCity)return;
  const next=neighbourCity(selectedCity,step);
  if(next!==selectedCity)selectCity(next,true);
}
function closeCard() {
  if(!selectedCity)return;
  selectedCity=null;Object.assign(paintings,{art:null,images:[],index:0});
  earth?.selectCity(null);
  $('city-card').hidden=true;$('city-card').classList.remove('multi');
}
$('city-prev').addEventListener('click',()=>switchCity(-1));
$('city-next').addEventListener('click',()=>switchCity(1));
document.addEventListener('keydown',event=>{
  if(!selectedCity)return;
  if(event.key==='PageUp'){event.preventDefault();switchCity(-1);}
  if(event.key==='PageDown'){event.preventDefault();switchCity(1);}
  if(event.key==='Escape')closeCard();
});

function closeSearch() {$('city-search-panel').hidden=true;$('city-search-button').setAttribute('aria-expanded','false');}
function renderSearchResults() {
  const results=$('city-search-results');results.replaceChildren();
  const matches=searchCities($('city-search-input').value);
  if(!matches.length){const empty=document.createElement('p');empty.textContent='暂无匹配城市';results.append(empty);return;}
  for(const city of matches) {
    const button=document.createElement('button');button.type='button';
    const name=document.createElement('span');name.textContent=city.name;
    const english=document.createElement('small');english.textContent=city.english;
    button.append(name,english);
    button.addEventListener('click',()=>{selectCity(city,true);closeSearch();$('settings').open=false;});
    results.append(button);
  }
}
// After a quiet spell the globe drifts slowly; selecting a city holds it still.
requestAnimationFrame(function updateMomentum(time){keyboard.update(time);controller.tick(time);controller.drift(time,!selectedCity);requestAnimationFrame(updateMomentum);});
const gesture=new PinchGesture(controller);
// Hand preview: five fingertip lights, each trailing a smooth fading curve of
// its own recent path, and a ring at the thumb-index pinch point. Landmarks are
// smoothed over time so the points glide instead of jittering.
const canvas=$('landmarks'),ctx=canvas.getContext('2d');canvas.width=640;canvas.height=480;
const W=640,H=480,TAU=Math.PI*2,TIPS=[4,8,12,16,20];
const COLORS={idle:{tip:'rgba(176,255,240,.9)',pinch:'rgba(255,233,177,.95)'},dragging:{tip:'rgba(214,255,236,.95)',pinch:'rgba(255,233,177,.95)'}};
const withAlpha=(color,alpha)=>color.replace(/[\d.]+\)$/,`${alpha})`);
let smoothed=null;const history=[];let fadeFrame=false;
function draw(points) {
  const now=performance.now(),palette=gesture.dragging?COLORS.dragging:COLORS.idle;
  // Exponential smoothing with an adaptive rate: large moves follow quickly,
  // small jitters are damped, so the lights glide instead of shimmering.
  if(points) {
    if(smoothed)for(let i=0;i<points.length;i++){const s=smoothed[i],p=points[i],distance=Math.hypot(p.x-s.x,p.y-s.y),alpha=Math.min(.75,Math.max(.3,distance/.06));s.x+=(p.x-s.x)*alpha;s.y+=(p.y-s.y)*alpha;}
    else smoothed=points.map(p=>({x:p.x,y:p.y}));
  }
  if(smoothed) {
    const tips=TIPS.map(i=>({x:smoothed[i].x*W,y:smoothed[i].y*H})),last=history.at(-1);
    if(!last||tips.some((p,i)=>Math.hypot(p.x-last.tips[i].x,p.y-last.tips[i].y)>1.5))history.push({t:now,tips});
  }
  for(let i=history.length-1;i>=0;i--)if(now-history[i].t>700)history.splice(i,1);
  fadeFrame=false;
  ctx.clearRect(0,0,W,H);
  // Motion curves: a quadratic curve through the midpoints of each fingertip's
  // path, drawn as short pieces that widen and brighten towards the fingertip.
  if(history.length>2) {
    ctx.globalCompositeOperation='lighter';ctx.lineCap='round';ctx.lineJoin='round';
    for(let f=0;f<TIPS.length;f++) {
      const pts=history.map(h=>h.tips[f]),path=[];
      for(let i=1;i<pts.length-1;i++) {
        const p0=i===1?pts[0]:{x:(pts[i-1].x+pts[i].x)/2,y:(pts[i-1].y+pts[i].y)/2},p1=pts[i],p2={x:(pts[i].x+pts[i+1].x)/2,y:(pts[i].y+pts[i+1].y)/2};
        for(let k=0;k<6;k++){const t=k/6,u=1-t;path.push({x:u*u*p0.x+2*u*t*p1.x+t*t*p2.x,y:u*u*p0.y+2*u*t*p1.y+t*t*p2.y});}
      }
      path.push(pts.at(-1));
      const color=f<2?palette.pinch:palette.tip;
      for(let i=1;i<path.length;i++) {
        const t=i/path.length;
        ctx.strokeStyle=withAlpha(color,.8*t*t);ctx.lineWidth=1.2+4*t;
        ctx.beginPath();ctx.moveTo(path[i-1].x,path[i-1].y);ctx.lineTo(path[i].x,path[i].y);ctx.stroke();
      }
    }
    ctx.globalCompositeOperation='source-over';
  }
  if(!smoothed)return;
  if(!points&&history.length>2&&!fadeFrame){fadeFrame=true;requestAnimationFrame(()=>draw(null));}
  if(!points)return;
  // Five fingertip lights: thumb and index warm, the other three cyan.
  for(const [index,tip] of TIPS.entries()) {
    const p={x:smoothed[tip].x*W,y:smoothed[tip].y*H},pair=index<2,radius=pair?11:8.5,color=pair?palette.pinch:palette.tip;
    const glow=ctx.createRadialGradient(p.x,p.y,0,p.x,p.y,radius*2.4);glow.addColorStop(0,color);glow.addColorStop(.4,withAlpha(color,.4));glow.addColorStop(1,withAlpha(color,0));
    ctx.fillStyle=glow;ctx.beginPath();ctx.arc(p.x,p.y,radius*2.4,0,TAU);ctx.fill();
    ctx.fillStyle='rgba(255,255,255,.95)';ctx.beginPath();ctx.arc(p.x,p.y,3.2,0,TAU);ctx.fill();
  }
  // Pinch: a ring on the thumb-index midpoint, firm while dragging.
  const a={x:smoothed[4].x*W,y:smoothed[4].y*H},b={x:smoothed[8].x*W,y:smoothed[8].y*H},mid={x:(a.x+b.x)/2,y:(a.y+b.y)/2},distance=Math.hypot(a.x-b.x,a.y-b.y);
  if(gesture.dragging||distance<34) {
    const radius=gesture.dragging?17:14,strength=gesture.dragging?1:.5;
    ctx.shadowColor=palette.pinch;ctx.shadowBlur=14;ctx.strokeStyle=withAlpha(palette.pinch,.9*strength);ctx.lineWidth=2.2;
    ctx.beginPath();ctx.arc(mid.x,mid.y,radius,0,TAU);ctx.stroke();ctx.shadowBlur=0;
    ctx.fillStyle=withAlpha(palette.pinch,.8*strength);ctx.beginPath();ctx.arc(mid.x,mid.y,2.8,0,TAU);ctx.fill();
  }
}
const tracker=new HandTracker($('video'),(points,time,aspect)=>{
  const state=gesture.update(points,time,aspect);draw(points);
  if(tracker.active && uiState!=='loading')setState(state);
},setState);
const releaseMouse=attachMouse($('viewport'),controller,()=>{gesture.reset(true);if(tracker.active && uiState!=='loading')setState('hand','鼠标正在控制；松开手指后可重新捏合。');});
function resetView() {
  releaseMouse();gesture.reset(true);controller.reset();earth?.clearArc();
  if(tracker.active && uiState!=='loading')setState('hand','视角已重置。请松开手指后重新捏合。');
}
// Arrows rotate, +/- zoom, Home resets. Keyboard input interrupts focus motion
// and the gesture the same way a mouse drag does, and yields to an active drag.
const keyboard=attachKeyboard(document,{
  controller,onZoom:delta=>controller.zoom(delta),onReset:resetView,
  interrupt(){gesture.reset(true);controller.stopInertia();if(tracker.active && uiState!=='loading')setState('hand','键盘正在控制；松开手指后可重新捏合。');}
});
$('camera').addEventListener('click',()=>{if(tracker.active){tracker.stop();setState('off');}else tracker.start();});
$('reset').addEventListener('click',resetView);
$('sensitivity').addEventListener('input',e=>{controller.sensitivity=Number(e.target.value);$('sensitivity-value').textContent=controller.sensitivity.toFixed(1)+'×';});
$('city-labels').addEventListener('change',e=>{earth?.setCityLabelsVisible(e.target.checked);if(!e.target.checked)closeCard();});
$('city-card-close').addEventListener('click',closeCard);
$('city-search-button').addEventListener('click',()=>{
  const opening=$('city-search-panel').hidden;
  $('city-search-panel').hidden=!opening;$('city-search-button').setAttribute('aria-expanded',String(opening));
  $('settings').open=false;
  if(opening){renderSearchResults();$('city-search-input').focus();}
});
$('city-search-input').addEventListener('input',renderSearchResults);
$('city-search-input').addEventListener('keydown',event=>{
  if(event.key==='Escape'){closeSearch();$('city-search-button').focus();}
  if(event.key==='Enter'){const match=searchCities($('city-search-input').value)[0];if(match){selectCity(match,true);closeSearch();}}
});
document.addEventListener('pointerdown',event=>{if(!$('city-search-panel').hidden&&!$('city-search-panel').contains(event.target)&&!$('city-search-button').contains(event.target))closeSearch();});
setInterval(updateCityCard,30000);
document.addEventListener('visibilitychange',()=>{if(document.hidden){gesture.reset();releaseMouse();draw(null);}});
window.addEventListener('blur',()=>gesture.reset(true));
window.addEventListener('resize',()=>{if(selectedCity)positionCityCard(null);});
window.addEventListener('pagehide',()=>tracker.stop());
setState('off');
try {
  const {createEarth}=await import('./earth.js');
  earth=await createEarth($('viewport'),message=>{$('scene-message').textContent=message;},city=>selectCity(city,true),positionCityCard);earth.apply(controller);earth.setCityLabelsVisible($('city-labels').checked);if(selectedCity){earth.selectCity(selectedCity);updateCityCard();}
  // Small surface for the headless verification scripts (no effect on the UI).
  window.__orbit={controller,earth,setLiveEnabled,drawHand:draw,gesture};earth.setLiveVisible(liveEnabled);scheduleLive();
} catch(error) {$('scene-message').textContent='地球无法启动：请确认资源下载完整，并使用支持 WebGL 2 的 Chrome / Edge（开启硬件加速）。';console.error(error);}
