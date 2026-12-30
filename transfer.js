'use strict';
// One invitation, one direct channel, one bounded batch. The PeerServer socket
// carries only authenticated WebRTC descriptions, then closes before either picker opens.
window.LanternTransfer=(()=>{
  const {limit}=window.LanternPhotos;
  const maxBytes=4*1024*1024,packet=16384;
  const unavailable='这个浏览器不支持直传。请换用新版浏览器，或在本机选择照片。';
  const network='两端已交换连接信息，但网络没有建立直连。';
  const missing='浏览器没有提供可用的直连地址。';
  const noReply='大屏还没有回应。请确认二维码仍有效，两个页面都保持打开。';
  const service='连不上配对服务。请检查两端网络，稍后再试。';
  const expired='配对已过期，请在大屏上重新生成二维码。';
  const interrupted='连接已断开，本次传图没有完成。请重新扫码。';
  const invalid='传来的内容无法读取，请重选照片后再试。';
  const random=n=>crypto.getRandomValues(new Uint8Array(n));
  const pack=bytes=>btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  const unpack=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
  const encode=s=>new TextEncoder().encode(s);
  const id=bytes=>'dy'+Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
  function support(){
    if(!window.isSecureContext||!window.crypto?.subtle)return '请用浏览器打开灯屿的 HTTPS 网址，再使用扫码直传。';
    if(typeof window.RTCPeerConnection!=='function'||!window.WebSocket)return unavailable;
    return '';
  }
  const check=(condition,msg=invalid)=>{if(!condition)throw new Error(msg);};
  // The ordinary path stays local. STUN is used only after an explicit choice
  // on each device. No relay servers or remote relay candidates are allowed.
  const stun='stun:stun.cloudflare.com:3478';
  function validCandidate(line,enhanced){
    const parts=line.trim().split(/\s+/);
    return !/[\r\n]/.test(line)&&/^a=candidate:\S+$/.test(parts[0])&&parts[6]==='typ'&&
      (parts[7]==='host'||(enhanced&&['srflx','prflx'].includes(parts[7])))&&
      !/\btyp\s+relay\b/i.test(line);
  }
  function validDescription(sdp){
    return typeof sdp==='string'&&sdp.length<24000&&/^m=application /m.test(sdp)&&
      !/^m=(?!application )/mi.test(sdp)&&!/^\s*a\s*=\s*(?:candidate|end-of-candidates)/mi.test(sdp);
  }
  // Some engines expose candidates in events before updating localDescription.
  // Gather both sources, including when only one peer can advertise an address.
  async function localSDP(pc,type,enhanced){
    const found=new Set();
    const remember=e=>{if(e.candidate?.candidate)found.add('a='+e.candidate.candidate);};
    pc.addEventListener('icecandidate',remember);
    try{
      await pc.setLocalDescription(await (type==='offer'?pc.createOffer():pc.createAnswer()));
      if(pc.iceGatheringState!=='complete')await new Promise(resolve=>{
        const end=()=>{
          clearTimeout(timer);pc.removeEventListener('icegatheringstatechange',changed);
          pc.removeEventListener('signalingstatechange',changed);resolve();
        };
        const changed=()=>{if(pc.iceGatheringState==='complete'||pc.signalingState==='closed')end();};
        const timer=setTimeout(end,enhanced?5000:2500);
        pc.addEventListener('icegatheringstatechange',changed);
        pc.addEventListener('signalingstatechange',changed);changed();
      });
    }finally{pc.removeEventListener('icecandidate',remember);}
    const lines=pc.localDescription.sdp.split(/\r?\n/);
    for(const line of lines)if(line.startsWith('a=candidate:'))found.add(line);
    // Only an authenticated, sealed payload contains network addresses.
    const description=lines.filter(x=>x&&!x.startsWith('a=candidate:')&&x!=='a=end-of-candidates')
      .map(x=>x.startsWith('c=IN ')?'c=IN IP4 0.0.0.0':x.replace(/^m=application \d+ /,'m=application 9 '))
      .join('\r\n')+'\r\n';
    check(validDescription(description));
    const candidates=Array.from(found).filter(line=>validCandidate(line,enhanced)).join('\r\n');
    return {description,candidates:candidates?candidates+'\r\n':''};
  }
  function begin({invite,available,qr,paired,ask,progress,receive,success,error,status=()=>{},enhanced=false}){
    const phone=invite!==undefined;
    let pc,ch,ws,heartbeat,deadline,stopped=false,state='starting',attemptTimer,pending;
    let count=0,done=0,files=[],parts=[],size=0,got=0,buffer=null,code,task={};
    let waitDrain,expires=0,timeoutText='',generation=0;
    function disconnect(){
      clearInterval(heartbeat);
      if(ws){
        ws.onmessage=ws.onerror=ws.onclose=null;
        ws.close();ws=null;
      }
    }
    function discardAttempt(){
      generation++;pending=null;clearTimeout(attemptTimer);
      if(ch){ch.onclose=ch.onerror=ch.onmessage=ch.onopen=null;ch.close();ch=null;}
      if(pc){pc.onconnectionstatechange=pc.oniceconnectionstatechange=null;pc.close();pc=null;}
    }
    function close(){
      if(stopped)return;
      stopped=true;
      clearTimeout(deadline);disconnect();
      window.LanternPhotos.abort(task);
      if(waitDrain)waitDrain();
      discardAttempt();
      files=[];parts=[];buffer=null;
      window.removeEventListener('pagehide',close);
      document.removeEventListener('visibilitychange',checkTime);
    }
    function fail(message){
      if(stopped)return;
      const retry=phone&&['starting','dialing'].includes(state)&&
        [network,missing,service,noReply].includes(message);
      close();error(message,retry);
    }
    // The receiver holds the original 120-second deadline across attempts.
    // Never reopen an invitation once the data channel has been established.
    function failedAttempt(message=network){
      if(stopped)return;
      if(state==='delivered'){finish();return;}
      if(state!=='dialing'){fail(interrupted);return;}
      if(phone){fail(message);return;}
      discardAttempt();state='listening';status(enhanced?'enhancedRetry':'retry');
    }
    function allowBoost(){
      if(!pending||stopped||checkTime())return;
      clearTimeout(attemptTimer);
      const resume=pending;pending=null;resume();
    }
    function arm(ms,message){
      expires=Date.now()+ms;timeoutText=message;
      clearTimeout(deadline);deadline=setTimeout(()=>fail(message),ms);
    }
    function checkTime(){
      if(!stopped&&expires&&Date.now()>=expires){fail(timeoutText);return true;}
      return false;
    }
    const guarded=(fn,message)=>async event=>{
      if(checkTime())return;
      if(stopped)return;
      try{await fn(event);}catch{fail(message);}
    };
    function tell(kind,n){
      check(!stopped&&ch.readyState==='open');
      ch.send(JSON.stringify({kind,n}));
    }
    function finish(){
      if(stopped)return;
      const result=files;
      close();success(result);
    }
    function accept(){
      if(phone||state!=='asking'||stopped||checkTime())return;
      state='header';arm(30000,interrupted);progress(0,count);
      try{tell('accept');}catch{fail(interrupted);}
    }
    async function transmit(){
      state='sending';arm(30000,interrupted);
      const blob=files[done];
      check(blob?.type==='image/jpeg'&&blob.size>0&&blob.size<=maxBytes);
      const bytes=await blob.arrayBuffer();
      tell('size',bytes.byteLength);
      for(let offset=0;offset<bytes.byteLength;offset+=packet){
        if(ch.bufferedAmount>packet*12)await new Promise(resolve=>{
          waitDrain=resolve;ch.onbufferedamountlow=resolve;
          if(ch.bufferedAmount<=ch.bufferedAmountLowThreshold)resolve();
        });
        waitDrain=null;if(stopped)return;
        ch.onbufferedamountlow=null;
        ch.send(bytes.slice(offset,offset+packet));
      }
      state='ack';
    }
    function send(items){
      if(!phone||state!=='ready'||stopped||checkTime())return;
      if(!items.length||items.length>available||items.some(f=>f.type!=='image/jpeg'||f.size>maxBytes)){
        fail('请减少照片数量或缩小照片后重新扫码。');return;
      }
      files=items.slice();count=files.length;state='waiting';
      arm(90000,expired);
      try{tell('request',count);}catch{fail(interrupted);}
    }
    async function onData({data}){
      if(typeof data!=='string'){
        check(!phone&&state==='bytes'&&data instanceof ArrayBuffer&&data.byteLength>0&&
          data.byteLength<=packet&&got+data.byteLength<=size);
        buffer.set(new Uint8Array(data),got);got+=data.byteLength;
        if(got<size)return;
        state='decoding';
        const blob=new Blob([buffer],{type:'image/jpeg'});buffer=null;
        const item=await receive(blob,task);
        if(stopped)return;
        parts.push(item);done++;progress(done,count);
        state=done===count?'complete':'header';
        arm(30000,interrupted);
        if(done===count){
          // The receiver commits the complete batch before confirming delivery.
          files=parts;parts=[];state='delivered';
          tell('saved',done);
          clearTimeout(deadline);deadline=setTimeout(finish,1200);
        }else tell('next',done);
        return;
      }
      check(data.length<100);
      const {kind,n}=JSON.parse(data);
      if(phone&&state==='testing'&&kind==='hello'){
        check(Number.isInteger(n)&&n>0&&n<=limit);
        available=n;state='checking';tell('check');return;
      }
      if(!phone&&state==='testing'&&kind==='check'){
        code=String(crypto.getRandomValues(new Uint32Array(1))[0]%10000).padStart(4,'0');
        state='ready';tell('ready',code);paired(code,available);arm(300000,expired);return;
      }
      if(phone&&state==='checking'&&kind==='ready'){
        check(typeof n==='string'&&/^\d{4}$/.test(n));
        state='ready';paired(n,available);arm(300000,expired);return;
      }
      if(!phone&&state==='ready'&&kind==='request'){
        check(Number.isInteger(n)&&n>=1&&n<=available&&n<=limit);
        state='asking';count=n;arm(90000,expired);ask(count);return;
      }
      if(phone&&state==='waiting'&&kind==='accept'){
        progress(0,count);await transmit();return;
      }
      if(!phone&&state==='header'&&kind==='size'){
        check(Number.isInteger(n)&&n>0&&n<=maxBytes);
        size=n;got=0;buffer=new Uint8Array(size);state='bytes';arm(30000,interrupted);return;
      }
      if(phone&&state==='ack'&&kind==='next'&&n===done+1&&n<count){
        done=n;progress(done,count);await transmit();return;
      }
      if(phone&&state==='ack'&&kind==='saved'&&n===count&&n===done+1){
        tell('bye');finish();return;
      }
      if(!phone&&state==='delivered'&&kind==='bye'){finish();return;}
      fail(invalid);
    }
    function makePeer(){
      const current=pc=new RTCPeerConnection({iceServers:enhanced?[{urls:stun}]:[],iceCandidatePoolSize:0});
      const channel=ch=pc.createDataChannel('dengyu-photos',{ordered:true,negotiated:true,id:0});
      channel.binaryType='arraybuffer';channel.bufferedAmountLowThreshold=packet*4;
      channel.onmessage=guarded(onData,invalid);
      channel.onerror=channel.onclose=()=>{if(current===pc)failedAttempt();};
      current.onconnectionstatechange=current.oniceconnectionstatechange=()=>{
        if(current===pc&&(pc.connectionState==='failed'||pc.iceConnectionState==='failed'))failedAttempt();
      };
      channel.onopen=guarded(()=>{
        if(current!==pc)return;
        clearTimeout(attemptTimer);disconnect();state='testing';arm(10000,interrupted);
        if(!phone)tell('hello',available);
      },interrupted);
      return current;
    }
    async function start(){
      const message=support();
      if(message){fail(message);return;}
      if(phone&&!/^[\w-]{43}$/.test(invite)){fail(expired);return;}
      arm(12000,service);
      if(!phone){
        // Reject an unavailable data channel, without demanding a LAN address
        // or gathering candidates before the phone actually joins.
        const probe=new RTCPeerConnection({iceServers:[]});
        try{probe.createDataChannel('test').close();}finally{probe.close();}
      }
      const secret=phone?unpack(invite):random(32);
      const key=await crypto.subtle.importKey('raw',secret,'AES-GCM',false,['encrypt','decrypt']);
      const room=id(new Uint8Array(await crypto.subtle.digest('SHA-256',secret)).slice(0,16));
      const self=phone?id(random(16)):room;
      if(stopped)return;
      // Bind the selected mode, both IDs and the DTLS fingerprint to each message.
      const context=(type,from,to,sdp,boost)=>encode(JSON.stringify([boost?'dengyu-v14-stun':'dengyu-v1',type,from,to,sdp]));
      async function signal(type,dst,{description:sdp,candidates},active){
        const iv=random(12);
        const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:context(type,self,dst,sdp,enhanced)},key,encode(candidates));
        if(stopped||!ws||generation!==active||checkTime())return;
        const ice=pack(iv)+pack(new Uint8Array(encrypted));
        const payload={type:'data',connectionId:'dc_'+room,sdp:{type:type.toLowerCase(),sdp},
          metadata:{ice,boost:enhanced},label:'dengyu-photos',reliable:true,serialization:'raw'};
        ws.send(JSON.stringify({type,payload,dst}));
      }
      const seen=new Set();
      let opened=false,offered=false;
      async function offer(){
        state='dialing';status('gathering');arm(8500,missing);
        let current,info;
        try{
          current=makePeer();info=await localSDP(current,'offer',enhanced);
        }catch{fail(missing);return;}
        if(stopped||pc!==current||checkTime())return;
        offered=!!info.candidates;
        status(enhanced?'confirm':'waiting');
        arm(enhanced?42000:10500,noReply);
        await signal('OFFER',room,info,generation);
      }
      async function answer(src,sdp,hasRemote,active){
        try{
          status(enhanced?'enhanced':'direct');
          const current=makePeer();
          await current.setRemoteDescription({type:'offer',sdp});
          if(pc!==current||stopped)return;
          const info=await localSDP(current,'answer',enhanced);
          if(pc!==current||stopped)return;
          attemptTimer=setTimeout(()=>failedAttempt(),enhanced?20500:15000);
          await signal('ANSWER',src,info,active);
          if(!hasRemote&&!info.candidates&&generation===active)failedAttempt(missing);
        }catch{if(generation===active)failedAttempt();}
      }
      ws=new WebSocket('wss://0.peerjs.com/peerjs?key=peerjs&id='+self+'&token='+id(random(16))+'&version=1.5.5');
      ws.onclose=ws.onerror=()=>fail(service);
      ws.onmessage=guarded(async({data})=>{
        if(typeof data!=='string'||data.length>40000)return;
        const {type,src,payload}=JSON.parse(data);
        if(type==='OPEN'&&!opened){
          opened=true;
          heartbeat=setInterval(()=>{if(ws?.readyState===1)ws.send('{"type":"HEARTBEAT"}');},5000);
          if(phone)await offer();
          else{
            state='listening';arm(120000,expired);
            const link=new URL('send.html?v=14',location.href);link.hash=pack(secret);qr(link.href);
          }
          return;
        }
        if(['ERROR','ID-TAKEN','INVALID-KEY'].includes(type)){fail(service);return;}
        if(type==='EXPIRE'&&phone){fail(expired);return;}
        if(!opened||type!==(phone?'ANSWER':'OFFER')||!/^dy[a-f0-9]{32}$/.test(src)||seen.has(src)||
          (phone&&src!==room)||payload?.connectionId!=='dc_'+room||payload.sdp?.type!==type.toLowerCase())return;
        const description=payload.sdp.sdp,box=payload.metadata?.ice,boost=payload.metadata?.boost===true;
        if((phone&&boost!==enhanced)||!validDescription(description)||typeof box!=='string'||box.length<38)return;
        let lines;
        try{
          const params={name:'AES-GCM',iv:unpack(box.slice(0,16)),additionalData:context(type,src,self,description,boost)};
          const bytes=await crypto.subtle.decrypt(params,key,unpack(box.slice(16)));
          lines=new TextDecoder().decode(bytes).split(/\r?\n/).filter(Boolean);
        }catch{return;}
        if(!ws||stopped||checkTime()||seen.has(src)||!lines.every(line=>validCandidate(line,boost)))return;
        seen.add(src);
        // Leave the candidate list open for peer-reflexive connectivity when
        // Safari cannot advertise its own local address on a personal hotspot.
        const sdp=description+(lines.length?lines.join('\r\n')+'\r\na=end-of-candidates\r\n':'');
        if(phone){
          if(!offered&&!lines.length){fail(missing);return;}
          status(boost?'enhanced':'direct');arm(boost?16500:11500,network);
          await pc.setRemoteDescription({type:'answer',sdp});
        }else{
          discardAttempt();enhanced=boost;state='dialing';
          const active=generation;
          if(boost){
            pending=()=>answer(src,sdp,!!lines.length,active);
            attemptTimer=setTimeout(()=>failedAttempt(),35000);status('permission');
          }else await answer(src,sdp,!!lines.length,active);
        }
      },network);
    }
    window.addEventListener('pagehide',close);
    document.addEventListener('visibilitychange',checkTime);
    start().catch(()=>fail(unavailable));
    return {close,accept,send,allowBoost};
  }
  return {begin,support,maxBytes,network,missing,service,noReply,expired};
})();
