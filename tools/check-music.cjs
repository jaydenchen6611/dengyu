'use strict';
// Run the shipped app against a minimal media element. No device, microphone,
// user storage, actual clock, or network access is needed.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const docs=fs.existsSync(path.join(root,'index.html'))?root:path.join(root,'docs');
const code=fs.readFileSync(path.join(docs,'app.js'),'utf8');
const albums=[
  ['plum','梅花三弄',9,10,1,5],
  ['christmas','铃儿响叮当',11,12,4,2],
  ['river','紫竹调',13,14,7,3],
  ['aurora','友谊地久天长',15,16,6,8]
];
function setup(initial,{block=false,hidden=false}={}){
  const nodes=new Map(),handlers={};
  let swipe,now=Date.now(),tick,plays=0;
  const node=()=>({
    hidden:true,style:{},dataset:{},firstChild:{},lastChild:{},children:[],
    classList:{add(){},toggle(){},remove(){}},querySelector:()=>node(),
    addEventListener(type,fn){this[type]=fn;},
    getAttribute(k){return this[k];},setAttribute(k,v){this[k]=v;},
    set textContent(s){this.value=s;this.children=[];},get textContent(){return this.value||'';},
    appendChild(item){this.children.push(item);}
  });
  const $=key=>{
    if(!nodes.has(key))nodes.set(key,node());
    return nodes.get(key);
  };
  const audio=$('#sound');
  Object.assign(audio,{
    paused:true,ended:false,
    play(){
      if(block && ++plays===1)return Promise.reject({name:'NotAllowedError'});
      this.paused=false;this.ended=false;this.onplay();
      return Promise.resolve();
    },
    pause(){this.paused=true;this.onpause();}
  });
  const listen=(name,fn)=>(handlers[name]??=[]).push(fn);
  const emit=(event)=>[...handlers[event]].forEach(fn=>fn({isTrusted:true,type:event,target:{closest:()=>false}}));
  const document={
    documentElement:node(),body:node(),hidden,createElement:node,querySelector:$,
    querySelectorAll(q){
      if(q==='#list button')return $('#list').children;
      if(q==='#count span'||q==='.handGuide div span')return [node(),node(),node(),node()];
      return [];
    },
    addEventListener:listen,removeEventListener(type,fn){handlers[type]=handlers[type].filter(v=>v!==fn);}
  };
  const location={hash:'#'+initial,replace(h){this.hash=h;}};
  const window={
    addEventListener:listen,createOrbit:()=>({}),createSceneAlbum:()=>({}),createSceneCamera:()=>({}),
    lanternScene(options){swipe=options.swipe;return {load(){},refresh(){}};}
  };
  // v8 stored one track across three scenes and a separate Christmas index.
  const legacy={scene:'river',track:7,holidayTrack:4,volume:31,loop:false};
  vm.runInNewContext(code,{window,document,location,matchMedia:()=>({matches:false}),
    Date:class extends Date{static now(){return now;}},
    localStorage:{getItem:()=>JSON.stringify(legacy),setItem(){}},
    setInterval:fn=>tick=fn,setTimeout(){},clearTimeout(){}});
  return {$,audio,swipe,emit,document,
    change(id){location.hash='#'+id;emit('hashchange');},
    sleep(){ $('#sleep').onchange({target:{value:'1'}});now+=61000;tick(); }
  };
}
function verify(player,index,pos=0,paused=false){
  const {audio,$}=player;
  const [id,name,...ids]=albums[index];
  const file='music/'+String(ids[pos]).padStart(2,'0')+'.mp3';
  assert.equal(audio.src,file,id);
  assert(fs.statSync(path.join(docs,file)).size>10000);
  assert.equal(audio.paused,paused);
  assert.equal(audio.volume,.31);
  assert.equal($('#list').children.length,ids.length);
  assert.equal($('#list').children[pos]['aria-pressed'],'true');
  assert($('#list').children[pos].innerHTML.includes($('.track b').textContent));
  if(pos===0)assert.equal($('.track b').textContent,name);
  assert($('.cover').style.backgroundImage.includes(id+'.webp'));
}
async function test(){
  assert.equal(new Set(albums.flatMap(a=>a.slice(2))).size,16);
  for(const [i,[id]] of albums.entries()){
    const p=setup(id);
    verify(p,i);
    p.$('#prev').click();verify(p,i,3);
    p.$('#nextSong').click();verify(p,i);
    for(let k=1;k<=4;k++){
      p.audio.ended=true;p.audio.paused=true;p.audio.onended();
      verify(p,i,k%4);
    }
    p.$('#list').children[2].onclick();verify(p,i,2);
    p.$('#playMode').click();assert(p.audio.loop);
    p.swipe('scene',1);verify(p,(i+1)%4);assert(p.audio.loop);
    p.audio.onended();verify(p,(i+1)%4); // no advance on a stale event
    p.change(id);verify(p,i);
    p.$('#toggle').click();p.swipe('track',-1);verify(p,i,3,true);
    p.swipe('scene',-1);verify(p,(i+3)%4,0,true);
    p.emit('click');verify(p,(i+3)%4,0,true);
    p.$('#panelToggle').click();p.sleep();p.change(id);verify(p,i,0,true);
  }
  const denied=setup('plum',{block:true});
  await Promise.resolve();denied.change('christmas');verify(denied,1,0,true);
  denied.emit('click');verify(denied,1);
  const background=setup('river',{hidden:true});
  verify(background,2,0,true);background.document.hidden=false;
  background.emit('visibilitychange');verify(background,2);
  console.log('四景各四首，入口、旧偏好、前后曲、顺序与单曲循环、滑动、切景、暂停、定时、自动播放受限及后台首开通过。');
}
test().catch(error=>{console.error(error);process.exitCode=1;});
