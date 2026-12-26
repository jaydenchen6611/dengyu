'use strict';
/* The painted panorama is the far plane. Light, snowfall, launches and lanterns
   are projected independently, so changing depth never stretches the picture. */
window.lanternScene = function({prefs,toast,isClear,reveal,blessing,gift,swipe,hide}) {
  const get=id=>document.getElementById(id);
  const air=get('air'),ctx=air.getContext('2d',{alpha:true}),img=get('panorama');
  const PI=Math.PI, TAU=2*PI, rand=(lo,hi)=>lo+(hi-lo)*Math.random();
  const clamp=(x,lo,hi)=>Math.min(hi,Math.max(lo,x));
  const mix=(a,b,p)=>a+(b-a)*p;
  const art={
    plum:{base:1797,h:875,sky:'#07142e',water:.871,center:.698},
    christmas:{base:1795,h:876,sky:'#031533',water:.878,center:1252/1795},
    river:{base:1816,h:866,sky:'#100c22',water:.743,center:.72,
      lamps:[[952,508,17],[1004,481,17],[1030,467,18],[1069,444,18],[1129,433,17],
        [1198,427,17],[1254,439,17],[1314,452,18],[1368,473,18],[1425,499,18],[1288,622,21]]},
    aurora:{base:1817,h:866,sky:'#020c24',water:.801,center:.69}
  };
  const colors=['#ffc065','#ff6e54','#ffd994','#ff9172','#ffe7b8','#a3dcff'];
  function sprite(draw,n=96) {
    const texture=document.createElement('canvas');
    texture.width=texture.height=n;
    const brush=texture.getContext('2d');
    brush.translate(n/2,n/2);brush.scale(n/2,n/2);
    draw(brush);return texture;
  }
  const lights=new Map();
  function glow(color) {
    if(lights.has(color))return lights.get(color);
    const t=sprite(g=>{
      const gradient=g.createRadialGradient(0,0,0,0,0,1);
      ['ff','ab','4e','17','00'].forEach((a,i)=>gradient.addColorStop([0,.12,.29,.62,1][i],color+a));
      g.fillStyle=gradient;g.fillRect(-1,-1,2,2);
    });
    lights.set(color,t);return t;
  }
  const snow=sprite(g=>{
    g.fillStyle='#e3f3ff';g.beginPath();g.arc(0,0,.47,0,TAU);g.fill();
    const grad=g.createRadialGradient(0,0,.32,0,0,1);
    grad.addColorStop(0,'#fbfeffb0');grad.addColorStop(1,'#ffffff00');g.fillStyle=grad;g.fillRect(-1,-1,2,2);
  },32);
  const petal=sprite(g=>{
    const grad=g.createLinearGradient(-.5,-.5,.5,.6);
    grad.addColorStop(0,'#ffb8ac');grad.addColorStop(.55,'#ff4b5a');grad.addColorStop(1,'#ae142d');
    g.fillStyle=grad;g.beginPath();g.moveTo(-.78,-.18);
    g.bezierCurveTo(-.92,-.77,.21,-.98,.95,.23);
    g.bezierCurveTo(.19,.64,-.88,.67,-.78,-.18);g.fill();
  },48);
  function stamp(texture,x,y,r,alpha) {
    if(r<=0||alpha<=.004||x<-r||x>w+r||y<-r||y>h+r)return;
    ctx.globalAlpha=Math.min(1,alpha);
    ctx.drawImage(texture,x-r,y-r,2*r,2*r);
  }
  function line(x,y,x1,y1,width,color,opacity){
    ctx.strokeStyle=color;ctx.globalAlpha=clamp(opacity,0,1);ctx.lineWidth=width;
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x1,y1);ctx.stroke();
  }
  let scene='plum',meta=art.plum,w=1,h=1,portrait=false,scale=1;
  let rect={x:0,y:0,w:1,h:1},bounds,zoom=1,tx=0,ty=0;
  let frame=0,last=0,t=0,quietFrames=0;
  const world=(x,y)=>[rect.x+x*rect.w,rect.y+y*rect.h];
  const snowflakes=[],petals=[],bulbs=[],ripples=[],ribbons=[],launches=[],sparks=[],flashes=[],wishes=[],blessings=[];
  const pointers=new Map();
  // Gesture effects share the panorama projection, main canvas and render clock.
  let layer=null;
  function setLayer(next){
    cancelTouches();
    layer=next;
    refresh();
  }
  function projection() {
    const pw=bounds.w*zoom,ph=bounds.h*zoom;
    tx=clamp(tx,w-pw,0);ty=clamp(ty,Math.min(h-ph,0),Math.max(0,bounds.y));
    rect={x:tx,y:ty,w:pw,h:ph};
    Object.assign(img.style,{width:pw+'px',height:ph+'px',left:rect.x+'px',top:rect.y+'px'});
    get('resetView').hidden=zoom<=1.006;
    const winter=scene==='christmas';
    const mask=winter?(portrait?'linear-gradient(transparent,#000 9%,#000 92%,transparent)':
      bounds.y>1?'linear-gradient(transparent,#000 8%,#000 89%,transparent)':'linear-gradient(#000 89%,transparent)'):portrait?'linear-gradient(transparent,#000 16%,#000 92%,transparent)':
      bounds.h<h-1?'linear-gradient(transparent,#000 9%,#000 91%,transparent)':'none';
    img.style.webkitMaskImage=mask;img.style.maskImage=mask;
  }
  function reset() {
    zoom=1;tx=bounds.x;ty=bounds.y;
    projection();refresh();
  }
  function size() {
    w=Math.max(1,air.clientWidth);h=Math.max(1,air.clientHeight);
    portrait=matchMedia('(max-aspect-ratio: 1.15999/1)').matches;
    const pixelRatio=Math.min(devicePixelRatio||1,1.65,Math.sqrt(2300000/(w*h)));
    air.width=Math.ceil(w*pixelRatio);air.height=Math.ceil(h*pixelRatio);
    ctx.setTransform(pixelRatio,0,0,pixelRatio,0,0);ctx.lineCap='round';
    scale=clamp(Math.min(w/(portrait?500:1300),h/700),.67,1.6);
    let pw,ph,x,y;
    if(portrait){
      // Each painting has a different crown and ground line. Reserve the actual
      // controls first, including display cutouts and multi-line greetings.
      const top=get('inscription').getBoundingClientRect().bottom+(scene==='plum'?19:9);
      const foot=document.querySelector('footer').getBoundingClientRect().top-4;
      const [crown,ground,center]={plum:[.03,.847,.48],christmas:[.023,.955,.49],
        aurora:[.025,.812,.5],river:[.045,.81,.5]}[scene];
      const room=Math.max(100,foot-top);
      ph=Math.min(h*.635,room/(ground-crown));
      pw=Math.max(w,ph*meta.base/meta.h);
      x=clamp(w*center-pw*meta.center,w-pw,0);
      y=foot-ph*ground-(room-ph*(ground-crown))*.33;
    }else if(scene==='christmas'){
      const headroom=h<=480?.86:.921;
      pw=Math.max(w,Math.min(h*headroom*meta.base/meta.h,w*1.22));
      ph=Math.min(h*headroom,pw*meta.h/meta.base);
      x=(w-pw)*.63;y=(h*headroom-ph)*.49;
      if(h<=540)ph=Math.min(ph,document.querySelector('footer').getBoundingClientRect().top-y);
    }else{
      pw=Math.max(w,Math.min(h*meta.base/meta.h,w*1.24));
      ph=pw*meta.h/meta.base;
      x=(w-pw)*.52;y=(h-ph)*(ph>h?.29:.45);
      if(h<=540){
        const foot=document.querySelector('footer').getBoundingClientRect().top;
        ph=Math.min(ph,foot/(scene==='plum'?.85:.83));
        y=Math.max(0,Math.min(y,foot-ph*.84));
      }
    }
    bounds={x,y,w:pw,h:ph};reset();
  }
  function zoomBy(factor,x,y) {
    const before=zoom;
    zoom=clamp(zoom*factor,1,2.8);
    if(zoom<=1.006){reset();return;}
    tx=x-(x-tx)*zoom/before;ty=y-(y-ty)*zoom/before;
    projection();refresh();
  }
  function resetEffects(){
    for(const a of [snowflakes,petals,bulbs,ripples,ribbons,launches,sparks,flashes,wishes,blessings])a.length=0;
    for(let i=0;i<152;i++) snowflakes.push({x:Math.random(),y:Math.random(),z:rand(.14,1),q:rand(0,TAU)});
    for(let i=0;i<16;i++) petals.push({x:rand(.29,1.1),y:Math.random(),z:rand(.3,1.1),q:rand(0,TAU)});
    for(const [x,y,r] of meta.lamps||[])bulbs.push({x:x/meta.base,y:y/meta.h,r:r/meta.base,q:rand(0,TAU),hit:-100});
    for(let i=0;i<55;i++)ripples.push({x:Math.random(),y:Math.random(),q:rand(0,TAU)});
    finale=-100;litAt=-20;
  }
  let loadID=0;
  function load(name,onReady) {
    cancelTouches();
    const ticket=++loadID;
    function commit() {
      if(ticket!==loadID)return;
      scene=name;meta=art[scene];
      if(onReady)onReady();
      img.src='art/plates/'+scene+'.webp';
      get('scenery').style.background=meta.sky;
      last=0;resetEffects();size();
    }
    if(name==='plum' && img.getAttribute('src')==='art/plates/plum.webp'){commit();return;}
    const incoming=new Image();
    incoming.onload=commit;
    incoming.onerror=()=>{if(ticket===loadID)toast('场景图片加载失败，请切换场景或刷新页面')};
    incoming.src='art/plates/'+name+'.webp';
  }
  function atmosphere(dt) {
    ctx.globalCompositeOperation='lighter';
    for(const p of bulbs){
      const [x,y]=world(p.x,p.y);
      const radius=rect.w*p.r, pulse=Math.sin(t*1.7+p.q);
      const power=Math.max(0,1-(t-p.hit)/1.7);
      stamp(glow(scene==='aurora'?'#ffe5ac':'#ff6627'),x,y,radius*(2.15+power*2),.15+.05*pulse+power*.47);
      stamp(glow('#fff3c1'),x,y+radius*.11,radius*.83,.1+.09*pulse);
    }
    if(scene==='christmas')starLights();
    if(prefs.motion){finale=-100;ctx.globalCompositeOperation='source-over';return;}
    if(scene!=='christmas')for(const p of ripples){
      const phase=p.q+Math.sin(t*.6+p.x*30);
      const [x,y]=world(p.x+.004*Math.sin(phase),mix(meta.water,1,p.y));
      const a=.17*Math.pow((1+Math.cos(t*1.45+phase*4))*.5,3);
      const len=(3+17*p.y)*scale;
      line(x,y,x+len,y,.5+1.15*p.y,scene==='aurora'?'#aff7ff':'#ffbc64',a);
    }
    ctx.globalCompositeOperation='source-over';
    if(prefs.snow) {
      const limit=Math.min(snowflakes.length,Math.round(w*h/6500)+32);
      for(let j=0;j<limit;j++){
        const p=snowflakes[j];
        p.x+=dt*(Math.sin(t*.61+p.q)*11-6)*(p.z+.36)/w;
        p.y+=dt*(.012+.038*p.z);
        if(p.y>1.02){p.y=-.02;p.x=Math.random();}
        if(p.x<-.01)p.x=1.01;
        const x=p.x*w,y=p.y*h;
        stamp(snow,x,y,scale*(1.08+2.9*p.z*p.z),(.29+.52*p.z)*(.72+.25*Math.sin(p.q+t)));
      }
    }
    if(scene==='plum')for(const p of petals){
      p.x-=dt*(.012+.007*Math.sin(p.q+t))*p.z;
      p.y+=dt*(.031+.033*p.z);
      if(p.y>1.02||p.x<0){p.y=.04;p.x=rand(.45,1.28)}
      const x=p.x*w+Math.sin(t*1.25+p.q)*13*p.z,y=p.y*h;
      if(x>w+12)continue;
      ctx.save();ctx.translate(x,y);ctx.rotate(p.q+Math.sin(p.q+t)*1.3);
      ctx.scale(1,.23+.72*Math.abs(Math.cos(p.q+1.8*t)));
      stamp(petal,0,0,scale*(1+6.5*p.z),.23+.65*p.z);ctx.restore();
    }
  }

  // A drag creates a short trail of embers with depth and inertia.
  function trail(x,y,count=5) {
    if(prefs.motion)return;
    for(let i=0;i<count && ribbons.length<165;i++){
      ribbons.push({x,y,vx:rand(-65,65),vy:rand(-48,24),life:rand(.34,1.12),age:0,r:rand(1.8,6)});
    }
  }
  function fire(x,y,delay=0,strength=1) {
    if(launches.length>10||sparks.length>1100)return;
    const color=colors[Math.floor(Math.random()*colors.length)];
    if(prefs.motion){explode(x,y,color,strength);return;}
    const y0=clamp(world(0,meta.water)[1],h*.7,h*.96);
    const s=clamp(Math.abs(y0-y)/h,.17,.87);
    launches.push({x0:x+rand(-.12,.12)*w,y0,x,y,color,age:-delay,d:.32+s*.57,strength});
    refresh();
  }
  function explode(x,y,color,strength){
    if(flashes.length>10)return;
    flashes.push({x,y,color,age:0});
    const count=prefs.motion?26:Math.round(117*strength);
    const speed=Math.min(w,h)*.29*strength;
    const spiral=2.3999632297,offset=rand(0,TAU);
    for(let i=0;i<count&&sparks.length<1250;i++){
      const z=1-2*(i+.5)/count;
      const az=offset+i*spiral,r=Math.sqrt(1-z*z);
      const v=speed*(i%4===0?.59:1)*rand(.86,1.13);
      const tone=i%6===0?'#ffeac0':i%4===0?'#ffa638':color;
      sparks.push({x,y,age:0,vx:r*Math.cos(az)*v,vy:r*Math.sin(az)*v,vz:v*z,
        life:rand(1.12,2.31),color:tone,width:rand(.72,1.85)*scale,phase:rand(0,TAU)});
    }
    refresh();
  }
  // A short, touch-triggered light show after the last shells. Each pin
  // follows an arc into the four figures and then drifts down into the lake.
  let finale=-100;
  const constellation=[];
  function prepareYear(){
    const texture=document.createElement('canvas');
    texture.width=392;texture.height=144;
    const c=texture.getContext('2d',{willReadFrequently:true});
    c.textAlign='center';c.fillStyle='white';
    c.font='bold 143px Georgia,serif';
    c.fillText('2027',196,118);
    const data=c.getImageData(0,0,392,144).data;
    for(let y=3;y<144;y+=5)for(let x=3;x<392;x+=5){
      if(data[(392*y+x)*4+3]>92)constellation.push({
        x:(x-196)/298,y:(y-70)/298,az:rand(0,TAU),depth:rand(.56,1.2),speed:rand(.64,1.24)
      });
    }
  }
  function drawYear(){
    const age=t-finale-2.48;
    if(age<0||age>4.8||prefs.motion)return;
    if(!constellation.length)prepareYear();
    const cx=portrait?w*.5:w*.645,cy=h*(portrait?.54:.345);
    const size=portrait?Math.min(w*.8,h*.39):Math.min(w*.405,h*.68);
    const a=clamp(age*1.36,0,1)*clamp((4.8-age)*.76,0,1);
    ctx.save();ctx.translate(cx,cy);
    ctx.scale(1,.46);
    const halo=ctx.createRadialGradient(0,0,0,0,0,size*.83);
    halo.addColorStop(0,'#040919');halo.addColorStop(.5,'#070e20db');halo.addColorStop(1,'#070e2000');
    ctx.globalAlpha=a*.81;ctx.fillStyle=halo;ctx.fillRect(-size,-size,2*size,2*size);
    ctx.restore();ctx.globalCompositeOperation='lighter';
    const radius=size*.009;
    for(const p of constellation){
      const fly=Math.pow(1-clamp(age*.89*p.speed,0,1),3);
      const fall=Math.pow(Math.max(0,age-3.1),2)*p.speed;
      const x=cx+(p.x+fly*Math.sin(p.az+age)*p.depth+.068*fall*Math.cos(p.az))*size;
      const y=cy+(p.y+.57*fly*Math.cos(p.az+age)*p.depth+.082*fall)*size;
      const k=(.81+.19*Math.cos(age*5+p.az*3))*a;
      stamp(glow('#ff9e46'),x,y,radius*2.36,k*.83);
      stamp(glow('#fff6ca'),x,y,radius*1.18,k);
      stamp(snow,x,y,radius*.62,k);
    }
    ctx.globalCompositeOperation='source-over';
  }
  // The conical light ribbon is drawn in depth around the painted boughs.
  // A second pulse moves down the tree after the star has lit up.
  let litAt=-20;
  const starSprite=sprite(g=>{
    const paint=g.createLinearGradient(-.6,-1,.4,.8);
    paint.addColorStop(0,'#fffbd6');paint.addColorStop(.55,'#ffc84e');paint.addColorStop(1,'#ff9821');
    g.fillStyle=paint;g.strokeStyle='#fff1aa';g.lineWidth=.055;g.lineJoin='round';
    g.beginPath();
    for(let i=0;i<10;i++){
      const a=i*PI/5-PI/2,r=i%2?.44:.93;
      g.lineTo(Math.cos(a)*r,Math.sin(a)*r);
    }
    g.closePath();g.fill();g.stroke();
    for(let i=0;i<5;i++){
      const a=i*TAU/5-PI/2;
      g.beginPath();g.moveTo(0,0);g.lineTo(.88*Math.cos(a),.88*Math.sin(a));
      g.strokeStyle='#fff7ca';g.lineWidth=.029;g.stroke();
    }
  },160);
  function sparkle(x,y,r,alpha) {
    stamp(glow('#ffbc52'),x,y,r*2,alpha*.72);
    stamp(glow('#fffedf'),x,y,r*.71,alpha);
    for(let i=0;i<4;i++){
      const dx=i%2?0:i===0?r:-r,dy=i%2?i===1?r:-r:0;
      line(x,y,x+dx*.8,y+dy,r*.056+.35,'#fff7d2',alpha*.78);
    }
  }
  function starLights(){
    const age=t-litAt;
    const [sx,sy]=world(meta.center,82/meta.h);
    const unit=rect.h/876;
    const crown=Math.max(0,1-Math.abs(age-2.15)/1.2);
    stamp(glow('#ffbc50'),sx,sy,unit*(93+96*crown),.31+.07*Math.sin(t*1.8)+crown*.28);
    if(prefs.motion){
      if(age<2.6)sparkle(sx,sy,59*unit,Math.min(1,2.6-age));
      return;
    }
    const finish=clamp((5.1-age)*.64,0,1);
    if(finish<=0)return;
    if(crown>.001){
      sparkle(sx,sy,(32+67*crown)*unit,crown);
      for(let i=0;i<26;i++){
        const a=i/26*TAU+.1*age;
        const len=(.7+.29*Math.sin(i*7.1))*122*unit*crown;
        line(sx+Math.cos(a)*len*.24,sy+Math.sin(a)*len*.24,sx+Math.cos(a)*len,sy+Math.sin(a)*len,unit*1.3,'#ffe990',.77*crown);
      }
    }
    if(age>2.02){
      for(let i=0;i<78;i++){
        const a=i*2.39996;
        const elapsed=age-2.02-.44*(i%7)/7;
        if(elapsed<0)continue;
        const reach=rect.h*.24*(1-Math.exp(-elapsed*1.57))*(.72+.37*Math.cos(i*5.86));
        const x=sx+Math.cos(a)*reach;
        const y=sy+Math.sin(a)*reach*.46+rect.h*(.06*elapsed*elapsed-.026*elapsed);
        const opacity=finish*(.65+.35*Math.sin(4*elapsed+i));
        sparkle(x,y,unit*(4+3*Math.sin(i*.73)),opacity);
      }
    }
  }
  function glowTree(){
    litAt=t;
    if(prefs.motion)toast('星光亮起，圣诞快乐');
    refresh();
  }
  function wishStar(p,u) {
    const [sx,sy]=world(meta.center,82/meta.h);
    const destX=clamp(sx,42,w-42),destY=clamp(sy,48,h*.57);
    const path=v=>{
      const ease=v*v*(3-2*v);
      return [mix(w*(portrait?.25:.435),destX,ease)+Math.sin(v*TAU)*w*.066,
              mix(h*.694,destY,ease)];
    };
    const f=clamp((u-.19)/.54,0,1);
    const [x,y]=prefs.motion?[w*(portrait?.5:.55),h*.54]:path(f);
    const a=clamp(Math.min(u*17,(1-u)*6),0,1);
    const r=clamp(34*scale,18,44);
    ctx.globalCompositeOperation='lighter';
    if(!prefs.motion && f>0)for(let j=0;j<28;j++){
      const [dx,dy]=path(Math.max(0,f-j*.007));
      const fall=1-j/28;
      stamp(glow('#ffc462'),dx+Math.sin(t*12+j)*5,dy+(t%1)*.2,r*fall*.58,fall*.6*a);
    }
    stamp(glow('#ffb732'),x,y,r*2.7,a*.7);
    ctx.globalCompositeOperation='source-over';
    stamp(starSprite,x,y,r,a);
    wordsAt(p.words,x,y+r+22,a,clamp(23*scale,16,30));
    if(f===1&&!p.arrived&&!prefs.motion){p.arrived=true;glowTree();}
  }
  function show() {
    if(scene==='christmas'){glowTree();return;}
    const r=portrait?.55:.31;
    fire(w*rand(.41,.53),h*r,0,1.17);
    if(!prefs.motion){
      finale=t;
      fire(w*.79,h*(r+.06),.37,1);fire(w*.63,h*(r-.085),.89,1.33);
      fire(w*.29,h*(portrait?.62:.205),1.46,.66);fire(w*.86,h*(r+.01),1.75,.97);
    }
  }
  function drawFire(dt) {
    ctx.globalCompositeOperation='lighter';
    for(let i=ribbons.length-1;i>=0;i--){
      const a=ribbons[i];a.age+=dt;
      if(a.age>=a.life){ribbons.splice(i,1);continue;}
      a.vy+=dt*59;a.x+=dt*a.vx;a.y+=dt*a.vy;
      stamp(glow('#ffcd68'),a.x,a.y,a.r*scale,1-a.age/a.life);
    }
    for(let i=launches.length-1;i>=0;i--){
      const a=launches[i];a.age+=dt;
      if(a.age<0)continue;
      if(a.age>=a.d){explode(a.x,a.y,a.color,a.strength);launches.splice(i,1);continue;}
      const pos=p=>[mix(a.x0,a.x,p)+Math.sin(p*PI)*.015*w,mix(a.y0,a.y,1-Math.pow(1-p,1.65))];
      const p=a.age/a.d;
      for(let j=0;j<12;j++){
        const f=Math.max(0,p-.016*j);
        line(...pos(f),...pos(Math.max(0,f-.016)),1.9*scale,'#ffd385',Math.pow(1-j/12,2));
      }
      const [x,y]=pos(p);
      stamp(glow('#ffe497'),x,y,11*scale,.9);
      trail(x,y,1);
    }
    for(let i=flashes.length-1;i>=0;i--){
      const a=flashes[i];a.age+=dt;
      if(a.age>1.95){flashes.splice(i,1);continue;}
      stamp(glow(a.color),a.x,a.y,Math.min(w,h)*.31,(prefs.motion?.08:.42)*Math.exp(-a.age*2.55));
      if(!prefs.motion)stamp(glow('#ffefbe'),a.x,a.y,scale*78,.9*Math.exp(-a.age*12));
      const base=world(0,meta.water)[1];
      if(scene!=='christmas'&&base<h)for(let j=0;j<26;j++){
        const y=mix(base,h,j/26),x=a.x+Math.sin(j*72+t)*13*scale,dx=(14+25*Math.sin(j*4.3+t*1.7))*scale;
        line(x-dx,y,x+dx,y,1.7*scale,a.color,.28*(1-a.age/1.95)*(1-j/32));
      }
    }
    for(let i=sparks.length-1;i>=0;i--){
      const a=sparks[i];a.age+=dt;
      if(a.age>a.life){sparks.splice(i,1);continue;}
      const u=prefs.motion?.54:a.age;
      const at=age=>{
        const dist=(1-Math.exp(-1.62*age))/1.62;
        const s=1/(1-a.vz*dist/Math.min(w,h));
        return [a.x+a.vx*dist*s,a.y+(a.vy*dist+.046*h*age*age)*s];
      };
      const [x,y]=at(u);
      const alpha=Math.min(1,2.25*(1-a.age/a.life))*(.82+.18*Math.cos(a.age*14+a.phase));
      line(x,y,...at(Math.max(0,u-.105)),a.width,a.color,.84*alpha);
      stamp(glow(a.color),x,y,3.9*a.width,alpha);
      if(i%3===0)stamp(glow('#fff1cd'),x,y,2.3*a.width,alpha);
    }
    ctx.globalCompositeOperation='source-over';
  }

  // Silk paper lantern with tapered ribs, an elliptical mouth and a swaying flame.
  function lantern(x,y,r,angle,phase) {
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.scale(r,r);
    const g=ctx.createRadialGradient(0,.57,.09,0,.22,1.46);
    g.addColorStop(0,'#fff8c3');g.addColorStop(.41,'#ffb041');g.addColorStop(.76,'#ee511a');g.addColorStop(1,'#9d2017');
    ctx.fillStyle=g;ctx.strokeStyle='#ffb24b';ctx.lineWidth=.018;
    ctx.beginPath();ctx.moveTo(-.55,.83);
    ctx.bezierCurveTo(-.77,.18,-.87,-.59,-.63,-.84);
    ctx.bezierCurveTo(-.36,-1.05,.36,-1.05,.63,-.84);
    ctx.bezierCurveTo(.87,-.59,.77,.18,.55,.83);
    ctx.closePath();ctx.fill();ctx.stroke();
    ctx.strokeStyle='#b4391c66';
    for(let a=0;a<7;a++){
      const dx=Math.cos(a*PI/6);
      ctx.beginPath();ctx.moveTo(dx*.55,.83);
      ctx.bezierCurveTo(dx*.75,.25,dx*.86,-.62,dx*.63,-.84-.13*(1-dx*dx));ctx.stroke();
    }
    ctx.beginPath();ctx.ellipse(0,.83,.55,.12,0,0,TAU);ctx.fillStyle='#c85112';ctx.fill();
    ctx.strokeStyle='#ffce66';ctx.lineWidth=.025;ctx.stroke();
    ctx.beginPath();ctx.ellipse(0,.79,.39,.092,0,0,TAU);ctx.fillStyle='#ffcf62';ctx.fill();
    ctx.beginPath();ctx.ellipse(.02*Math.sin(phase),.78,.102,.112+.02*Math.sin(phase),0,0,TAU);ctx.fillStyle='#fffee7';ctx.fill();
    ctx.restore();
  }
  function wish(words) {
    if(wishes.length>=4)wishes.shift();
    wishes.push({words,age:0,x:portrait?.5:.47,drift:rand(.045,.095)});refresh();
  }
  function wordsAt(txt,x,y,alpha,size) {
    ctx.save();ctx.globalAlpha=clamp(alpha,0,1);
    ctx.font='500 '+size+'px "Songti SC", "Noto Serif CJK SC", serif';
    ctx.shadowColor='#020517';ctx.shadowBlur=7;ctx.shadowOffsetY=2;
    ctx.fillStyle='#ffefc6';ctx.textAlign='center';
    const width=ctx.measureText(txt).width+18;
    const dx=clamp(x,width/2+4,w-width/2-4);
    ctx.strokeStyle='#200e18bd';ctx.lineWidth=3;ctx.lineJoin='round';
    ctx.strokeText(txt,dx,y,w-24);ctx.fillText(txt,dx,y,w-24);
    ctx.restore();
  }
  function floating(dt) {
    for(let i=wishes.length-1;i>=0;i--){
      const p=wishes[i];p.age+=dt;
      const u=p.age/(prefs.motion?4.8:10);
      if(u>1){wishes.splice(i,1);continue;}
      if(scene==='christmas'){wishStar(p,u);continue;}
      const x=w*(p.x+(prefs.motion?0:p.drift*u+.02*Math.sin(u*8)));
      const y=h*(prefs.motion?.54:(portrait?.675:.725)-.85*u);
      const r=(prefs.motion?42:mix(60,18,u))*scale;
      const a=clamp(Math.min(1,u*23,(1-u)*7),0,1);
      ctx.globalCompositeOperation='lighter';
      stamp(glow('#ff8731'),x,y,r*2.7,a*.59);
      ctx.globalCompositeOperation='source-over';ctx.globalAlpha=a;
      lantern(x,y,r,prefs.motion?0:.087*Math.cos(u*13),t*9);
      wordsAt(p.words,x,y+r*1.3+21,a,clamp(24*scale,17,32));
    }
    for(let i=blessings.length-1;i>=0;i--){
      const p=blessings[i];p.age+=dt;
      if(p.age>2.9){blessings.splice(i,1);continue;}
      const [x,y]=world(p.x,p.y);
      wordsAt(p.words,x,y+Math.min(p.r*rect.w*1.8+24,92)-(prefs.motion?0:p.age*8),Math.min(1,p.age*6,2.9-p.age),clamp(24*scale,19,36));
    }
  }
  function tap(x,y) {
    if(isClear()){reveal();return;}
    const picked=layer?.target?.(x,y);
    if(picked==='gift'){gift();return;}
    if(picked==='star'&&scene==='christmas'){glowTree();return;}
    if(picked){
      trail(x,y,35);
      if(blessings.length>=3)blessings.shift();
      blessings.push({x:(x-rect.x)/rect.w,y:(y-rect.y)/rect.h,r:.017,age:0,words:blessing()});
      refresh();return;
    }
    if(scene==='christmas'){
      const mx=(x-rect.x)*meta.base/rect.w,my=(y-rect.y)*meta.h/rect.h;
      if(Math.hypot((mx-1570)/.71,my-697)<105){
        if(blessings.length>=3)blessings.shift();
        blessings.push({x:1570/meta.base,y:495/meta.h,r:.015,age:0,words:'一起堆雪人吧'});refresh();return;
      }
    }
    for(const p of bulbs){
      const [lx,ly]=world(p.x,p.y);
      if(Math.hypot(lx-x,ly-y)<Math.max(26,rect.w*p.r*1.35)){
        p.hit=t;trail(lx,ly,35);
        if(blessings.length>=3)blessings.shift();
        blessings.push({...p,age:0,words:blessing()});refresh();return;
      }
    }
    if(y>h*.73)explode(x,y,colors[Math.floor(rand(0,colors.length))],.68);
    else {trail(x,y,12);fire(x,y);}
  }
  function pinch(){
    const [a,b]=Array.from(pointers.values());
    return Math.hypot(a.x-b.x,a.y-b.y);
  }
  // Only a quick, fairly straight stroke in the original view is a shortcut.
  // A pointer that took part in a pinch stays ineligible until it lifts.
  const slop=10, holdMs=600;
  function cancelTouches(){
    pointers.forEach(p=>clearTimeout(p.timer));
    if(layer)layer.release();
    pointers.clear();
  }
  function stroke(p,e) {
    if(!p.shortcut||zoom>1.006||!prefs.gestures)return false;
    const dx=e.clientX-p.sx,dy=e.clientY-p.sy,elapsed=e.timeStamp-p.start;
    const ax=Math.abs(dx),ay=Math.abs(dy),horizontal=ax>ay;
    const distance=Math.max(ax,ay);
    const threshold=horizontal?clamp(w*.11,55,106):clamp(h*.13,52,90);
    const length=p.length+Math.hypot(e.clientX-p.x,e.clientY-p.y);
    if(elapsed>550||distance<threshold||distance<elapsed*.23||
       distance<1.7*Math.min(ax,ay)||length>1.35*Math.hypot(dx,dy))return false;
    swipe(horizontal?'scene':'track',(horizontal?dx:dy)<0?1:-1);
    return true;
  }
  function press(e,photo){
    if(e.button!==0||pointers.size>=2||!get('shade').hidden)return;
    const model=!isClear()&&zoom<=1.006&&(!!photo||layer?.demo||layer?.hit?.(e.clientX,e.clientY));
    const p={model,photo,x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY,moved:false,
      start:e.timeStamp,length:0,shortcut:!model&&prefs.gestures&&zoom<=1.006,held:false};
    pointers.set(e.pointerId,p);
    try{air.setPointerCapture(e.pointerId);}catch{}
    if(pointers.size===2){
      if(layer)layer.release();
      pointers.forEach(item=>{clearTimeout(item.timer);item.shortcut=false;item.moved=true;});
    }else if((model||prefs.gestures)&&!isClear()){
      p.timer=setTimeout(()=>{
        if(pointers.get(e.pointerId)!==p||p.moved||document.hidden||!get('shade').hidden)return;
        p.held=true;
        if(model)layer.hold();else hide();
      },model?165:holdMs);
    }
  }
  air.addEventListener('pointerdown',e=>press(e,null));
  // Grabbing a moving frame must not interrupt a long press or a two-finger zoom.
  get('memories')?.addEventListener('pointerdown',e=>{
    const photo=e.target.closest('button');
    if(!photo)return;
    e.preventDefault();press(e,photo);
  });
  air.addEventListener('pointermove',e=>{
    const p=pointers.get(e.pointerId);if(!p||(p.held&&!p.model))return;
    const dx=e.clientX-p.x,dy=e.clientY-p.y;
    const distance=pointers.size===2?pinch():0;
    p.length+=Math.hypot(dx,dy);
    p.x=e.clientX;p.y=e.clientY;
    if(pointers.size===2){
      const [a,b]=Array.from(pointers.values());
      if(distance>1)zoomBy(pinch()/distance,(a.x+b.x)/2,(a.y+b.y)/2);
      return;
    }
    if(!p.moved){
      if(Math.hypot(p.x-p.sx,p.y-p.sy)<=slop)return;
      p.moved=true;
      clearTimeout(p.timer);
    }
    if(zoom>1.006){tx+=dx;ty+=dy;projection();refresh();return;}
    if(layer&&p.model)layer.turn(dx/w*6.4);
    if(!p.model)trail(p.x,p.y);refresh();
  });
  air.addEventListener('pointerup',e=>{
    const p=pointers.get(e.pointerId);if(!p)return;
    clearTimeout(p.timer);
    pointers.delete(e.pointerId);
    if(p.held&&layer)layer.release();
    if(p.held||document.hidden||!get('shade').hidden||stroke(p,e))return;
    if(!p.moved&&Math.hypot(e.clientX-p.sx,e.clientY-p.sy)<=slop){
      if(p.photo&&!isClear())p.photo.click();else tap(e.clientX,e.clientY);
    }
  });
  for(const evt of ['pointercancel','lostpointercapture'])air.addEventListener(evt,e=>{
    const p=pointers.get(e.pointerId);
    if(p){clearTimeout(p.timer);pointers.delete(e.pointerId);if(layer)layer.release();}
  });
  air.addEventListener('wheel',e=>{
    if(e.ctrlKey||e.metaKey)return;
    e.preventDefault();cancelTouches();zoomBy(Math.exp(-e.deltaY*.0018),e.clientX,e.clientY);
  },{passive:false});
  air.addEventListener('contextmenu',e=>e.preventDefault());
  function refresh(){
    if(!frame && !document.hidden)frame=requestAnimationFrame(render);
  }
  function render(now){
    frame=0;
    if(document.hidden)return;
    const gap=now-last;
    const interval=quietFrames>25?39:layer?.moving?.()?14:31;
    if(gap<interval && !prefs.motion){refresh();return;}
    if(last>0 && gap>55 && gap<250)quietFrames=Math.min(55,quietFrames+2);
    else quietFrames=Math.max(0,quietFrames-.33);
    const dt=last?Math.min(.08,gap/1000):.016;
    last=now;t+=dt;
    ctx.clearRect(0,0,w,h);ctx.globalAlpha=1;
    atmosphere(dt);
    if(layer)layer.draw(ctx,dt,scene,rect,w,h,portrait,quietFrames,prefs.motion?Infinity:t-litAt);
    drawFire(dt);drawYear();floating(dt);
    if(!prefs.motion||launches.length||flashes.length||ribbons.length||wishes.length||blessings.length||sparks.length)refresh();
  }
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){cancelAnimationFrame(frame);frame=0;cancelTouches();}
    else {last=0;refresh();}
  });
  window.addEventListener('blur',cancelTouches);
  let pendingLayout=0;
  function reflow(){
    if(pendingLayout)return;
    pendingLayout=requestAnimationFrame(()=>{
      pendingLayout=0;
      cancelTouches();size();
    });
  }
  window.addEventListener('resize',reflow);
  if(window.ResizeObserver){
    const watcher=new ResizeObserver(reflow);
    for(const el of [air,get('inscription'),document.querySelector('footer')])watcher.observe(el);
  }
  size();
  return {load,show,wish,refresh,reset,cancelTouches,setLayer};
};
