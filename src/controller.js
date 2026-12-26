// One authority for gesture and mouse rotation, including release momentum.
// After a quiet period the globe drifts slowly on its own; the drift never
// takes ownership, so any input simply resumes control.
const IDLE_DELAY=6000,IDLE_SPEED=.045;
export class EarthController {
  constructor(onChange) { this.onChange=onChange; this.owner=null; this.sensitivity=1; this.reset(); }
  reset() {
    this.owner=null;this.yaw=-1.04;this.pitch=0.08;this.distance=3.18;
    this.focusMotion=null;this.velocityYaw=0;this.velocityPitch=0;this.lastInputTime=0;this.lastTick=0;
    this.lastActive=performance.now();this.lastDrift=this.lastActive;this.emit();
  }
  stopInertia() {this.velocityYaw=0;this.velocityPitch=0;this.lastTick=0;}
  begin(source) {
    if(this.owner && this.owner!==source) return false;
    this.focusMotion=null;this.stopInertia();this.owner=source;this.lastInputTime=0;this.lastActive=performance.now();return true;
  }
  focus(yaw,pitch,distance=2.68,time=performance.now()) {
    this.owner=null;this.stopInertia();this.lastActive=time;
    const turn=Math.atan2(Math.sin(yaw-this.yaw),Math.cos(yaw-this.yaw));
    this.focusMotion={startYaw:this.yaw,startPitch:this.pitch,startDistance:this.distance,turn,targetPitch:Math.max(-1.15,Math.min(1.15,pitch)),targetDistance:Math.max(2.55,Math.min(5.5,distance)),startTime:time,duration:950};
  }
  end(source,inertia=false,time=performance.now()) {
    if(this.owner!==source)return;
    this.owner=null;this.lastActive=time;
    const fresh=this.lastInputTime&&time-this.lastInputTime<150;
    const speed=Math.hypot(this.velocityYaw,this.velocityPitch);
    if(!inertia||!fresh||speed<.32)this.stopInertia();
    else {
      this.velocityYaw=Math.max(-7.5,Math.min(7.5,this.velocityYaw*1.35));
      this.velocityPitch*=.82;this.lastTick=time;
    }
  }
  rotate(source,dx,dy,time=performance.now()) {
    if(this.owner!==source) return;
    const yawDelta=dx*4.2*this.sensitivity,pitchDelta=dy*3.5*this.sensitivity;
    const nextPitch=Math.max(-1.15,Math.min(1.15,this.pitch+pitchDelta));
    if(this.lastInputTime) {
      const dt=Math.max(1/120,Math.min(.12,(time-this.lastInputTime)/1000));
      const blend=1-Math.exp(-dt*18);
      const targetYaw=Math.max(-7,Math.min(7,yawDelta/dt));
      const targetPitch=Math.max(-3.2,Math.min(3.2,(nextPitch-this.pitch)/dt));
      this.velocityYaw+=(targetYaw-this.velocityYaw)*blend;
      this.velocityPitch+=(targetPitch-this.velocityPitch)*blend;
    }
    this.lastInputTime=time;this.lastActive=time;
    if(yawDelta||nextPitch!==this.pitch) {
      this.yaw=(this.yaw+yawDelta)%(Math.PI*2);this.pitch=nextPitch;this.emit();
    }
  }
  tick(time) {
    if(this.focusMotion) {
      const motion=this.focusMotion;
      const progress=Math.max(0,Math.min(1,(time-motion.startTime)/motion.duration));
      const eased=progress*progress*(3-2*progress);
      this.yaw=(motion.startYaw+motion.turn*eased)%(Math.PI*2);
      this.pitch=motion.startPitch+(motion.targetPitch-motion.startPitch)*eased;
      this.distance=motion.startDistance+(motion.targetDistance-motion.startDistance)*eased;
      if(progress===1)this.focusMotion=null;
      this.lastTick=time;this.emit();return true;
    }
    if(this.owner||(!this.velocityYaw&&!this.velocityPitch)){this.lastTick=time;return false;}
    const dt=Math.max(0,Math.min(.05,(time-this.lastTick)/1000));this.lastTick=time;
    if(!dt)return false;
    this.yaw=(this.yaw+this.velocityYaw*dt)%(Math.PI*2);
    const nextPitch=Math.max(-1.15,Math.min(1.15,this.pitch+this.velocityPitch*dt));
    if(nextPitch===this.pitch&&Math.abs(this.velocityPitch)>.001)this.velocityPitch=0;
    this.pitch=nextPitch;
    const decay=Math.exp(-1.05*dt);this.velocityYaw*=decay;this.velocityPitch*=decay;
    if(Math.hypot(this.velocityYaw,this.velocityPitch)<.025)this.stopInertia();
    this.lastActive=time;this.emit();return true;
  }
  // Slow drift while nothing is happening. `enabled` false (a city is selected)
  // holds the view still and restarts the quiet-period timer.
  drift(time,enabled=true) {
    const busy=!enabled||this.owner||this.focusMotion||this.velocityYaw||this.velocityPitch;
    if(busy)this.lastActive=time;
    if(busy||time-this.lastActive<IDLE_DELAY){this.lastDrift=time;return;}
    const dt=this.lastDrift?Math.min(.1,(time-this.lastDrift)/1000):0;this.lastDrift=time;
    if(!dt)return;
    this.yaw=(this.yaw+IDLE_SPEED*dt)%(Math.PI*2);this.emit();
  }
  zoom(delta) { this.lastActive=performance.now(); if(this.owner==='gesture') return; this.distance=Math.max(2.55,Math.min(5.5,this.distance*Math.exp(delta*.001))); this.emit(); }
  emit() { this.onChange?.(this); }
}
export function attachMouse(element, controller, interruptGesture) {
  let point=null;
  const release=e=>{point=null;controller.end('mouse',e?.type==='pointerup',e?.timeStamp??performance.now());};
  element.addEventListener('pointerdown', e=>{
    if(e.button!==0 || point) return;
    interruptGesture();
    if(!controller.begin('mouse')) return;
    point={x:e.clientX,y:e.clientY,id:e.pointerId};element.setPointerCapture(e.pointerId);
  });
  element.addEventListener('pointermove',e=>{
    if(!point || e.pointerId!==point.id) return;
    const scale=Math.min(element.clientWidth,element.clientHeight);
    controller.rotate('mouse',(e.clientX-point.x)/scale,(e.clientY-point.y)/scale,e.timeStamp);
    point={x:e.clientX,y:e.clientY,id:e.pointerId};
  });
  element.addEventListener('pointerup',release);
  element.addEventListener('pointercancel',release);
  element.addEventListener('lostpointercapture',release);
  window.addEventListener('blur',release);
  element.addEventListener('wheel', e=>{e.preventDefault();interruptGesture();controller.zoom(Math.max(-160,Math.min(160,e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?400:1))));},{passive:false});
  return release;
}
