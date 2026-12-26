// Optional live layers, chosen for how they look rather than what they tell:
// NOAA SWPC's aurora forecast crowns the night side, and NASA GIBS MODIS true
// colour imagery becomes a dot-matrix cloud layer. Everything here is additive
// and cached: a failed fetch hides the layer, an older cached copy is reused,
// and the globe works exactly as before with no network at all.
//
// Pure helpers (no DOM) are exported for Node tests; the builders at the bottom
// need a browser for image decoding.

const AURORA_URL='https://services.swpc.noaa.gov/json/ovation_aurora_latest.json';
const GIBS='https://gibs.earthdata.nasa.gov/wmts/epsg4326/best/';
export const CLOUD_LAYER='MODIS_Aqua_CorrectedReflectance_TrueColor';
export const AURORA_REFRESH_MS=10*60*1000,CLOUD_REFRESH_MS=6*60*60*1000,AURORA_TTL_MS=8*60*60*1000,CLOUD_TTL_MS=3*24*60*60*1000;
export const AURORA_LATS=41,AURORA_LONS=360;

const smooth=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);};

// OVATION hands out [longitude, latitude, probability] rows for both polar caps.
// Rows are packed per hemisphere from the pole (row 0) towards 50°.
export function parseAurora(json) {
  const north=new Float32Array(AURORA_LATS*AURORA_LONS),south=new Float32Array(AURORA_LATS*AURORA_LONS);
  let max=0,count=0;
  for(const entry of json?.coordinates??[]) {
    const lon=Number(entry[0]),lat=Number(entry[1]),value=Math.max(0,Math.min(100,Number(entry[2])||0))/100;
    const row=lat>=50?Math.round(90-lat):lat<=-50?Math.round(lat+90):-1;
    if(row<0||row>=AURORA_LATS||!Number.isFinite(lon))continue;
    const col=((Math.round(lon)%AURORA_LONS)+AURORA_LONS)%AURORA_LONS;
    (lat>=0?north:south)[row*AURORA_LONS+col]=value;max=Math.max(max,value);count++;
  }
  return {time:json?.['Observation Time']??null,lats:AURORA_LATS,lons:AURORA_LONS,north,south,max,count};
}
export function packAurora(parsed) {
  const pack=grid=>{const bytes=new Uint8Array(grid.length);for(let i=0;i<grid.length;i++)bytes[i]=Math.round(grid[i]*255);return btoa(String.fromCharCode(...bytes));};
  return {time:parsed.time,max:parsed.max,north:pack(parsed.north),south:pack(parsed.south)};
}
export function unpackAurora(packed) {
  if(!packed?.north||!packed?.south)return null;
  const unpack=text=>{const raw=atob(text),grid=new Float32Array(raw.length);for(let i=0;i<raw.length;i++)grid[i]=raw.charCodeAt(i)/255;return grid;};
  return {time:packed.time??null,lats:AURORA_LATS,lons:AURORA_LONS,north:unpack(packed.north),south:unpack(packed.south),max:Number(packed.max)||0,count:AURORA_LATS*AURORA_LONS*2};
}

// Clouds from true colour: clouds are bright and neutral; desert sand is bright
// but warm (R − B ≈ 30), and opaque black marks pixels the satellite did not see.
export function cloudiness(r,g,b) {
  if(r<8&&g<8&&b<8)return null;
  const min=Math.min(r,g,b),warm=r-b;
  return smooth(95,160,min)*(1-smooth(12,30,warm));
}
export function iceSheet(lon,lat) {return lat<-62||(lat>60&&lon>-75&&lon<-10);}
// The latest GIBS day is only half processed; two older days are complete and
// together cover the gaps between satellite swaths.
export function cloudDates(now=new Date()) {
  const day=offset=>new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate()-offset)).toISOString().slice(0,10);
  return [day(2),day(3)];
}
// Merge two single-day samples: prefer the newer day, fall back to the older one
// (dimmed slightly), and return 0 where neither saw the pixel.
export function mergeCloudDays(newer,older) {
  if(newer===null)return older===null?0:older*.85;
  return older===null?newer:Math.max(newer,older*.85);
}

export async function fetchJson(url,timeout=15000) {
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeout);
  try {const response=await fetch(url,{signal:controller.signal,cache:'no-cache'});if(!response.ok)throw new Error(String(response.status));return await response.json();}
  finally {clearTimeout(timer);}
}

// localStorage may be unavailable (private mode, quota); every access is optional.
export function readCache(key,ttl,now=Date.now()) {
  try {const raw=localStorage.getItem(key);if(!raw)return null;const entry=JSON.parse(raw);if(!entry||now-entry.time>ttl)return null;return entry.value;}catch{return null;}
}
export function writeCache(key,value,time=Date.now()) {
  try {localStorage.setItem(key,JSON.stringify({time,value}));}catch{/* quota or private mode: the layer simply stays uncached */}
}

// Aurora: cached copy first, then a fresh forecast.
export async function loadAurora({now=Date.now()}={}) {
  const cached=readCache('orbit.aurora',AURORA_TTL_MS,now);
  try {const parsed=parseAurora(await fetchJson(AURORA_URL));if(parsed.count)return {fresh:parsed,cached:cached?unpackAurora(cached):null};}
  catch{/* fall through to the cache */}
  return {fresh:null,cached:cached?unpackAurora(cached):null};
}

// Browser-only: fetch GIBS tiles for two days, classify clouds, merge and blur
// into a 1024 × 512 equirectangular mask (0–255). Level 1 is 3 × 2 tiles of 512.
export async function buildCloudMask(dates,{width=1024,height=512,cols=3,rows=2,tileSize=512}={}) {
  const mosaicW=cols*tileSize,valid=Math.round(mosaicW/2);
  const loadImage=async url=>{
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),40000);
    try {const response=await fetch(url,{signal:controller.signal});if(!response.ok)throw null;const bitmap=await createImageBitmap(await response.blob());const canvas=document.createElement('canvas');canvas.width=tileSize;canvas.height=tileSize;const context=canvas.getContext('2d',{willReadFrequently:true});context.drawImage(bitmap,0,0);bitmap.close();return context.getImageData(0,0,tileSize,tileSize).data;}
    catch{return null;}finally{clearTimeout(timer);}
  };
  const layers=await Promise.all(dates.map(async date=>{
    const tiles=await Promise.all(Array.from({length:rows*cols},(_,index)=>loadImage(`${GIBS}${CLOUD_LAYER}/default/${date}/250m/1/${Math.floor(index/cols)}/${index%cols}.jpg`)));
    return tiles.some(tile=>tile)?tiles:null;
  }));
  if(!layers.some(Boolean))return null;
  const sample=(tiles,lon,lat)=>{
    const sx=Math.min(mosaicW-1,Math.floor((lon+180)/360*mosaicW)),sy=Math.min(valid-1,Math.floor((90-lat)/180*valid));
    const tile=tiles[Math.floor(sy/tileSize)*cols+Math.floor(sx/tileSize)];if(!tile)return null;
    const i=((sy%tileSize)*tileSize+sx%tileSize)*4;
    return cloudiness(tile[i],tile[i+1],tile[i+2]);
  };
  const raw=new Float32Array(width*height);let covered=0;
  for(let y=0;y<height;y++)for(let x=0;x<width;x++) {
    const lon=x/width*360-180,lat=90-y/height*180;
    const newer=layers[0]?sample(layers[0],lon,lat):null,older=layers[1]?sample(layers[1],lon,lat):null;
    let value=mergeCloudDays(newer,older);if(newer!==null||older!==null)covered++;
    if(iceSheet(lon,lat))value=0;
    raw[y*width+x]=value;
  }
  // One softening pass so JPEG blocks do not read as a grid of dots.
  const data=new Uint8Array(width*height),tmp=new Float32Array(width*height);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){let sum=0,n=0;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const xx=(x+dx+width)%width,yy=y+dy;if(yy<0||yy>=height)continue;sum+=raw[yy*width+xx];n++;}tmp[y*width+x]=sum/n;}
  for(let i=0;i<data.length;i++)data[i]=Math.round(tmp[i]*255);
  return {width,height,data,dates,coverage:covered/(width*height)};
}

// The mask is cached as a small grayscale PNG drawn through a canvas.
export function maskToPng(mask) {
  const canvas=document.createElement('canvas');canvas.width=mask.width;canvas.height=mask.height;
  const context=canvas.getContext('2d'),image=context.createImageData(mask.width,mask.height);
  for(let i=0;i<mask.data.length;i++){const v=mask.data[i];image.data[i*4]=v;image.data[i*4+1]=v;image.data[i*4+2]=v;image.data[i*4+3]=255;}
  context.putImageData(image,0,0);return canvas.toDataURL('image/png');
}
export function pngToMask(dataUrl,dates=[]) {
  return new Promise((resolve,reject)=>{
    const image=new Image();image.onload=()=>{const canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;const context=canvas.getContext('2d',{willReadFrequently:true});context.drawImage(image,0,0);const pixels=context.getImageData(0,0,image.width,image.height).data,data=new Uint8Array(image.width*image.height);for(let i=0;i<data.length;i++)data[i]=pixels[i*4];resolve({width:image.width,height:image.height,data,dates,coverage:0});};
    image.onerror=reject;image.src=dataUrl;
  });
}
export async function loadClouds(dates=cloudDates(),{now=Date.now()}={}) {
  const cached=readCache('orbit.clouds',CLOUD_TTL_MS,now);
  let fresh=null;try {fresh=await buildCloudMask(dates);}catch{/* ignore */}
  return {fresh,cached:cached?.png?await pngToMask(cached.png,cached.dates).catch(()=>null):null};
}
export function cacheClouds(mask) {writeCache('orbit.clouds',{dates:mask.dates,png:maskToPng(mask)});}
