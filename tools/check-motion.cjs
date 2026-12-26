'use strict';
// Camera-free regression test for all four models, independent of a GPU.
// Only the drawing targets are stubbed. Vertices and timelines are production code.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict');
const node=()=>({style:{},hidden:false});
const prefs={motion:false};
const frames=Array.from({length:4},node);
let model,view,visits=0;
const window={
  createDuskCloud:()=>({load(m){model=m;},draw(c,v){view=v;visits++;}}),
  createTrimmings:()=>((c,v,m)=>m.decor.map(o=>{
    const p=v.project(o.x,o.y,o.z);
    return {x:p.x,y:p.y,d:p.p*v.s*o.r,alpha:1,o};
  }))
};
const context=vm.createContext({window,document:{getElementById:node}});
const root=path.resolve(__dirname,'..');
const docs=fs.existsSync(path.join(root,'index.html'))?root:path.join(root,'docs');
for(const file of ['sculpt.js','points.js']){
  vm.runInContext(fs.readFileSync(path.join(docs,file),'utf8'),context,{filename:file});
}
const world=window.createPointWorld(frames,prefs,()=>{});
const sizes=[[1080,630],[390,844]];
for(const kind of ['christmas','plum','river','aurora']){
  world.start(kind);
  assert.equal(model.kind,kind);
  const a=model.vertices;
  assert.equal(a.length%12,0);assert(a.every(Number.isFinite));
  assert.deepEqual(a,window.nightSculpture(kind).vertices);
  let move=0,anchor=0;
  for(let i=0;i<a.length;i+=12){
    assert(a[i+3]>0&&a[i+11]>=0&&a[i+11]<=1);
    assert(Math.hypot(a[i+8],a[i+9],a[i+10])<1.11);
    if(a[i+7]===1||a[i+7]===3)anchor++;else move++;
  }
  assert(move>40000&&anchor>0&&move>anchor);
  if(model.fir){
    assert(model.cord.length>900);
    for(const type of ['gift','ball'])assert(model.decor.some(x=>x.type===type));
  }
  for(const [w,h] of sizes){
    const portrait=h>w,ph=portrait?h*.52:h*.92,pw=ph*2;
    const rect={x:(portrait?.5:.71)*w-model.anchor[0]*pw,y:portrait?.31*h:0,w:pw,h:ph};
    world.fit(w*.55,h*.53,w*.48,h*.45);
    function frame(dt=1/60){
      const before=visits;
      world.draw(null,dt,kind,rect,w,h,portrait,0,Infinity);
      assert.equal(before+1,visits);
      for(const key of ['f','items','boxes'])assert(view[key]>=0&&view[key]<=1);
      for(const el of frames)assert(!/NaN|Infinity/.test(el.style.transform));
      return view.f;
    }
    world.enabled(true);world.mode(false,false);prefs.motion=false;
    frame();assert(world.hit(view.x,view.y));
    if(model.fir)assert.equal(world.target(view.x,view.y-view.s),'star');
    const angle=view.a;
    world.turn(.84);for(let i=0;i<18;i++)frame();
    assert(view.a>angle+.68);
    world.turn(-.84);for(let i=0;i<18;i++)frame();
    assert(Math.abs(view.a-angle)<.08);
    world.mode(true,false);
    for(let i=0;i<7;i++)frame();
    const partial=view.f;
    assert(partial>.1&&partial<.93);
    world.mode(false,false);assert(frame()<partial&&view.f>partial*.74);
    const back=view.f;
    world.mode(true,false);assert(frame()>back&&view.f<.87);
    for(let i=0;i<75;i++)frame();
    assert.equal(view.f,1);assert.equal(view.boxes,1);
    for(let i=0;i<4;i++)assert(world.card(i)&&!frames[i].hidden);
    world.mode(true,true);frame();assert(frames.every(f=>f.hidden));
    world.mode(true,false);frame();assert(frames.every(f=>!f.hidden));
    world.mode(false,false);
    for(let i=0;i<36;i++)frame();
    assert(view.f<.023&&view.boxes<.07);
    prefs.motion=true;world.mode(true,false);frame();assert.equal(view.f,1);
    const frozen=view.a;frame();assert.equal(view.a,frozen);
    world.mode(false,false);frame();assert.equal(view.f,0);
    // Sweep a full circle. Every visible card needs room for its rotated corners.
    for(let i=0;i<72;i++){
      world.turn(Math.PI/36);frame();
      frames.forEach((el,k)=>{
        if(el.hidden)return;
        const card=world.card(k);
        assert(card.x-card.d*.6>=0&&card.x+card.d*.6<=w,kind+' frame outside viewport');
      });
    }
  }
  console.log(kind,move+' 可动点',anchor+' 固定点',model.decor.length+' 件装饰');
}
console.log('横竖屏、相框、双向旋转、聚散中途折返和减少动效均通过');
