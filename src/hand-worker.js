// Classic worker: MediaPipe's WASM loader uses importScripts; load its ESM API dynamically.
let detector;
self.onmessage=async ({data})=>{
  try {
    if(data.type==='init') {
      const {FilesetResolver,HandLandmarker}=await import('/personal-blank-page/public/vendor/mediapipe/vision_bundle.mjs');
      const files=await FilesetResolver.forVisionTasks('/personal-blank-page/public/vendor/mediapipe/wasm');
      detector=await HandLandmarker.createFromOptions(files,{
        baseOptions:{modelAssetPath:'/personal-blank-page/public/models/hand_landmarker.task',delegate:'CPU'},
        runningMode:'VIDEO',numHands:1,minHandDetectionConfidence:.65,minHandPresenceConfidence:.65,minTrackingConfidence:.65,
      });
      postMessage({type:'ready'});
    } else if(data.type==='frame') {
      try {
        const result=detector.detectForVideo(data.bitmap,data.time);
        postMessage({type:'result',points:result.landmarks[0]??null,time:data.time,aspect:data.aspect});
      } finally {data.bitmap.close();}
    }
  } catch(error) {postMessage({type:'error',message:error.message});}
};
