// Keyboard navigation for the globe: held arrows rotate smoothly through the
// frame loop, +/- zoom, Home resets. Arrows follow the map convention (→ looks
// east, ↑ looks north) rather than the mouse's grab-and-drag convention.
// Keyboard input shares the controller's owner arbitration with mouse and
// gesture, so it never fights an active drag or pinch. No inertia on release.
const ARROWS=new Set(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown']);
// Normalised units per second, chosen to feel like a slow drag at 1× sensitivity.
export const KEY_SPEED=Object.freeze({yaw:.3,pitch:.22});

export function heldRotation(keys) {
  return {
    dx:(keys.has('ArrowLeft')?1:0)-(keys.has('ArrowRight')?1:0),
    dy:(keys.has('ArrowUp')?1:0)-(keys.has('ArrowDown')?1:0)
  };
}

// Anything the user may be typing into, or a control that owns its arrows.
export function isTypingTarget(target) {
  return Boolean(target?.closest?.('input,textarea,select,button,summary,[contenteditable]:not([contenteditable="false"])'));
}

export function attachKeyboard(target,{controller,isActive=()=>false,onZoom=()=>{},onReset=()=>{},interrupt=()=>{}}) {
  const held=new Set();let active=false,lastTime=0;
  const start=()=>{
    if(active)return true;
    if(!controller.begin('key'))return false;
    interrupt();active=true;lastTime=0;return true;
  };
  const stop=()=>{if(!active)return;controller.end('key',false);active=false;};
  function onKeyDown(event) {
    if(event.defaultPrevented||isTypingTarget(event.target))return;
    const key=event.key;
    // Home mirrors the reset button, so it also leaves the gallery.
    if(key==='Home'){event.preventDefault();onReset();return;}
    if(isActive())return;
    if(key==='+'||key==='='){event.preventDefault();interrupt();onZoom(-120);return;}
    if(key==='-'||key==='_'){event.preventDefault();interrupt();onZoom(120);return;}
    if(!ARROWS.has(key))return;
    event.preventDefault();
    if(event.repeat)return;
    if(!held.size&&!start())return;
    held.add(key);
  }
  function onKeyUp(event) {
    if(!ARROWS.has(event.key))return;
    held.delete(event.key);
    if(!held.size)stop();
  }
  const onBlur=()=>{held.clear();stop();};
  target.addEventListener('keydown',onKeyDown);target.addEventListener('keyup',onKeyUp);target.addEventListener('blur',onBlur);
  return {
    update(time) {
      if(!active||!held.size)return;
      const dt=lastTime?Math.min(.05,(time-lastTime)/1000):1/60;lastTime=time;
      const {dx,dy}=heldRotation(held);
      controller.rotate('key',dx*KEY_SPEED.yaw*dt,dy*KEY_SPEED.pitch*dt,time);
    },
    get held(){return [...held];},
    detach(){stop();target.removeEventListener('keydown',onKeyDown);target.removeEventListener('keyup',onKeyUp);target.removeEventListener('blur',onBlur);}
  };
}
