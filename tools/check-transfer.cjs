'use strict';
// WebRTC is real. Playwright locally joins the two signaling sockets without
// contacting the public rendezvous service. No private files or cameras.
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {chromium,webkit}=require('playwright-core'),jsQR=require('jsqr');
const base=new URL(process.env.BASE_URL||'http://127.0.0.1:8177/');
assert(['127.0.0.1','localhost'].includes(base.hostname)&&base.pathname.endsWith('/'));
const engine=process.argv[2]||'chromium',out=process.env.SHOTS;
assert(['chromium','webkit'].includes(engine));
const simulated=process.env.SIMULATE_MULTI_ROUTE==='1';
const site=path.resolve(__dirname,fs.existsSync(path.resolve(__dirname,'../index.html'))?'..':'../docs');
const marker='private-synthetic-72338';
const jpeg=fs.readFileSync(path.join(site,'art/share.jpg'));
const file={name:marker+'.jpg',mimeType:'image/jpeg',buffer:Buffer.concat([jpeg.subarray(0,2),
  Buffer.from([255,254,0,marker.length+2]),Buffer.from(marker),jpeg.subarray(2)])};
const assertOnline=async page=>assert.equal(await page.evaluate(()=>document.visibilityState),'visible');
const wait=(page,id)=>page.locator('#'+id).waitFor({state:'visible'});
const tap=(page,id)=>page.locator('#'+id).tap();
const shot=async(p,name)=>{if(out)await p.screenshot({path:path.join(out,engine+'-'+name+'.png')});};
async function run(){
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--enable-unsafe-swiftshader','--use-fake-device-for-media-stream']});
  const mobile=engine==='webkit'?await webkit.launch({headless:true,executablePath:process.env.WEBKIT_EXECUTABLE||undefined}):browser;
  const rooms=new Map(),errors=[],signals=[];
  let channels=0,dropAnswer=false;
  try{
    // Optional fixture for test computers whose default route is a tunnel.
    // This only changes the ephemeral Chromium test profile, never the website.
    const create=async (b,viewport)=>{
      const p=await b.newPage({viewport,hasTouch:true,isMobile:viewport.width<500,serviceWorkers:'block',reducedMotion:'reduce',
        permissions:simulated&&b===browser?['camera']:[]});
      p.setDefaultTimeout(18000);
      p.on('pageerror',e=>errors.push(e.message));
      p.on('websocket',()=>errors.push('unexpected external socket'));
      await p.route('**/*',route=>{
        const req=route.request(),u=new URL(req.url());
        if(u.protocol==='blob:'||u.protocol==='data:')return route.continue();
        if(u.origin!==base.origin||
          (u.search&&!(u.search==='?v=14'&&/\/(?:transfer\.js|receive\.js|send\.(?:html|js|css))$/.test(u.pathname)))||req.method()!=='GET'||req.postData()||
          req.url().includes(marker)||JSON.stringify(req.headers()).includes(marker)){
          errors.push('unexpected outgoing request');return route.abort();
        }
        return route.continue();
      });
      await p.routeWebSocket('**/*',socket=>{
        const u=new URL(socket.url()),id=u.searchParams.get('id');
        if(u.origin!=='wss://0.peerjs.com'||u.pathname!=='/peerjs'||!/^dy[a-f0-9]{32}$/.test(id)){
          errors.push('unexpected pairing URL');return socket.close();
        }
        rooms.set(id,socket);channels++;
        socket.onClose(()=>rooms.delete(id));
        socket.onMessage(message=>{
          if(typeof message!=='string'||message.length>35000||message.includes(marker)){
            errors.push('non-signal message');return;
          }
          const m=JSON.parse(message);
          signals.push(m.type);
          if(m.type==='HEARTBEAT')return;
          if(!['OFFER','ANSWER'].includes(m.type)||!m.payload.sdp.sdp.startsWith('v=0')||
            /a=candidate:| typ relay|base64|data:image|\.jpg|image\/jpeg/.test(message)){
            errors.push('invalid signaling payload');return;
          }
          if(dropAnswer&&m.type==='ANSWER')return;
          const dest=rooms.get(m.dst);
          if(dest)dest.send(JSON.stringify({...m,src:id}));
          else socket.send(JSON.stringify({type:'EXPIRE'}));
        });
        socket.send('{"type":"OPEN"}');
      });
      await p.addInitScript(()=>{
        Object.defineProperty(navigator,'mediaDevices',{value:{getUserMedia(){throw Error('Unexpected camera request');}}});
        window.transferred=0;window.serverUsed=false;window.boosts=0;window.fault='';
        // Shorten only deliberately simulated reply / connectivity timeouts.
        const later=window.setTimeout.bind(window);
        window.setTimeout=(fn,ms,...args)=>later(fn,window.fault==='lost'&&ms===10500||
          window.fault==='blocked'&&ms===11500?500:ms,...args);
        const Real=window.RTCPeerConnection;
        if(Real)window.RTCPeerConnection=class extends Real{
          constructor(cfg){
            const servers=cfg.iceServers;
            // Record opt-ins but never contact external STUN during local tests.
            super({...cfg,iceServers:[]});
            if(JSON.stringify(servers)==='[{"urls":"stun:stun.cloudflare.com:3478"}]')window.boosts++;
            else if(!Array.isArray(servers)||servers.length)window.serverUsed=true;
          }
          setRemoteDescription(description){
            if(window.fault==='blocked')return Promise.resolve();
            return super.setRemoteDescription(description);
          }
          get localDescription(){
            const d=super.localDescription;
            if(!d||!['none','events'].includes(window.fault))return d;
            return {type:d.type,sdp:d.sdp.replace(/^a=candidate:.*\r?\n/gm,'')};
          }
          addEventListener(type,listener,...rest){
            if(type==='icecandidate'&&window.fault==='none')return;
            return super.addEventListener(type,listener,...rest);
          }
          createDataChannel(...args){
            const ch=super.createDataChannel(...args),send=ch.send.bind(ch);
            ch.send=value=>{
              if(typeof value!=='string'){
                if(value.byteLength>16384)throw Error('oversize chunk');
                window.transferred+=value.byteLength;
              }
              return send(value);
            };
            return ch;
          }
        };
      });
      return p;
    };
    const car=await create(browser,{width:1280,height:720});
    const phone=await create(mobile,{width:390,height:844});
    const pair=async(retry=false,oneSided=false)=>{
      await tap(car,'pairPhotos');await tap(car,'makeCode');await wait(car,'pairCode');
      const [px,n]=await car.evaluate(()=>{
        const c=document.getElementById('pairCode'),w=c.width;
        return [Array.from(c.getContext('2d').getImageData(0,0,w,w).data),w];
      });
      const code=jsQR(new Uint8ClampedArray(px),n,n);
      assert(code,'QR must scan');
      const link=new URL(code.data);
      assert.equal(link.origin,base.origin);assert.equal(link.pathname,base.pathname+'send.html');
      assert(link.search==='?v=14'&&/^#[A-Za-z0-9_-]{43}$/.test(link.hash));
      await phone.goto(link.href);await wait(phone,'connect');
      assert(!new URL(phone.url()).hash);
      let before=channels;
      assert.equal(await phone.evaluate(()=>window.boosts),0);
      assert.equal(await car.evaluate(()=>window.boosts),0);
      if(retry){
        const fail=async (mode,expected)=>{
          await phone.evaluate(x=>{window.fault=x;},mode);
          await tap(phone,'connect');
          await phone.waitForFunction(t=>document.querySelector('#title').textContent===t,expected);
          assert(await phone.isVisible('#connect'));
          assert(await car.isVisible('#pairCode'));
          assert(!await phone.isVisible('#pick'));
          assert.equal(await phone.evaluate(()=>window.boosts),0);
          assert.equal(await car.evaluate(()=>window.boosts),0);
        };
        dropAnswer=true;
        await fail('lost','暂未收到大屏回应');dropAnswer=false;
        assert(!await phone.isVisible('#boost'));
        await car.evaluate(()=>{window.fault='none';});
        await fail('none','未找到直连地址');
        await car.evaluate(()=>{window.fault='events';});
        await fail('blocked','已找到大屏，直连未通');
        await shot(phone,'hotspot-retry');
        assert.equal(channels,before+3);
        before=channels;
        await phone.evaluate(()=>{window.fault='events';});
        await tap(phone,'boost');await wait(car,'allowBoost');
        assert.equal(await phone.evaluate(()=>window.boosts),1);
        assert.equal(await car.evaluate(()=>window.boosts),0);
        assert(!await phone.isVisible('#pick'));
        assert.match(await car.innerText('#pairNote'),/Cloudflare/);
        assert.match(await phone.innerText('#privacy'),/Cloudflare/);
        await shot(phone,'hotspot-permission');
        await tap(car,'allowBoost');
      }else{
        if(oneSided)await phone.evaluate(()=>{window.fault='none';});
        await tap(phone,'connect');
      }
      await phone.waitForFunction(()=>!document.querySelector('#pick').hidden||!document.querySelector('#home').hidden||!document.querySelector('#connect').hidden,null,{timeout:34000});
      if(await phone.locator('#pick').isHidden())throw Error(await phone.innerText('#hint'));
      await wait(car,'matchCode');
      for(const p of [phone,car])assert.equal(await p.evaluate(()=>window.boosts),retry?1:0);
      assert.equal(await car.innerText('#matchCode'),await phone.innerText('#digits'));
      assert.equal(channels,before+1);
      assert.equal(await car.locator('#pairCode').isVisible(),false);
      await assertOnline(phone);
    };
    const select=async n=>{
      const [chooser]=await Promise.all([phone.waitForEvent('filechooser'),tap(phone,'pick')]);
      await chooser.setFiles(Array(n).fill(file));
      await wait(phone,'send');
      assert.equal(await phone.locator('#thumbs img').count(),Math.min(n,10));
      assert.equal(await phone.evaluate(()=>window.transferred),0);
    };
    await car.goto(base.href+'#christmas');await tap(car,'photos');await wait(car,'album');
    assert.equal(channels,0);await shot(car,'album-entry');
    await pair();await select(11);
    assert.match(await phone.innerText('#notice'),/最多 10/);
    await shot(phone,'ten-ready');
    await phone.locator('#thumbs button').first().tap();assert.equal(await phone.locator('#thumbs img').count(),9);
    await phone.locator('#files').setInputFiles(file);
    await phone.waitForFunction(()=>document.querySelectorAll('#thumbs img').length===10);
    await tap(phone,'send');await wait(car,'takePhotos');
    assert.equal(rooms.size,0,'signaling sockets must close before selecting photos');
    assert.equal(await phone.evaluate(()=>window.transferred),0);
    await shot(car,'ten-confirm');
    await tap(car,'takePhotos');
    await wait(phone,'home');assert.equal(await phone.innerText('#title'),'照片已送达');
    await wait(car,'postcard');assert.equal(await car.innerText('#photoNext small'),'01 / 10');
    assert((await phone.evaluate(()=>window.transferred))>16384);
    assert.equal(await phone.locator('#thumbs img').count(),0);
    await tap(car,'managePhotos');assert.equal(await car.locator('.photoThumb').count(),10);
    assert(await car.locator('#pairPhotos').isHidden());await shot(car,'ten-saved');
    await tap(car,'clearPhotos');await pair(true);await select(1);
    await tap(phone,'send');await wait(car,'takePhotos');await tap(car,'backAlbum');
    await wait(phone,'home');
    assert.equal(await phone.evaluate(()=>window.transferred),0);
    assert.equal(await car.locator('.photoThumb').count(),0);
    assert.equal(await phone.locator('#thumbs img').count(),0);
    await tap(car,'pairPhotos');await tap(car,'makeCode');await wait(car,'pairCode');
    const remaining=new Set(rooms.keys());
    await car.evaluate(()=>{
      const now=Date.now;Date.now=()=>now()+121000;
      document.dispatchEvent(new Event('visibilitychange'));Date.now=now;
    });
    await wait(car,'makeCode');assert.equal(await car.innerText('#pairTitle'),'配对已过期');
    assert(!await car.isVisible('#pairCode'));
    await tap(car,'backAlbum');
    await tap(car,'pairPhotos');await tap(car,'makeCode');await wait(car,'pairCode');
    assert(Array.from(rooms.keys()).every(key=>!remaining.has(key)));
    await car.locator('.sheetHead .close').tap();
    await tap(car,'photos');assert(await car.locator('#pairPane').isHidden());
    assert.equal(await car.locator('.photoThumb').count(),0);
    if(simulated){
      await car.reload();await tap(car,'photos');
      await pair(false,true);await tap(phone,'quit');
      await wait(car,'makeCode');
      assert(!await car.isVisible('#pairCode'));
    }
    for(const p of [car,phone]){
      assert(!await p.evaluate(()=>window.serverUsed));
      assert(!await p.evaluate(t=>[document.documentElement.innerHTML,JSON.stringify([sessionStorage,localStorage]),document.cookie].join('').includes(t),marker));
    }
    assert.deepEqual(errors,[]);
    assert(signals.includes('OFFER')&&signals.includes('ANSWER'));
    console.log('PASS',engine,'real RTC, local signaling, ten images, lost reply, empty addresses, blocked path, same QR retry, STUN consent fixture, event-only ICE, rejection, expiry, cleanup, multi-route fixture:',simulated);
  }finally{await browser.close();if(mobile!==browser)await mobile.close();}
}
run().catch(e=>{console.error(e.message.slice(0,360),e.stack?.split('\n').find(s=>s.includes('check-transfer.cjs'))?.split('check-transfer.cjs').pop());process.exitCode=1;});
