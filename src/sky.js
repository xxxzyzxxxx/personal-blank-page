const clamp=value=>Math.max(0,Math.min(1,value));
const smoothstep=(from,to,value)=>{const t=clamp((value-from)/(to-from));return t*t*(3-2*t);};
const palettes={
  night:{top:'#01030b',mid:'#061022',bottom:'#000205',glow:'#0a2b50'},
  day:{top:'#311206',mid:'#853713',bottom:'#190a04',glow:'#ff9845'},
};
const rgb=hex=>[1,3,5].map(index=>parseInt(hex.slice(index,index+2),16));
const hex=channels=>'#'+channels.map(value=>Math.round(value).toString(16).padStart(2,'0')).join('');
const mixColor=(a,b,t)=>hex(rgb(a).map((value,index)=>value+(rgb(b)[index]-value)*t));
const mixPalette=(a,b,t)=>Object.fromEntries(['top','mid','bottom','glow'].map(key=>[key,mixColor(a[key],b[key],t)]));

export function backgroundPalette(solarAltitudeSine,hourAngleDegrees) {
  const t=smoothstep(-.20,.34,solarAltitudeSine);
  const phase=t<.16?'night':t>.84?'day':'transition';
  return {...mixPalette(palettes.night,palettes.day,t),phase};
}
