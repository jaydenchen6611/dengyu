'use strict';
// The tree's decorations are separate from the needles. Glass, satin bows,
// paper lanterns and the gift boxes have different inertia and angular speed.
window.createTrimmings=function(){
  const pi=Math.PI,tau=pi*2,sin=Math.sin,cos=Math.cos;
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const mix=(a,b,f)=>a+(b-a)*f;
  const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
  let c,v,model;
  function image(draw,size=112){
    const a=document.createElement('canvas');a.width=a.height=size;
    const g=a.getContext('2d');
    g.setTransform(size/2,0,0,size/2,size/2,size/2);draw(g);
    return a;
  }
  function gradient(g,colors){
    colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));return g;
  }
  function halo(color){
    return image(g=>{
      const light=g.createRadialGradient(0,0,0,0,0,1);
      for(const [f,a] of [[0,'ff'],[.09,'e0'],[.24,'78'],[.48,'2a'],[.76,'09'],[1,'00']])light.addColorStop(f,color+a);
      g.fillStyle=light;g.fillRect(-1,-1,2,2);
    },80);
  }
  const glow=['#ffa535','#fff8d5','#7ef8ff','#ff4422','#ffcb89'].map(halo);
  function stamp(g,x,y,r,a){
    if(r<.15||a<.006||x+r<0||x-r>v.w||y+r<0||y-r>v.h)return;
    c.globalAlpha=Math.min(1,a);
    c.drawImage(g,x-r,y-r,r*2,r*2);
  }
  function poly(ctx,pts,color,stroke=null){
    ctx.beginPath();
    for(const p of pts)ctx.lineTo(p[0],p[1]);
    ctx.closePath();ctx.fillStyle=color;ctx.fill();
    if(stroke){ctx.strokeStyle=stroke;ctx.stroke();}
  }
  function flare(x,y,r,a,color=0){
    stamp(glow[color],x,y,r*3.8,a*.84);
    stamp(glow[1],x,y,r*1.46,a);
    c.globalAlpha=clamp(a,0,1);c.fillStyle='#fff9d8';
    c.beginPath();
    for(let i=0;i<8;i++){
      const rad=i%2?r*.11:i%4===0?r:r*.72;
      c.lineTo(x+sin(i*pi/4)*rad,y-cos(i*pi/4)*rad);
    }
    c.closePath();c.fill();
  }
  const ballColors=[
    ['#ff9b7e','#ec1436','#6c061b','#300919','#ff5e38'],
    ['#fff8d8','#ffbe49','#c17215','#5f260e','#ffe199'],
    ['#f5ffff','#80c9e0','#386790','#112051','#d0fdff'],
    ['#cffff1','#4ddcbe','#167c75','#04233c','#8bf7f2']
  ];
  const glass=ballColors.map(colors=>image(g=>{
    const grad=g.createRadialGradient(-.33,-.46,.023,.014,.05,.91);
    [0,.31,.74,.9,1].forEach((s,i)=>grad.addColorStop(s,colors[i]));
    g.fillStyle=grad;g.beginPath();g.arc(0,.05,.89,0,tau);g.fill();
    g.save();g.clip();
    g.fillStyle=gradient(g.createLinearGradient(0,-.89,0,.47),['#e6faffbe','#fff7ef08','#fff50023']);
    g.beginPath();g.ellipse(-.12,-.45,.81,.46,-.38,0,tau);g.fill();
    g.fillStyle='#200c2470';g.beginPath();g.ellipse(.07,.29,.90,.16,-.15,0,tau);g.fill();
    g.lineWidth=.026;g.strokeStyle='#fff8d1a8';g.beginPath();g.arc(.04,.04,.76,.12,1.3);g.stroke();
    g.fillStyle='#fffde2';
    for(const [x,y,r] of [[-.31,-.46,.13],[-.52,-.26,.052],[.42,-.13,.045],[.52,.33,.055],[-.53,.34,.032]]){
      g.beginPath();g.ellipse(x,y,r*1.23,r*.82,-.46,0,tau);g.fill();
    }
    g.restore();
    g.fillStyle=gradient(g.createLinearGradient(-.21,0,.21,0),['#985523','#fff7b0','#a06522','#fbb442']);
    g.fillRect(-.20,-.98,.40,.19);
  }));
  function ribbon(colors){
    return image(g=>{
      g.lineWidth=.012;
      for(const flip of [-1,1]){
        g.save();g.scale(flip,1);
        const edge=gradient(g.createLinearGradient(.07,0,.69,0),colors);
        poly(g,[[.04,-.12],[.69,.87],[.44,.73],[.32,.99],[.02,.09]],edge,colors[2]);
        g.beginPath();g.moveTo(0,-.11);g.bezierCurveTo(.62,-.7,.91,-.64,.84,-.13);
        g.bezierCurveTo(.83,.41,.60,.42,0,.055);
        g.closePath();
        g.fillStyle=gradient(g.createLinearGradient(0,-.5,0,.3),colors);
        g.fill();g.strokeStyle=colors[2];g.stroke();
        g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(.85,-.41,.71,-.02);g.quadraticCurveTo(.62,.23,0,0);
        g.fillStyle=gradient(g.createLinearGradient(0,-.22,.05,.15),[colors[0],colors[4],colors[1]]);g.fill();
        g.restore();
      }
      g.fillStyle=gradient(g.createLinearGradient(-.14,0,.13,0),colors);
      g.beginPath();if(g.roundRect)g.roundRect(-.145,-.193,.29,.34,.067);else g.rect(-.145,-.193,.29,.34);g.fill();
    });
  }
  const bows=[ribbon(['#611221','#fd3052','#ff9984','#ae0715','#470313']),
    ribbon(['#a45611','#ffdf83','#fff9dc','#eaa22e','#74330d'])];
  function paper(light){
    return image(g=>{
      const hot=light?['#fffee7','#ffdc66','#fa8b38','#bc2818']:['#ffef84','#ff8a17','#ed2316','#a20917'];
      const grad=g.createRadialGradient(0,.24,.02,0,0,1);
      hot.forEach((s,i)=>grad.addColorStop(i/3,s));
      g.fillStyle=grad;
      g.beginPath();
      if(light){g.moveTo(-.58,-.68);g.quadraticCurveTo(0,-.96,.58,-.68);g.lineTo(.41,.57);g.quadraticCurveTo(0,.88,-.41,.57);g.closePath();}
      else g.ellipse(0,0,.935,.709,0,0,tau);
      g.fill();g.strokeStyle='#ffd992ab';g.lineWidth=.026;g.stroke();
      g.strokeStyle='#a3231285';g.lineWidth=.018;
      for(let j=-3;j<=3;j++){
        const d=j/3;
        g.beginPath();g.moveTo(d*.34,-.674);g.bezierCurveTo(d*(light?.59:1.1),-.42,d*(light?.52:1.1),.42,d*.32,.672);g.stroke();
      }
      g.fillStyle=gradient(g.createLinearGradient(-.34,0,.34,0),['#8d2807','#ffc450','#fff2ac','#ae4119']);
      if(!light)g.fillRect(-.37,-.825,.74,.145);g.fillRect(-.31,.662,.62,.12);
      if(light){
        g.fillStyle='#ffea6b';g.beginPath();g.ellipse(0,.607,.39,.128,0,0,tau);g.fill();
        g.fillStyle='#fffddd';g.beginPath();g.ellipse(0,.49,.09,.17,0,0,tau);g.fill();
      }
    });
  }
  const papers=[paper(false),paper(true)];
  const wraps=[
    ['#db2442','#941629','#660e23','#ffcf64','#fff9ae',1],
    ['#ffc772','#c88534','#955221','#af0c26','#f64b51',0],
    ['#348779','#135448','#0f3437','#ecc164','#fffabc',1],
    ['#eddfc0','#bf9579','#8e5648','#bd1c31','#fc4d58',0],
    ['#c82e39','#82202a','#4a1b2c','#fdcc78','#fff5b9',1]
  ];
  function gift(o,x,y,d,angle,q){
    const colors=wraps[o.variant],ry=angle+o.phase+q*2.7;
    const ca=cos(ry),sa=sin(ry),pitch=.255+q*.47*sin(o.phase+v.clock*.48);
    const cp=cos(pitch),sp=sin(pitch);
    c.save();c.translate(x,y);c.rotate(q*(.96*sin(o.phase)+.35*sin(v.clock*.8+o.phase)));
    const widths=[1.07,.91,.8,1.16,.95],ww=widths[o.variant],hh=1.76-ww;
    function vertex(i,j,k){
      const tx=i*ca+k*sa,tz=k*ca-i*sa;
      const p=d/(1-(tz*cp-j*sp)*.073);
      return [p*tx,p*(j*cp+tz*sp)];
    }
    function quad(a,b,l,m,shade,trim){
      c.lineWidth=.7;poly(c,[a,b,l,m],shade,trim);
    }
    function face(nx,nz){
      const facing=nz*ca-nx*sa;
      if(facing<.0001)return;
      const w=nx?.45:ww*.5;
      const pt=(u,z,scale=1)=>vertex((nx*ww*.5+nz*u)*scale,z,(nz*.45-nx*u)*scale);
      const faceColor=(nx*ca+nz*sa)<0?1:2;
      const dark=gradient(c.createLinearGradient(0,-d*.38,0,d*.51),[colors[faceColor],colors[0],colors[faceColor]]);
      const band=gradient(c.createLinearGradient(0,-d*.5,0,d*.5),[colors[3],colors[4],colors[3]]);
      function patch(a,b,y1,y2,color,scale){
        quad(pt(a,y1,scale),pt(b,y1,scale),pt(b,y2,scale),pt(a,y2,scale),color);
      }
      patch(-w,w,-hh*.46,hh*.54,dark,1);
      patch(-.078,.078,-hh*.46,hh*.54,band,1.01);
      patch(-w,w,-hh*.52,-hh*.33,colors[faceColor],1.055);
      patch(-.08,.08,-hh*.52,-hh*.33,colors[4],1.055);
      patch(-w,w,-hh*.35,-hh*.329,'#260c2670',1.056);
    }
    face(-1,0);face(1,0);face(0,-1);face(0,1);
    const top=(x,z)=>vertex(x,-hh*.52,z);
    function lid(a,b,k,l,color,edge){
      quad(top(a,k),top(b,k),top(b,l),top(a,l),color,edge);
    }
    lid(-ww*.529,ww*.529,-.475,.475,colors[0],colors[4]+'8d');
    lid(-.084,.084,-.48,.48,colors[3]);lid(-ww*.53,ww*.53,-.084,.084,colors[4]);
    const knot=top(0,0);
    c.drawImage(bows[colors[5]],knot[0]-d*.32,knot[1]-d*.308,d*.64,d*.52);
    c.restore();
  }
  function star(){
    const x=v.x,y=v.y-v.s*(model.fir?1:1.15),r=v.s*(model.fir?.121:.061);
    const t=v.clock,glint=.84+.16*cos(t*3.4);
    c.save();c.translate(x,y);
    c.globalCompositeOperation='lighter';
    const power=glint*(1+v.f*.31+Math.max(0,1-Math.abs(v.lit-2.12))*1.24);
    stamp(glow[0],0,0,r*3.37,power*.68);stamp(glow[1],0,0,r*1.86,power*.57);
    c.globalCompositeOperation='source-over';c.globalAlpha=1;
    if(!model.fir){flare(0,0,r*1.42,1,0);c.restore();return;}
    const a=sin(v.a)*.038;
    const p=Array.from({length:10},(_,i)=>{
      const d=r*(i%2?.462:1);
      return [d*sin(i*pi/5+a),-d*cos(i*pi/5+a)];
    });
    c.lineWidth=.45;
    for(let i=0;i<10;i++){
      const lit=.5+.5*cos(v.a*2+i*.62);
      const g=c.createLinearGradient(0,0,p[i][0],p[i][1]);
      g.addColorStop(0,'#fffde7');g.addColorStop(.4,i%2?'#fff6b8':lit>.46?'#ffc24a':'#f4961f');
      g.addColorStop(1,i%2?'#ffe489':'#ffd387');
      poly(c,[[0,0],p[i],p[(i+1)%10]],g,'#fff4b7');
    }
    c.globalCompositeOperation='lighter';flare(0,0,r*.48,glint*.34,1);
    c.restore();
  }
  function lights(){
    c.globalCompositeOperation='lighter';
    for(const l of model.bulbs){
      const p=v.project(l.x,l.y,l.z);
      if(model.fir&&p.z<-.035)continue;
      const a=(.65+.27*cos(v.clock*2.12+l.phase))*(1-v.f*.95);
      const r=v.s*.015*l.s*p.p;
      stamp(glow[l.variant===1?3:l.variant===2?2:0],p.x,p.y,r*3,a*.89);
      stamp(glow[1],p.x,p.y,r*.88,a*1.45);
    }
    if(!model.cord.length)return;
    for(let i=0;i<210;i++){
      const a=i*2.39964+.044*v.clock,r=Math.sqrt(i/216)*1.032;
      const x=v.x+cos(a)*r*v.s,y=v.y+v.s*(1.00+.207*sin(a)*r);
      const d=(1+.32*sin(i*3.7+v.clock*2.8))*v.s*.007;
      stamp(glow[i%6?4:1],x,y,d*(i%6?1.27:2.44),.38+.23*cos(i+v.clock*1.7));
    }
    let last=null;
    for(let i=0;i<model.cord.length;i++){
      const b=model.cord[i],p=v.project(b.x,b.y,b.z);
      const front=smooth((p.z+.064)/.096);
      const pitch=clamp(.33+b.u*1.72,.33,1);
      const power=mix(.012+.903*front,.381+front*.298,v.f)*pitch;
      const pulse=.55+.31*sin(b.phase+2.52*v.clock)+.13*sin(b.u*42+v.clock*2);
      // Trace the actual rotating chain up to the star and back.
      const head=v.lit<=2.08?1-v.lit/2.08:(v.lit-2.08)/1.62;
      const spark=v.lit<3.95?smooth(1-Math.abs(head-b.u)*7.5):0;
      const r=v.s*.0086*p.p*(.69+.55*pulse+.77*spark);
      if(last&&power>.035){
        c.strokeStyle='#ffd78d';c.lineWidth=Math.max(.48,v.s*.0037);
        c.globalAlpha=.29*power;c.beginPath();c.moveTo(last.x,last.y);c.lineTo(p.x,p.y);c.stroke();
      }
      last=p;
      if(power<.028)continue;
      const core=power*(.42+.76*pulse+spark*.57);
      if(spark>.06&&i%6===0){
        stamp(glow[0],p.x,p.y,r*8,power*spark*.61);
        flare(p.x,p.y,r*3.1,power*spark);
      }
      stamp(glow[0],p.x,p.y,r*4.6,core*.277);
      if(i%2===0)stamp(glow[1],p.x,p.y,r*1.59,core*1.29);
      if(i%11===0){
        const d=r*(1.55+1.73*pulse);
        stamp(glow[4],p.x,p.y,d*4.13,power*(.27+.37*pulse));
        flare(p.x,p.y,d,Math.sqrt(power)*(.58+.51*pulse)*(1-v.f*.25));
      }
      stamp(glow[4],p.x+r*1.6*sin(b.phase),p.y+r*2.4*cos(b.phase),r*1.35,core*.78);
    }
  }
  function paint(o,p){
    const {x,y,d,q,alpha}=p;
    if(alpha<=.01||x<-d*2||x>v.w+2*d||y<-2*d||y>v.h+2*d)return;
    c.globalCompositeOperation='source-over';c.globalAlpha=alpha;
    if(o.type==='gift'){
      gift(o,x,y,d,v.a,q);
    }else if(o.type==='ball'){
      stamp(glow[o.variant===0?3:o.variant===1?0:2],x,y,d*2.1,alpha*.38);
      stamp(glass[o.variant],x,y,d,alpha);
      c.globalCompositeOperation='lighter';
      flare(x-d*.31,y-d*.45,d*.32,alpha*(.5+.46*sin(v.clock*2+o.phase)),1);
    }else if(o.type==='bow'){
      c.save();c.translate(x,y);c.rotate(.16*sin(o.phase)+q*sin(o.phase+v.clock));
      stamp(bows[0],0,0,d,alpha);c.restore();
    }else{
      const high=o.type==='sky';
      c.save();c.translate(x,y);c.rotate(.085*sin(v.clock*1.51+o.phase)+.24*q*sin(o.phase));
      c.globalCompositeOperation='lighter';stamp(glow[3],0,0,d*2.6,alpha*.51);
      c.globalCompositeOperation='source-over';c.globalAlpha=alpha;
      if(!high){
        c.strokeStyle='#e99a36';c.lineWidth=Math.max(.6,d*.052);
        c.beginPath();c.moveTo(0,-d*.8);c.lineTo(0,-d*(1.98-q*.84));c.stroke();
        c.fillStyle='#ca1f16';c.fillRect(-d*.067,d*.7,d*.134,d*.77);
        c.fillStyle='#ffc768';c.fillRect(-d*.096,d*.97,d*.192,d*.093);
      }
      stamp(papers[+high],0,0,d,alpha);
      c.globalCompositeOperation='lighter';stamp(glow[0],0,d*.24,d,alpha*.47);
      c.restore();
    }
  }
  function draw(ctx,view,sculpture){
    c=ctx;v=view;model=sculpture;
    c.save();
    const list=[];
    for(const o of model.decor){
      const pkg=o.type==='gift',sky=o.type==='sky';
      const q=smooth((pkg?v.boxes:v.items)-o.lag*v.items*(1-v.items)*2.1);
      const p=v.project(o.x,o.y,o.z);
      let opacity=1;
      if(model.fir&&!pkg){
        const rim=.035+Math.max(0,o.y+.905)*.42;
        opacity=mix(smooth((p.z+rim*.4)/(.44*rim)),1,q);
      }
      if(pkg)opacity=mix(smooth((p.z+.57)/.66+Math.abs((p.x-v.x)/v.s)*.49),1,q);
      if(sky)opacity=.68+.26*clamp((p.z+1)*.69,0,1);
      const phase=o.phase+v.clock*.64;
      const fly=v.flight(o.dx,o.dy,o.dz,o.phase);
      const swell=q*(1-q)*4;
      const x=mix(p.x,fly.x,q)+v.s*.071*swell*cos(phase);
      const y=mix(p.y,fly.y,q)-v.s*.21*swell+sin(phase)*v.s*(sky?.029:.012*q);
      const s=o.type==='lantern'?.86:sky?1.28:pkg?.93:o.type==='bow'?.50:.794;
      const d=o.r*mix(v.s*p.p,v.itemScale*s*fly.p,q);
      const room=v.portrait?y/v.h-.34:x/v.w-.305;
      const light=smooth((room-d/(v.portrait?v.h:v.w)+.046)*7.7);
      const alpha=opacity*(v.focus?.38:1)*mix(1,light*(o.type==='bow'?.61:.94),smooth(q*2.18));
      const place={x,y,d,q,alpha,depth:mix(p.z,fly.z,q),o};
      list.push(place);
      if(pkg&&q<.6){
        c.save();c.translate(p.x,p.y+d*.41);c.scale(1,.192);
        c.globalAlpha=(1-q)*opacity*.29;c.fillStyle='#170f20';
        c.beginPath();c.ellipse(0,0,d*.63,d*.73,0,0,tau);c.fill();c.restore();
      }
    }
    lights();
    list.sort((a,b)=>a.depth-b.depth);
    for(const p of list)paint(p.o,p);
    if(!model.plum)star();
    c.restore();
    return list;
  }
  return draw;
};
