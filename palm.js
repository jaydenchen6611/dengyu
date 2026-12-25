/* Opt-in, on-device gesture controls. No frames, landmarks or permissions are persisted. */
(() => {
  'use strict';
  const handFile=name=>'hand/'+name;
  function loadScript(url){
    return new Promise((resolve,reject)=>{
      const tag=document.createElement('script');
      tag.src=url;
      tag.onload=()=>{tag.remove();resolve()};
      tag.onerror=()=>{tag.remove();reject(new Error('script'))};
      document.head.appendChild(tag);
    });
  }
  // The offline edition keeps the large binaries inert until the user opts in.
  async function createDetector(){
    const embedded=document.getElementById('hand-files');
    const files=embedded?JSON.parse(embedded.textContent):null;
    const blobs=[];
    const asset=(name,type)=>{
      if(!files)return new URL(handFile(name),location.href).href;
      const binary=atob(files[name]);
      const bytes=new Uint8Array(binary.length);
      for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
      const url=URL.createObjectURL(new Blob([bytes],{type}));
      blobs.push(url);
      return url;
    };
    try{
      if(!window.Vision)await loadScript(asset('vision_bundle.js','text/javascript'));
      const wasm={
        wasmLoaderPath:asset('vision_wasm_internal.js','text/javascript'),
        wasmBinaryPath:asset('vision_wasm_internal.wasm','application/wasm')
      };
      return await window.Vision.GestureRecognizer.createFromOptions(wasm,{
        baseOptions:{modelAssetPath:asset('gesture_recognizer.task','application/octet-stream'),delegate:'CPU'},
        runningMode:'VIDEO',numHands:1,minHandDetectionConfidence:.5,
        minHandPresenceConfidence:.5,minTrackingConfidence:.5
      });
    }finally{
      for(const url of blobs)URL.revokeObjectURL(url);
    }
  }

  // Distances are in palm widths and use the input aspect ratio, not the CSS mirror.
  function handReader(){
    let candidate='',since=0,frames=0,pressed='',previousX=null,previousTime=-1;
    return function read(result,now,aspect){
      const p=result.landmarks?.[0];
      const label=result.gestures?.[0]?.[0];
      let pose='none',delta=0,action='';
      if(p&&p.length===21){
        const dist=(a,b)=>Math.hypot((p[a].x-p[b].x)*aspect,p[a].y-p[b].y);
        const width=Math.max(.01,dist(5,17),dist(0,9)*.78);
        const span=dist(4,8)/width;
        const extended=[8,12,16,20].filter(i=>dist(i,0)>dist(i-2,0)*1.12).length;
        const name=label&&label.score>=.50?label.categoryName:'';
        const curled=[12,16,20].filter(i=>dist(i,0)<dist(i-2,0)*1.01).length;
        const pinch=span<(candidate==='pinch'?.43:.31);
        if(name==='Closed_Fist'&&extended<=1&&curled>=2)pose='fist';
        else if(pinch)pose='pinch';
        else if(extended===4&&span>.56&&(name==='Open_Palm'||dist(4,5)>width*.58))pose='open';
        else if(name==='Closed_Fist'&&extended===0)pose='fist';
        else pose='rest';
        // Use the heel and knuckles so bending fingers does not turn the scene.
        const x=1-(p[0].x+p[5].x+p[9].x+p[13].x+p[17].x)/5;
        if(previousX!==null&&now-previousTime<420){
          const dx=x-previousX;
          if(Math.abs(dx)>.007&&Math.abs(dx)<.29)delta=dx;
          if(Math.abs(dx)>.007)previousX=x;
        }else previousX=x;
      }else previousX=null;
      if(now-previousTime>480){candidate=pressed='';}
      previousTime=now;
      if(pose!==candidate){candidate=pose;since=now;frames=0;}
      frames++;
      const held=now-since;
      if(pose==='rest'||pose==='none'){
        if(held>=95)pressed='';
      }else{
        // Releasing a pinch briefly is enough to take the next picture.
        // A deliberately spread hand must persist before it dismisses the picture.
        if(pressed==='pinch'&&pose!=='pinch'&&held>=80)pressed='';
        const delay=pose==='open'?350:pose==='pinch'?95:155;
        if(pose!==pressed&&held>=delay&&frames>=2){action=pressed=pose;}
      }
      return {pose,action,delta,points:p};
    };
  }

  function unavailable(){
    if(!window.isSecureContext)return '这个网址无法调用摄像头。车机请打开部署后的 HTTPS 网址，电脑可用本机预览。';
    if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia)
      return '当前浏览器没有开放网页摄像头。请用支持摄像头的浏览器，或选择触控体验。';
    if(!window.WebAssembly)return '当前浏览器不支持手势识别组件，可选择触控体验。';
    if(location.protocol==='file:'&&!document.getElementById('hand-files'))
      return '请打开单文件离线版、电脑本机预览或 HTTPS 网页。';
    return '';
  }
  function reason(error,stage){
    if(stage==='model')return '识别组件未能载入。请检查网络和浏览器的图形支持，也可以选择触控体验。';
    if(stage==='frames')return '摄像头画面中断或当前浏览器无法处理画面。请确认已挂 P 挡后重试。';
    switch(error.name){
      case 'NotAllowedError':case 'SecurityError':return '摄像头未获授权。请在驻车时检查浏览器的网站权限，也可以选择触控体验。';
      case 'NotFoundError':case 'OverconstrainedError':return '网页没有找到可用摄像头。请确认车机支持网页调用车内摄像头。';
      case 'NotReadableError':case 'AbortError':return '摄像头可能正被占用。请停好车、结束视频通话后再试。';
      default:return '无法打开摄像头，请检查驻车状态、设备和浏览器权限。';
    }
  }
  function release(stream){if(stream)stream.getTracks().forEach(track=>track.stop());}
  window.createSceneCamera=function({status,video,observe,problem}){
    let current=null;
    function stop(){
      const s=current;
      if(!s)return;
      current=null;
      clearTimeout(s.timer);clearTimeout(s.timeout);
      release(s.stream);
      if(s.video){s.video.pause();s.video.srcObject=null;}
      if(s.detector){try{s.detector.close()}catch{}}
      status('off');
    }
    async function start(){
      if(current)return;
      const blocked=unavailable();
      if(blocked){problem(blocked);return;}
      const s=current={phase:'permission'};
      function emit(phase){if(s.phase!==phase){s.phase=phase;status(phase)}}
      function fail(message){if(current===s){stop();problem(message)}}
      let stage='permission';
      status('permission');
      try{
        // Ask on the button click and show the local mirror before loading the model.
        const stream=await navigator.mediaDevices.getUserMedia({
          audio:false,video:{facingMode:{ideal:'user'},width:{ideal:640},height:{ideal:480},frameRate:{ideal:20}}
        });
        if(current!==s){release(stream);return;}
        s.stream=stream;
        stage='frames';
        const track=stream.getVideoTracks()[0];
        if(!track||track.readyState==='ended')throw new Error('track');
        track.addEventListener('ended',()=>fail('摄像头已停止。请确认已驻车，再重新开启。'));
        s.video=video;
        video.playsInline=true;video.muted=true;video.srcObject=stream;
        // Mount the mirror before playback, including on engines that suspend hidden video.
        emit('preview');
        s.timeout=setTimeout(()=>fail(reason({},'frames')),10000);
        await video.play();
        if(current!==s)return;
        clearTimeout(s.timeout);
        stage='model';
        const detector=await createDetector();
        if(current!==s){detector.close();return;}
        s.detector=detector;
        stage='frames';
        const read=handReader();
        let lastTime=-1,lastVideo=performance.now();
        function inspect(){
          if(current!==s)return;
          if(document.hidden){stop();return;}
          const now=performance.now();
          if(now-lastVideo>5000){fail(reason({},'frames'));return;}
          if(video.readyState>=2&&video.videoWidth&&video.currentTime!==lastTime&&!track.muted){
            lastVideo=now;lastTime=video.currentTime;
            try{
              const result=detector.recognizeForVideo(video,now);
              observe(read(result,now,video.videoWidth/video.videoHeight));
            }catch{fail(reason({},'frames'));return;}
          }
          // At most about 12 inferences/s. Give slower car computers time to paint.
          const cost=performance.now()-now;
          s.timer=setTimeout(inspect,Math.max(83-cost,Math.min(cost,110),34));
        }
        inspect();
      }catch(error){fail(reason(error,stage))}
    }
    window.addEventListener('pagehide',stop);
    document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
    return {start,stop,unavailable,busy:()=>!!current};
  };
})();
