'use strict';
// Usage: start tools/preview.py, then node tools/check-mobile.cjs chromium|webkit
// Optional: BASE_URL, SHOTS, CHROMIUM_EXECUTABLE, WEBKIT_EXECUTABLE.
// The test never accesses a camera, including on localhost.
const { chromium, webkit }=require('playwright-core');
const assert=require('node:assert/strict');
const fs=require('node:fs'), path=require('node:path');
const family=process.argv[2]||'chromium';
assert(['chromium','webkit'].includes(family));
const base=process.env.BASE_URL||'http://127.0.0.1:8177/';
const out=process.env.SHOTS;
const start=new URL(base);
assert(['127.0.0.1','localhost'].includes(start.hostname) && start.pathname.endsWith('/'));
if(out)fs.mkdirSync(out,{recursive:true});
const themes=['plum','christmas','river','aurora'];
const samples=[
  [320,568],[360,640],[375,667],[390,844,47,34],[412,915,24,20],[430,932,59,34],
  [568,320],[667,375],[740,360],[844,390,0,21,47],[932,430,0,21,59],
  [768,1024,24,20],[1024,768],[1280,720]
];
const errors=[];
async function screenshot(page, key, fullPage=false){
  if(out) await page.screenshot({path:path.join(out,family+'-'+key+'.png'),fullPage});
}
async function settled(page){
  await page.evaluate(async()=>{
    await document.fonts.ready;
    const image=document.querySelector('#panorama');
    if(image)await image.decode();
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  });
}
async function setSize(page, [width,height,top=0,bottom=0,side=0]){
  await page.setViewportSize({width,height});
  // CSS environment fixtures for example cutouts, not an OS emulator.
  await page.evaluate(([t,b,s])=>{
    for(const [key,value] of Object.entries({top:t,bottom:b,left:s,right:s}))
      document.documentElement.style.setProperty('--'+key,value+'px');
    window.dispatchEvent(new Event('resize'));
  },[top,bottom,side]);
  await settled(page);
}
async function geometry(page, size){
  const fails=await page.evaluate(([w,h,t=0,b=0,side=0])=>{
    const found=[];
    const rect=id=>document.querySelector(id).getBoundingClientRect();
    const photos=rect('#photos'),fire=rect('#fire');
    if(document.querySelector('#photos').nextElementSibling.id!=='fire'||
       photos.right>fire.left||Math.abs(photos.y-fire.y)>1)found.push('photos must be immediately left of fire');
    const buttons=[...document.querySelectorAll('header button,footer button,#greet')];
    const boxes=buttons.map(el=>el.getBoundingClientRect());
    const overlaps=(a,b)=>Math.min(a.right,b.right)>Math.max(a.left,b.left)+1 &&
      Math.min(a.bottom,b.bottom)>Math.max(a.top,b.top)+1;
    boxes.forEach((a,i)=>{
      const el=buttons[i];
      if(a.width<43.9 || a.height<43.9 || a.left<side-.5 || a.right>w-side+.5 ||
         a.top<t-.5 || a.bottom>h-b+.5)found.push(el.id+' bounds '+[a.x,a.y,a.width,a.height].map(Math.round));
      if(el.scrollWidth>el.clientWidth+2&&el.id!=='greet')found.push(el.id+' text too wide');
      boxes.slice(0,i).forEach((r,j)=>{if(overlaps(a,r))found.push(el.id+' overlaps '+buttons[j].id)});
      if(document.elementFromPoint(a.x+a.width/2,a.y+a.height/2)?.closest('button')!==el)
        found.push(el.id+' not tappable');
    });
    if(rect('#inscription').bottom>rect('footer').top+.5||rect('#inscription').top<rect('header').bottom-.5)found.push('title vs controls');
    if(document.documentElement.scrollWidth>w+1)found.push('horizontal overflow');
    if(rect('#air').width!==w||rect('#air').height!==h)found.push('stage viewport');
    if(!document.querySelector('#panorama').naturalWidth)found.push('background');
    return found;
  },size);
  if(fails.length)errors.push([size[0]+'x'+size[1],await page.title(),...fails]);
}
async function main(){
  const engine=family==='webkit'?webkit:chromium;
  const browser=await engine.launch({headless:true,executablePath:process.env[family.toUpperCase()+'_EXECUTABLE']||undefined,
    args:family==='chromium'?['--enable-unsafe-swiftshader']:[]});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,
      deviceScaleFactor:1,locale:'zh-CN',reducedMotion:'reduce'});
    page.setDefaultTimeout(6500);
    page.on('pageerror',e=>errors.push(['page error',e.message]));
    const requests=[];
    page.on('request',r=>requests.push(r.url()));
    page.on('response',r=>{if(r.status()>=400)errors.push([r.url(),r.status()])});
    await page.addInitScript(()=>{
      Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{
        getUserMedia(){return Promise.reject(new DOMException('Test denial','NotAllowedError'))}
      }});
    });
    const tap=async s=>page.locator(s).tap();
    const on=async s=>page.locator(s).waitFor({state:'visible'});
    const off=async s=>page.locator(s).waitFor({state:'hidden'});
    const close=async()=>{await tap('.close');await off('#sheet')};
    const scene=async name=>{
      await page.waitForFunction(id=>document.body.dataset.scene===id &&
        document.querySelector('#panorama').getAttribute('src')==='art/plates/'+id+'.webp',name);
      await settled(page);
    };
    await page.goto(base,{waitUntil:'load'});
    for(let i=0;i<4;i++){
      const name=themes[i];
      if(i){
        await tap('#scenes');await tap('.skinOption:nth-child('+(i+1)+')');
      }
      await scene(name);
      assert.equal(await page.locator('#sound').getAttribute('src'),'music/'+String(9+2*i).padStart(2,'0')+'.mp3');
      assert.equal(await page.locator('#list button').count(),4);
      for(const size of samples){
        await setSize(page,size);
        await geometry(page,size);
        if([320,390,844,1280].includes(size[0]))await screenshot(page,name+'-'+size[0]);
      }
    }
    console.log(family, samples.length*themes.length,'scene/size checks',JSON.stringify(errors.slice(0,10)));
    for(const size of [samples[0],samples[3],samples[6],samples[9]]){
      await setSize(page,size);
      for(const id of ['scenes','playlist','config','greet','photos','wish','fortune']){
        await tap('#'+id);await on('#sheet');
        if(id==='photos')await on('#choosePhotos');
        assert(await page.locator('#sheet').evaluate(el=>el.scrollWidth<=el.clientWidth+1),size[0]+' '+id+' cuts off content');
        if(size[0]===320&&id==='playlist')await screenshot(page,'small-player');
        await close();
      }
      await tap('#handControl');await on('#tryTouch');await tap('#tryTouch');await tap('#orbOpen');
      await tap('#orbPinch');await on('#postcard');
      await settled(page);await screenshot(page,'photo-'+size[0]);
      const card=await page.locator('#postcard').boundingBox();
      const dock=await page.locator('#handDock').boundingBox();
      assert(card.x>=0 && card.y>=0 && (card.y+card.height<=dock.y+1 || card.x+card.width<=dock.x+1),'photo covers controls '+size[0]);
      await tap('#photoBack');await tap('#orbFist');await tap('#orbitExit');
      await tap('#hide');await page.touchscreen.tap(Math.floor(size[0]/2),Math.floor(size[1]/2));await on('#scenes');
    }
    await setSize(page,samples[3]);
    await tap('#greet');
    await page.locator('#message').fill('愿你和想念的人，都能相遇');
    await page.locator('#message').press('Enter');await off('#sheet');
    assert((await page.locator('#greet').textContent()).includes('相遇'));
    await tap('#nextSong');
    assert.equal(await page.locator('#sound').getAttribute('src'),'music/16.mp3');
    await tap('#config');await tap('#handHelp');await on('#handPanel');await tap('#handDemo');await on('#touchDeck');await tap('#orbitExit');
    assert(!requests.some(url=>url.includes('/hand/')),'hand detector should load only once camera is available');
    await tap('#config');await tap('.guideLink');await on('.intro');
    assert.equal(await page.locator('nav a').count(),4);
    await page.waitForLoadState('load');
    await page.evaluate(async()=>{await Promise.all([...document.images].map(el=>el.decode()));});
    await settled(page);
    await screenshot(page,'guide',true);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await tap('nav a[href="./#christmas"]');await scene('christmas');
    assert(await page.locator('.holidayScript').isVisible());
    assert(!requests.some(url=>url.startsWith('http') && new URL(url).origin!==start.origin),'external request');
    // Test the keyboard viewport contract without opening a real keyboard.
    const form=await browser.newPage({viewport:{width:375,height:667},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
    await form.addInitScript(()=>{
      const vv=new EventTarget();
      Object.assign(vv,{offsetTop:0,scale:1,height:667});
      Object.defineProperty(window,'visualViewport',{value:vv,configurable:true});
      Object.defineProperty(HTMLMediaElement.prototype,'volume',{get(){return 1},set(){},configurable:true});
    });
    await form.goto(base);
    await form.locator('#playlist').tap();
    assert(await form.locator('#deviceVolume').isVisible() && !await form.locator('#volume').isVisible());
    await form.locator('.close').tap();
    await form.locator('#wish').tap();
    await form.locator('#words').tap();
    await form.evaluate(()=>{
      Object.assign(visualViewport,{height:287,offsetTop:40});
      visualViewport.dispatchEvent(new Event('resize'));
    });
    await settled(form);
    const input=await form.locator('#words').boundingBox();
    const submit=await form.locator('#wishform .primary').boundingBox();
    assert(input.y>=40 && submit.y+submit.height<327,'keyboard would obscure the form');
    await form.close();
    if(errors.length)throw new Error(JSON.stringify(errors.slice(0,20)));
    console.log(family,'passed: touch, camera fallback, scene navigation, orientation, music, dialogs and guide');
  } finally {await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
