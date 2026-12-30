'use strict';
// Uses only generated pixels, the bundled artwork and a loopback preview.
// Run after starting tools/preview.py. No user album or camera is accessed.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {chromium,webkit}=require('playwright-core');
const engine=process.argv[2]||'chromium',base=new URL(process.env.BASE_URL||'http://127.0.0.1:8177/');
assert(['chromium','webkit'].includes(engine)&&['127.0.0.1','localhost'].includes(base.hostname));
const root=path.resolve(__dirname,'..');
const site=fs.existsSync(path.join(root,'index.html'))?root:path.join(root,'docs');
const token='private-fixture-84723';
const file=(data,name='test',mimeType='image/png')=>({name:token+'-'+name,buffer:data,mimeType});
const sample=file(fs.readFileSync(path.join(site,'art/plum.webp')),'night.webp','image/webp');
const corrupt=file(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'),'broken.png');
async function main(){
  const browser=await ({chromium,webkit})[engine].launch({headless:true,
    executablePath:process.env[engine.toUpperCase()+'_EXECUTABLE']||undefined,
    args:engine==='chromium'?['--enable-unsafe-swiftshader']:[]});
  try{
    const page=await browser.newPage({hasTouch:true,isMobile:true,viewport:{width:390,height:844},reducedMotion:'reduce',serviceWorkers:'block'});
    page.setDefaultTimeout(8000);
    const failures=[];
    page.on('pageerror',e=>failures.push(e.message));
    page.on('websocket',()=>failures.push('websocket'));
    await page.route('**/*',route=>{
      const r=route.request(),u=new URL(r.url());
      if(u.protocol==='blob:'||u.protocol==='data:')return route.continue();
      if(u.origin!==base.origin||
          (u.search&&!(u.search==='?v=14'&&/\/(?:transfer\.js|receive\.js|send\.(?:html|js|css))$/.test(u.pathname)))||r.method()!=='GET'||r.postData()||
         [u.href,JSON.stringify(r.headers())].some(s=>s.includes(token))||
         u.pathname.startsWith('/hand/')||!(u.pathname==='/'||/^\/(?:[a-z-]+\.(?:js|html|css|svg|webmanifest)|(?:art|fonts|music)\/[\w./-]+\.(?:woff2|webp|png|mp3))$/.test(u.pathname))){
        failures.push('unexpected request');return route.abort();
      }
      return route.continue();
    });
    await page.addInitScript(()=>{
      Object.defineProperty(navigator,'mediaDevices',{value:{getUserMedia(){throw new Error('Unexpected camera request')}}});
      const create=URL.createObjectURL,revoke=URL.revokeObjectURL;
      window.activePhotos=new Map();
      URL.createObjectURL=function(blob){
        const url=create.call(URL,blob);
        if(blob.type.startsWith('image/'))window.activePhotos.set(url,blob);
        return url;
      };
      URL.revokeObjectURL=function(url){window.activePhotos.delete(url);return revoke.call(URL,url);};
    });
    const tap=s=>page.locator(s).tap();
    const ready=()=>page.waitForFunction(()=>document.querySelector('#albumGrid').getAttribute('aria-busy')==='false');
    const album=async()=>{await tap('#photos');await page.locator('#album').waitFor({state:'visible'});};
    const count=async n=>{
      await ready();
      assert.equal(await page.locator('.photoThumb').count(),n);
      assert.equal(await page.evaluate(()=>window.activePhotos.size),n);
      assert.equal(await page.locator('#photoFiles').evaluate(input=>input.files.length),0);
    };
    const select=async files=>{
      const [chooser]=await Promise.all([page.waitForEvent('filechooser'),tap('#choosePhotos')]);
      assert(chooser.isMultiple());await chooser.setFiles(files);await ready();
    };
    const shot=async name=>{
      if(process.env.SHOTS)await page.screenshot({path:path.join(process.env.SHOTS,engine+'-'+name+'.png')});
    };
    const card=async()=>{
      await page.locator('#postcard').waitFor({state:'visible'});
      const r=await page.evaluate(async()=>{
        const img=document.querySelector('#photoNext img');await img.decode();
        const box=s=>document.querySelector(s).getBoundingClientRect(),p=box('#postcard'),d=box('#handDock');
        return {personal:img.src.startsWith('blob:'),width:img.naturalWidth,height:img.naturalHeight,
          fit:getComputedStyle(img).objectFit,bounds:p.x>=0&&p.y>=0&&p.right<=innerWidth&&p.bottom<=innerHeight,
          dock:d.width===0||p.right<=d.left+1||p.bottom<=d.top+1};
      });
      assert(r.personal&&r.fit==='contain'&&r.bounds&&r.dock,JSON.stringify(r));return r;
    };
    await page.goto(base.href);
    const portrait=file(Buffer.from(await page.evaluate(()=>{
      const c=document.createElement('canvas');c.width=1200;c.height=2400;
      const g=c.getContext('2d');g.fillStyle='#14346a';g.fillRect(0,0,1200,2400);g.fillStyle='#ffd699';
      g.fillRect(0,0,1200,70);g.fillRect(0,2330,1200,70);g.beginPath();g.arc(600,1150,374,0,2*Math.PI);g.fill();
      return c.toDataURL().split(',')[1];
    }),'base64'),'vertical.png');
    const jpeg=fs.readFileSync(path.join(site,'art/share.jpg'));
    const landscape=file(Buffer.concat([jpeg.subarray(0,2),Buffer.from([255,254,0,token.length+2]),Buffer.from(token),jpeg.subarray(2)]),'wide.jpg','image/jpeg');
    const storage=()=>page.evaluate(()=>JSON.stringify([localStorage,sessionStorage,document.cookie]));
    const before=await storage();
    await album();await page.evaluate(()=>Promise.all([...document.querySelectorAll('.prints img')].map(el=>el.decode())));await shot('empty');
    await select([corrupt]);await count(0);
    assert.match(await page.innerText('#albumStatus'),/无法打开/);
    await page.evaluate(()=>{
      const bag=new DataTransfer(),input=document.querySelector('#photoFiles');
      bag.items.add(new File([new Uint8Array(24*1024*1024+1)],'big.jpg',{type:'image/jpeg'}));
      input.files=bag.files;input.dispatchEvent(new Event('change'));
    });
    await count(0);
    assert.match(await page.innerText('#albumStatus'),/24 MB/);
    await select([portrait]);await count(1);
    await tap('#viewPhotos');const dims=await card();assert.equal(dims.width,800);assert.equal(dims.height,1600);
    await shot('portrait');await tap('#photoNext');await page.locator('#postcard').waitFor({state:'hidden'});
    await album();await select([landscape,corrupt,sample,portrait,...Array(7).fill(portrait)]);await count(10);
    assert.match(await page.innerText('#albumStatus'),/最多保留/);
    assert.equal(await storage(),before);
    assert(await page.evaluate(async token=>{
      for(const blob of window.activePhotos.values())if(blob.type!=='image/jpeg'||(await blob.text()).includes(token))return false;
      return !document.documentElement.innerHTML.includes(token);
    },token));
    await shot('full');
    await tap('#albumGrid>div:nth-child(2) .photoThumb');await card();
    await tap('#managePhotos');await tap('#albumGrid>div:nth-child(3) .removePhoto');await count(9);await select([portrait]);await count(10);
    await tap('.close');
    for(const [id,width,height] of [['plum',320,568],['christmas',844,390],['river',390,844],['aurora',1280,720]]){
      await page.setViewportSize({width,height});
      await page.goto(base.href+'#'+id);
      await page.waitForFunction(id=>document.body.dataset.scene===id&&document.querySelector('#panorama').getAttribute('src')==='art/plates/'+id+'.webp',id);
      await album();await count(10);await tap('.close');
      await tap('#config');await tap('#handHelp');await tap('#handDemo');await tap('#orbOpen');
      await page.waitForFunction(()=>document.querySelectorAll('#memories button:not([hidden])').length===10);
      await tap('#orbPinch');await card();await shot(id+'-card');
      for(let n=2;n<=10;n++){
        await tap(n%2?'#orbPinch':'#photoNext');await card();
        assert.equal(await page.innerText('#photoNext small'),String(n).padStart(2,'0')+' / 10');
      }
      await tap('#orbPinch');await card();
      assert.equal(await page.innerText('#photoNext small'),'01 / 10');
      await tap('#photoBack');await tap('#orbFist');await tap('#orbitExit');
    }
    await tap('#config');await tap('#options .albumLink');await tap('#clearPhotos');await count(0);
    assert.equal(await page.locator('img[src^="blob:"]').count(),0);
    await select([portrait]);await count(1);
    // Pause the second decode in a batch and clear the existing album.
    await page.evaluate(()=>{
      const decode=HTMLImageElement.prototype.decode;
      let calls=0;
      HTMLImageElement.prototype.decode=async function(){
        if(++calls===2)await new Promise(resume=>{window.resumePhoto=resume;});
        return decode.call(this);
      };
      window.restoreDecode=()=>{HTMLImageElement.prototype.decode=decode;window.resumePhoto();};
    });
    await page.locator('#photoFiles').setInputFiles([sample,portrait]);
    await page.waitForFunction(()=>!!window.resumePhoto);
    await tap('#clearPhotos');await page.evaluate(()=>window.restoreDecode());await count(0);
    await select([portrait]);await count(1);
    await page.evaluate(()=>window.dispatchEvent(new Event('pagehide')));await count(0);
    await select([portrait]);await count(1);
    await page.reload();await album();await count(0);
    await select([portrait]);await count(1);await tap('.close');
    await tap('#config');await tap('.guideLink');await page.waitForURL('**/guide.html');
    await page.goBack();await album();await count(0);
    assert.deepEqual(failures,[]);
    console.log(engine,'passed: local images, no original metadata, limits, four scenes, touch, removal, pagehide and refresh');
  }finally{await browser.close();}
}
main().catch(err=>{console.error(err);process.exitCode=1;});
