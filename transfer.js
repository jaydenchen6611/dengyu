'use strict';
// One invitation, one direct channel, one bounded batch. The PeerServer socket
// carries only authenticated WebRTC descriptions, then closes before either picker opens.
window.LanternTransfer=(()=>{
  const {limit}=window.LanternPhotos;
  const maxBytes=4*1024*1024,packet=16384;
  const unavailable='这个浏览器不支持直传。请换用新版浏览器，或在本机选择照片。';
  const network='请连接同一 Wi-Fi 并允许本地网络访问。部分 VPN、热点或访客网络会阻止直连，请换个网络重试。';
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
  function validSDP(sdp){
    return typeof sdp==='string'&&sdp.length<24000&&/^m=application /m.test(sdp)&&
      !/^m=(?!application )/m.test(sdp)&&/^a=candidate:/m.test(sdp)&&
      sdp.split(/\r?\n/).filter(line=>line.startsWith('a=candidate:')).every(line=>/ typ host(?: |$)/.test(line));
  }
  // No STUN or TURN, no trickle after negotiation. Reject remote relays too.
  function connection(){
    const pc=new RTCPeerConnection({iceServers:[],iceCandidatePoolSize:0});
    const channel=pc.createDataChannel('dengyu-photos',{ordered:true,negotiated:true,id:0});
    channel.binaryType='arraybuffer';
    return {pc,channel};
  }
  async function localSDP(pc,type){
    await pc.setLocalDescription(await (type==='offer'?pc.createOffer():pc.createAnswer()));
    if(pc.iceGatheringState!=='complete')await new Promise(resolve=>{
      const end=()=>{clearTimeout(timer);pc.removeEventListener('icegatheringstatechange',changed);resolve();};
      const changed=()=>{if(pc.iceGatheringState==='complete'||pc.signalingState==='closed')end();};
      const timer=setTimeout(end,4000);
      pc.addEventListener('icegatheringstatechange',changed);
      changed();
    });
    const sdp=pc.localDescription?.sdp;
    check(validSDP(sdp),network);
    // The public description contains no LAN addresses. Authenticate it as
    // additional data and carry the gathered host candidates in sealed metadata.
    const lines=sdp.split(/\r?\n/);
    const description=lines.filter(x=>x&&!x.startsWith('a=candidate:')&&x!=='a=end-of-candidates')
      .map(x=>x.startsWith('c=IN ')?'c=IN IP4 0.0.0.0':x.replace(/^m=application \d+ /,'m=application 9 '))
      .join('\r\n')+'\r\n';
    const candidates=lines.filter(x=>x.startsWith('a=candidate:')).join('\r\n')+'\r\n';
    return {description,candidates};
  }
  function begin({invite,available,qr,paired,ask,progress,receive,success,error}){
    const phone=invite!==undefined;
    let pc,ch,ws,heartbeat,deadline,stopped=false,state='starting';
    let count=0,done=0,files=[],parts=[],size=0,got=0,buffer=null,code,task={};
    let waitDrain,expires=0,timeoutText='';
    function disconnect(){
      clearInterval(heartbeat);
      if(ws){
        ws.onmessage=ws.onerror=ws.onclose=null;
        ws.close();ws=null;
      }
    }
    function close(){
      if(stopped)return;
      stopped=true;
      clearTimeout(deadline);disconnect();
      window.LanternPhotos.abort(task);
      if(waitDrain)waitDrain();
      if(ch){ch.onclose=ch.onerror=ch.onmessage=ch.onopen=null;ch.close();}
      if(pc){pc.onconnectionstatechange=null;pc.close();}
      files=[];parts=[];buffer=null;
      window.removeEventListener('pagehide',close);
      document.removeEventListener('visibilitychange',checkTime);
    }
    function fail(message){
      if(stopped)return;
      close();error(message);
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
      try{await fn(event);}catch(e){fail(e.message===network?network:message);}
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
        waitDrain=null;ch.onbufferedamountlow=null;
        if(stopped)return;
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
    async function start(){
      const message=support();
      if(message){fail(message);return;}
      if(phone&&!/^[\w-]{43}$/.test(invite)){fail(expired);return;}
      arm(12000,network);
      const secret=phone?unpack(invite):random(32);
      const key=await crypto.subtle.importKey('raw',secret,'AES-GCM',false,['encrypt','decrypt']);
      const room=id(new Uint8Array(await crypto.subtle.digest('SHA-256',secret)).slice(0,16));
      const self=phone?id(random(16)):room;
      if(stopped)return;
      // An actual host candidate is required, not just an API by that name.
      const test=connection();
      pc=test.pc;ch=test.channel;
      const offer=await localSDP(pc,'offer');
      if(stopped)return;
      if(!phone){ch.close();pc.close();({pc,channel:ch}=connection());}
      ch.bufferedAmountLowThreshold=packet*4;
      ch.onmessage=guarded(onData,invalid);
      ch.onerror=ch.onclose=()=>state==='delivered'?finish():fail(interrupted);
      pc.onconnectionstatechange=()=>{
        if(pc.connectionState==='failed')state==='delivered'?finish():fail(network);
      };
      ch.onopen=guarded(async()=>{
        disconnect();state='testing';arm(15000,network);
        if(!phone)tell('hello',available);
      },network);
      // The link fragment never goes to the web host or the PeerServer.
      // Authenticate the DTLS fingerprints, candidates and IDs as one description.
      const context=(type,from,to,sdp)=>encode(JSON.stringify(['dengyu-v1',type,from,to,sdp]));
      async function signal(type,dst,{description:sdp,candidates}){
        const iv=random(12);
        const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:context(type,self,dst,sdp)},key,encode(candidates));
        const ice=pack(iv)+pack(new Uint8Array(encrypted));
        if(stopped||!ws)return;
        const payload={type:'data',connectionId:'dc_'+room,sdp:{type:type.toLowerCase(),sdp},
          metadata:{ice},label:'dengyu-photos',reliable:true,serialization:'raw'};
        ws.send(JSON.stringify({type,payload,dst}));
      }
      let opened=false,exchanged=false;
      arm(14000,service);
      ws=new WebSocket('wss://0.peerjs.com/peerjs?key=peerjs&id='+self+'&token='+id(random(16))+'&version=1.5.5');
      ws.onclose=ws.onerror=()=>fail(service);
      ws.onmessage=guarded(async({data})=>{
        if(typeof data!=='string'||data.length>40000)return;
        const {type,src,payload}=JSON.parse(data);
        if(type==='OPEN'&&!opened){
          opened=true;
          heartbeat=setInterval(()=>{if(ws?.readyState===1)ws.send('{"type":"HEARTBEAT"}');},5000);
          if(phone){arm(24000,network);await signal('OFFER',room,offer);}
          else{
            arm(120000,expired);
            const link=new URL('send.html',location.href);link.hash=pack(secret);qr(link.href);
          }
          return;
        }
        if(['ERROR','ID-TAKEN','INVALID-KEY'].includes(type)){fail(service);return;}
        if(type==='EXPIRE'&&phone){fail(expired);return;}
        if(!opened||exchanged||type!==(phone?'ANSWER':'OFFER')||!/^dy[a-f0-9]{32}$/.test(src)||
          (phone&&src!==room)||payload?.connectionId!=='dc_'+room||payload.sdp?.type!==type.toLowerCase())return;
        const description=payload.sdp.sdp,box=payload.metadata?.ice;
        if(typeof description!=='string'||typeof box!=='string'||box.length<40||/^a=candidate:/mi.test(description))return;
        let sdp;
        try{
          const params={name:'AES-GCM',iv:unpack(box.slice(0,16)),additionalData:context(type,src,self,description)};
          const candidates=await crypto.subtle.decrypt(params,key,unpack(box.slice(16)));
          sdp=description+new TextDecoder().decode(candidates)+'a=end-of-candidates\r\n';
        }catch{return;}
        if(!validSDP(sdp)||exchanged||stopped)return;
        exchanged=true;
        arm(23000,network);
        await pc.setRemoteDescription({type:phone?'answer':'offer',sdp});
        if(!phone&&!stopped)await signal('ANSWER',src,await localSDP(pc,'answer'));
      },network);
    }
    window.addEventListener('pagehide',close);
    document.addEventListener('visibilitychange',checkTime);
    start().catch(e=>fail(e.message===network?network:unavailable));
    return {close,accept,send};
  }
  return {begin,support,maxBytes};
})();
