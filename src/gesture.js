// Normalized screen coordinates, aspect-correct distances, hysteresis + soft dead zone.
export class PinchGesture {
  constructor(controller) { this.controller=controller; this.reset(); }
  reset(requireRelease=false) {
    this.controller.end('gesture');this.dragging=false;this.filtered=null;this.anchor=null;this.previous=null;this.time=0;this.candidate=0;this.requireRelease=requireRelease;
  }
  release(time) {
    this.controller.end('gesture',true,time);this.dragging=false;this.filtered=null;this.anchor=null;this.previous=null;this.time=0;this.candidate=0;
  }
  update(points,time,aspect=4/3) {
    if(!points || points.length!==21) {this.reset();return 'nohand';}
    const distance=(a,b)=>Math.hypot((a.x-b.x)*aspect,a.y-b.y);
    const size=(distance(points[0],points[9])+distance(points[5],points[17]))/2;
    if(size<.025) {this.reset();return 'nohand';}
    const ratio=distance(points[4],points[8])/size;
    // Palm center remains steadier than fingertips while opening/closing the pinch.
    const raw={x:1-(points[0].x+points[5].x+points[9].x+points[17].x)/4,y:(points[0].y+points[5].y+points[9].y+points[17].y)/4};
    const dt=this.time?time-this.time:0;
    const trackingJump=this.previous && Math.hypot(raw.x-this.previous.x,raw.y-this.previous.y)>.18;
    if(trackingJump) {
      this.reset();this.previous=raw;this.time=time;
      return 'hand';
    }
    const delayedFrame=this.previous && dt>180;
    this.previous=raw;this.time=time;
    if(this.controller.owner==='mouse') {this.reset(true);return 'hand';}
    if(this.requireRelease) {if(ratio>.46) this.requireRelease=false;return 'hand';}
    if(this.dragging && ratio>.46) {this.release(time);return 'hand';}
    // A slow inference frame is not a lost hand. Keep the pinch, but rebase at
    // the recovered position so the delayed movement cannot cause a jump.
    if(delayedFrame) {
      this.candidate=0;
      if(this.dragging) {this.filtered={...raw};this.anchor={...raw};return 'dragging';}
      return 'hand';
    }
    if(!this.dragging) {
      if(ratio<.28) {
        if(!this.candidate) this.candidate=time;
        if(time-this.candidate>=65 && this.controller.begin('gesture')) {
          this.dragging=true;this.filtered={...raw};this.anchor={...raw};
        }
      } else this.candidate=0;
      return this.dragging?'dragging':'hand';
    }
    // Move quickly when the hand starts again, retain stronger smoothing near rest.
    const lag=Math.hypot(raw.x-this.filtered.x,raw.y-this.filtered.y);
    const smoothingMs=lag>.012?28:45;
    const alpha=1-Math.exp(-Math.min(100,Math.max(1,dt))/smoothingMs);
    this.filtered.x+=(raw.x-this.filtered.x)*alpha;this.filtered.y+=(raw.y-this.filtered.y)*alpha;
    const dx=this.filtered.x-this.anchor.x,dy=this.filtered.y-this.anchor.y;
    const d=Math.hypot(dx,dy),dead=.004;
    if(d>dead) {
      const factor=(d-dead)/d;
      const mx=dx*factor,my=dy*factor;
      this.controller.rotate('gesture',mx,my,time);
      this.anchor.x+=mx;this.anchor.y+=my;
    } else this.controller.rotate('gesture',0,0,time);
    return 'dragging';
  }
}
