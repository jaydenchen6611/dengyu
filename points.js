'use strict';
// Projection shared by the particle renderer, ornaments, illustrated frames and picking.
// A single reversible timeline drives touch and camera input, even mid-flight.
window.createPointWorld=function(frames,prefs,refresh){
  const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
  const mix=(a,b,f)=>a+(b-a)*f;
  const smooth=f=>f*f*(3-2*f);
  const {cos,sin,exp}=Math;
  const powder=window.createDuskCloud(document.getElementById('boughs'),refresh);
  const trimmings=window.createTrimmings();
  const pool=document.getElementById('pool'),shade=document.getElementById('eclipse');
  let model,display,positions=[],area,focus=false,interactive=false;
  let yaw=0,goalYaw=0,clock=0,airTime=0,touching=0,f=0,items=0,boxes=0,goal=0;
  const cards=[];
  let personal=0;
  function album(size){personal=size;cards.length=0;refresh();}
  function start(kind){
    if(model?.kind===kind)return;
    model=window.nightSculpture(kind);
    powder.load(model);
    display=null;positions=[];
    goalYaw=yaw=kind==='river'?.53:kind==='plum'?-.04:.19;
    f=items=boxes=goal=clock=airTime=touching=0;
    focus=false;cards.length=0;
    refresh();
  }
  function turn(angle){
    if(!Number.isFinite(angle)||focus)return;
    goalYaw+=angle;touching=.72;
    refresh();
  }
  function mode(scatter,viewing){
    goal=+scatter;focus=viewing;refresh();
  }
  function fit(cx,cy,w,h){area={cx,cy,w,h};refresh();}
  function enabled(on){interactive=on;refresh();}
  function project(x,y,z){
    const v=display,X=x*v.co+z*v.si,Z=z*v.co-x*v.si,p=9.8/(9.8-Z);
    return {x:v.x+v.s*X*p,y:v.y+v.s*(y+.091*Z)*p,z:Z,p};
  }
  function flight(x,y,z,phase){
    const v=display,X=x*v.ac+z*v.as,Z=z*v.ac-x*v.as,p=1/(1-.52*Z);
    const dx=X+.031*sin(clock*.61+phase),dy=y+.024*cos(clock*.72+phase);
    return {x:v.cx+dx*v.rx*p*.86,y:v.cy+dy*v.ry*p*.88,z:Z,p};
  }
  function photos(v){
    const orbit=personal>0||interactive||model.kind==='christmas';
    const active=orbit||items>.002||goal;
    const q=smooth(items);
    for(let i=0;i<frames.length;i++){
      const el=frames[i];
      if(!active||(personal&&i>=personal)){if(!el.hidden)el.hidden=true;continue;}
      const k=i*Math.PI*2/(personal||frames.length)+.53-airTime*.69;
      // More than four prints form a staggered spiral. Spread them into an
      // ellipse when the user opens their hand, leaving the center visible.
      const many=personal>4,band=many?(i%2?personal-1-Math.floor(i/2):i/2)/(personal-1):0;
      const r=model.fir?(many?1.02+.24*band:[1.21,1.09,1.29,1.02][i]):model.plum?1.09:1.55;
      const level=many?(model.fir?-.31+band*.96:-.6+band*1.2):(model.fir?[.134,.36,.5,.233]:[-.42,.096,.575,-.115])[i];
      const p=project(cos(k)*r,level+.072*sin(clock*.56+i*2),sin(k)*r);
      const a=k-v.a;
      // Keep a little depth in the flying group without covering the greeting or the mirror.
      const depth=sin(a);
      const px=area?area.cx+cos(a)*area.w*.417:v.cx;
      const py=area?area.cy+area.h*(many?sin(a)*.36:[-.245,.114,.314,-.062][i]+sin(a+.81)*.048):v.cy;
      const small=clamp(v.s*(model.fir?.164:model.plum?.17:.32)*p.p*(1+.196*depth),24,80);
      const large=clamp(Math.min(v.w,v.h)*(.082+.022*depth),34,114);
      const d=mix(small,large,q)*(many?1-(personal-4)*.035:1);
      // Narrow screens need a shallower elliptical path to keep the whole
      // frame inside the window. Do not change the projected tree or controls.
      const limit=Math.min(v.x,v.w-v.x)-small*.81-4;
      const fitX=clamp(limit/(v.s*(model.fir?1.321:model.plum?1.12:1.6)),.58,1);
      const x=mix(v.x+(p.x-v.x)*fitX,px,q),y=mix(p.y,py,q)-q*(1-q)*v.h*.24;
      const angle=sin(a)*10+cos(k*3)*6;
      const behind=p.z<0?clamp((Math.abs(p.x-v.x)/v.s-.47)*5,0,1):1;
      const border=v.portrait?v.h*.33:v.w*.355;
      const occulted=behind*clamp(((v.portrait?p.y:p.x)-border)/d,0,1);
      const edge=clamp((Math.min(x,v.w-x)-d*.63)/Math.max(3,d*.21),0,1);
      const alpha=mix(occulted*clamp(.861+p.z*.17,0,1),1,q)*(orbit?1:clamp(items*3,0,1))*edge;
      cards[i]={x,y,d,angle};
      el.hidden=alpha<.03||focus||x<-d*.52||x>v.w+d*.52||y<-d*.52||y>v.h+d*.52;
      if(!el.hidden){
        el.style.transform='translate3d('+x+'px,'+y+'px,0) translate(-50%,-50%) perspective(500px) rotateY('+(cos(a)*29)+'deg) rotate('+angle+'deg) scale('+d/72+')';
        el.style.opacity=alpha;
        el.style.pointerEvents=alpha>.46?'auto':'none';
      }
    }
  }
  function draw(ctx,dt,kind,rect,w,h,portrait,slow,lit){
    if(!model||model.kind!==kind)return;
    if(!prefs.motion){
      clock+=dt;airTime+=dt*(.054+.129*f);
      touching=Math.max(0,touching-dt);
      if(!touching&&model.fir)goalYaw+=dt*(.083+.042*f);
      yaw=mix(yaw,goalYaw,1-exp(-dt*11.4));
      // Needles lead, glass follows and heavy packages arrive last.
      const approach=(n,s)=>Math.abs(n-goal)<.0015?goal:mix(n,goal,1-exp(-dt*s));
      f=approach(f,goal?7.63:6.69);
      items=approach(items,goal?5.31:4.96);
      boxes=approach(boxes,goal?5.62:4.61);
    }else{f=items=boxes=goal;yaw=goalYaw;}
    const [nx,ny,sy]=model.anchor;
    const x=rect.x+nx*rect.w,y=rect.y+ny*rect.h,s=sy*rect.h;
    const a=yaw+(!model.fir?.026*sin(clock*.42):0),b=a+airTime;
    const v=display={x,y,s,a,w,h,portrait,clock,f,items,boxes,focus,slow,lit,
      co:cos(a),si:sin(a),ac:cos(b),as:sin(b),project,flight,
      cx:portrait?w*.50:mix(x,w*.55,.607),cy:portrait?h*.591:mix(y,h*.5,.72),
      rx:portrait?w*.61:Math.min(w*.588,h*1.27),ry:h*(portrait?.313:.611),
      itemScale:Math.min(w*.325,h*.362)};
    if(model.fir){
      pool.style.transform='translate3d('+x+'px,'+(y+s*1.006)+'px,0) scale('+s/100+')';
      pool.style.opacity=1-items*.19;
    }else pool.style.opacity=0;
    shade.style.opacity=focus?.61:f*.43;
    powder.draw(ctx,v);
    positions=trimmings(ctx,v,model);
    photos(v);
  }
  function target(x,y){
    const v=display;
    if(!v||focus)return null;
    if(model.fir&&Math.hypot(x-v.x,y-v.y+v.s)<Math.max(.147*v.s,26))return 'star';
    for(let i=positions.length-1;i>=0;i--){
      const p=positions[i];
      if(p.alpha<.32)continue;
      if(Math.hypot(x-p.x,y-p.y)<Math.max(18,p.d*(p.o.type==='gift'?.84:1.25)))return p.o.type;
    }
    return null;
  }
  function hit(x,y){
    if(!display||focus)return false;
    if(target(x,y))return true;
    const v=display,X=(x-v.x)/v.s,Y=(y-v.y)/v.s;
    if(f>.35)return Math.hypot((x-v.cx)/v.rx,(y-v.cy)/v.ry)<.92;
    if(Y<-1.21||Y>1.22)return false;
    if(model.plum)return Math.abs(X)<(Y>.58?.58:1.56);
    return Math.abs(X)<(model.fir?.146+.418*(Y+1):1.28);
  }
  function moving(){
    return touching>0||Math.abs(boxes-goal)>.009||Math.abs(items-goal)>.009||goal&&!focus;
  }
  return {start,turn,mode,fit,enabled,draw,hit,target,moving,album,card:i=>cards[i]};
};
