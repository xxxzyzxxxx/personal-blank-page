// A single in-flight frame limits memory and prevents queued/stale gesture input.
export class HandTracker {
  constructor(video,onResult,onState) {this.video=video;this.onResult=onResult;this.onState=onState;this.session=0;this.active=false;}
  async start() {
    this.stop();const session=this.session;this.active=true;this.onState('loading','正在开启摄像头并加载本地手部模型…');
    try {
      if(!navigator.mediaDevices?.getUserMedia) throw new Error('此浏览器不能访问摄像头，请从本地启动地址使用 Chrome 或 Edge。');
      const stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{width:{ideal:640},height:{ideal:480},frameRate:{ideal:30,max:30},facingMode:'user'}});
      if(session!==this.session){stream.getTracks().forEach(t=>t.stop());return;}
      this.stream=stream;this.video.srcObject=stream;await this.video.play();
      if(session!==this.session)return;
      stream.getVideoTracks()[0].addEventListener('ended',()=>{if(session===this.session)this.fail('摄像头连接已中断。请重新连接后启用。');});
      this.worker=new Worker(new URL('./hand-worker.js',import.meta.url));
      this.worker.onerror=()=>{if(session===this.session)this.fail('手部识别启动失败。请使用近期版本 Chrome / Edge，并确认本地模型资源完整。');};
      this.timer=setTimeout(()=>{if(session===this.session)this.fail('模型加载超时。请重新启动应用后重试。');},45000);
      this.worker.onmessage=({data})=>{
        if(session!==this.session)return;
        if(data.type==='ready') {
          clearTimeout(this.timer);this.busy=false;this.lastFrame=-1;this.lastSent=0;this.lastResult=performance.now();this.onState('nohand');this.tick(session);
          this.watchdog=setInterval(()=>{
            if(performance.now()-this.lastResult>450)this.onResult(null,performance.now(),4/3);
            if(performance.now()-this.lastResult>8000)this.fail('摄像头帧或手部识别已停止响应，请重新启用。');
          },80);
        } else if(data.type==='result') {
          this.busy=false;this.lastResult=performance.now();
          this.onResult(this.lastResult-data.time<=450 && !document.hidden?data.points:null,data.time,data.aspect);
        } else if(data.type==='error') this.fail('手部模型加载或识别失败。请重新运行 start.cmd，确认资源下载成功。');
      };
      this.worker.postMessage({type:'init'});
    } catch(error) {
      if(session!==this.session)return;
      const messages={NotAllowedError:'摄像头权限被拒绝。请在浏览器地址栏允许摄像头后重试。',NotFoundError:'未找到摄像头。连接设备后可以重新启用。',NotReadableError:'无法读取摄像头，可能被其他应用占用。关闭占用程序后重试。',OverconstrainedError:'摄像头不支持当前采集设置，请更换设备。'};
      this.fail(messages[error.name]??error.message);
    }
  }
  tick(session) {
    if(session!==this.session)return;
    this.raf=requestAnimationFrame(()=>this.tick(session));
    const now=performance.now();
    if(document.hidden || this.busy || now-this.lastSent<33 || this.video.readyState<2 || this.video.currentTime===this.lastFrame)return;
    this.busy=true;this.lastFrame=this.video.currentTime;this.lastSent=now;
    createImageBitmap(this.video).then(bitmap=>{
      if(session!==this.session){bitmap.close();return;}
      this.worker.postMessage({type:'frame',bitmap,time:now,aspect:this.video.videoWidth/this.video.videoHeight},[bitmap]);
    }).catch(()=>{if(session===this.session)this.fail('摄像头画面读取失败，请重新启用。');});
  }
  fail(message) {this.stop();this.onState('error',message+' 鼠标操作仍然可用。');}
  stop() {
    this.session++;this.active=false;clearTimeout(this.timer);clearInterval(this.watchdog);cancelAnimationFrame(this.raf);
    this.worker?.terminate();this.worker=null;this.stream?.getTracks().forEach(t=>t.stop());this.stream=null;this.video.srcObject=null;
    this.onResult(null,performance.now(),4/3);
  }
}
