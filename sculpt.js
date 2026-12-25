'use strict';
// Coordinates are in half-heights. Y points down, positive Z faces the visitor.
// Each needle, petal and tile has a fixed home and an individual destination.
// Reopening or reversing a gesture never randomises the paths.
window.nightSculpture=function(kind){
  const tau=Math.PI*2,sin=Math.sin,cos=Math.cos;
  const clamp=(x,l,h)=>Math.max(l,Math.min(h,x));
  const mix=(a,b,t)=>a+(b-a)*t;
  const ice=kind==='aurora',winter=kind==='christmas',plum=kind==='plum';
  const fir=ice||winter;
  let seed=209753;
  const rand=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};
  const jitter=()=>rand()-.5;
  const pick=a=>a[(rand()*a.length)|0];
  // Interleaved position and diameter, albedo and material, orbital vector and tag.
  let buffer=new Float32Array(12*120000),at=0;
  const decor=[],cord=[],bulbs=[];
  function dot(x,y,z,d,c,m=0,k=1){
    if(at>=buffer.length){const b=new Float32Array(buffer.length*2);b.set(buffer);buffer=b;}
    const a=tau*rand(),b=2*rand()-1;
    const r=(.08+.92*Math.cbrt(rand()))*(.78+.32*rand());
    const plane=r*Math.sqrt(1-b*b);
    buffer[at++]=x;buffer[at++]=y;buffer[at++]=z;buffer[at++]=d;
    buffer[at++]=((c>>16)&255)*k/255;buffer[at++]=((c>>8)&255)*k/255;
    buffer[at++]=(c&255)*k/255;buffer[at++]=m;
    buffer[at++]=plane*cos(a);buffer[at++]=b*r;buffer[at++]=plane*sin(a);
    buffer[at++]=rand();
  }
  function segment(a,b,n,d,c,m=0,k=1){
    for(let i=0;i<n;i++){
      const f=i/n;
      dot(mix(a[0],b[0],f),mix(a[1],b[1],f),mix(a[2],b[2],f),d,c,m,k);
    }
  }
  function item(type,x,y,z,r,variant=0){
    const a=decor.length*2.39996+.7,up=jitter()*1.64;
    const p=(.67+.42*rand())*Math.sqrt(1-up*up);
    decor.push({type,x,y,z,r,variant,key:decor.length,phase:rand()*tau,
      dx:p*cos(a),dy:up,dz:p*sin(a),lag:rand()*.23});
  }
  function lamp(x,y,z,s,variant=0){
    bulbs.push({x,y,z,s,variant,phase:rand()*tau});
  }
  function pine(){
    const leaves=ice?[0x113d56,0x27546b,0x0f273b,0x427872,0x377077]:
      [0x154834,0x114332,0x1e5c3c,0x468b5c,0x487c4b,0x23714e,0x22563e];
    const frost=ice?[0xf3fcff,0x95c9f5,0xb5d3f3,0xd8efff,0x6d8baa]:
      [0xe3e6fb,0xc1d1e6,0xc9cde3,0x858ba8,0xffebcc];
    const h=1.795,radius=ice?.699:.691;
    for(let i=0;i<2700;i++){
      const a=rand()*tau,f=rand(),r=.023+.025*f;
      dot(r*cos(a),-.9+1.92*f,r*sin(a),2.68,0x673a21,f>.948?1:0,.6+.48*rand());
    }
    // Radial whorls. Each branch carries alternate side twigs, needles and a
    // discontinuous layer of snow. Tips of the lowest branches droop furthest.
    const tiers=ice?13:15;
    for(let j=0;j<tiers;j++){
      const f=j/(tiers-1),n=11+Math.floor(19*f);
      for(let b=0;b<n;b++){
        const a=(b+j*.618+jitter()*.48)*tau/n;
        const ca=cos(a),sa=sin(a);
        const length=(.044+radius*Math.pow(f,.925))*(.89+.16*rand());
        const yTip=-.912+f*h+jitter()*(.056+.055*f),drop=.112+.24*f;
        const bend=jitter()*.125,green=pick(leaves);
        const count=12+Math.floor(19*f),cover=ice?.68:.107+rand()*.24;
        for(let t=0;t<count;t++){
          const u=(t+.25)/count,side=t%2?1:-1;
          const root=length*(.08+.92*u),breadth=side*length*(.035+.148*(1-u))*(.7+rand()*.5);
          const y0=yTip-drop*(1-u**1.35)+.043*Math.sin(u*Math.PI*2+.7)*f;
          const snowed=rand()<cover+.12*(1-u);
          for(let i=0;i<11;i++){
            const q=Math.pow(rand(),.83),thorn=rand()*.05;
            const rad=root+q*length*.068+thorn*.39;
            const lateral=bend*u*(1-u)+breadth*q+(jitter()*.043)*(.44+f);
            const x=rad*ca-lateral*sa,z=rad*sa+lateral*ca;
            const y=y0-.036*q+thorn*(.74+.4*f)+jitter()*.031;
            const shade=(.54+.61*u)*(.8+rand()*.42);
            const snow=snowed&&i<4&&u>.26;
            dot(x,y-(snow?.025:0),z,(1.43+rand()*1.47)*(ice?1.12:1),snow?pick(frost):i%3?green:pick(leaves),0,
              snow?.65+.33*rand():shade);
          }
        }
        if(b%2===0||rand()>.46)lamp(length*ca,yTip-.014,length*sa,rand()*.76+.4,ice?2:b%7===0?1:0);
      }
    }
    // Undersides of the lowest boughs catch reflected light from the snow.
    // Keep the foot dense in profile when the tree turns.
    for(let b=0;b<41;b++){
      const theta=(b+jitter()*.73)*tau/41,reach=radius*(.71+.36*rand());
      const green=pick(leaves),drop=.101*rand();
      for(let k=0;k<277;k++){
        const f=rand()**.75,r=f*reach,angle=theta+jitter()*(.11+.12*(1-f));
        const y=.61+f*(.175+drop)+.112*(1-f)+jitter()*(.109+.06*f)-.056*sin(4*f);
        const c=rand()<(ice?.16:.047)?pick(frost):green;
        dot(r*cos(angle),y,r*sin(angle),1.6+rand()*1.23,c,0,.47+rand()*.46);
      }
    }
    for(let i=0;i<670;i++){
      const a=rand()*tau,d=.048+.008*cos(9*a);
      dot(cos(a)*d,.924+rand()*.084,sin(a)*d,3.25,pick([0x503026,0x694232,0x8f5236]),1);
    }
    // A fine chain of lights remains visible after the needles disperse.
    const turns=ice?6.26:6.96;
    for(let j=0;j<=1090;j++){
      const u=j/1090,a=tau*(u*turns+.27);
      const r=.104+radius*.94*u;
      const x=cos(a)*r,y=-.80+u*1.613+.004*sin(3*a+.8),z=sin(a)*r;
      cord.push({x,y,z,u,phase:rand()*tau});
    }
    for(let i=0;i<2460;i++){
      const u=rand(),a=rand()*tau,r=(.058+u*radius)*(.76+.27*rand());
      dot(cos(a)*r,-.90+1.79*u+.039*jitter(),sin(a)*r,.75+rand()*1.58,
        ice?pick([0xe3eeff,0x82f8e3,0x62ccff,0xffeda3]):pick([0xffdfa4,0xffb13a,0xfff1a3,0xffd697,0xf66c35]),2);
    }
    for(let i=0;i<52;i++){
      const u=.095+.843*((i*19)%53)/53,a=i*2.39996+.3;
      const r=.072+radius*u*(.96+rand()*.05);
      item('ball',r*cos(a),-.84+u*1.74,r*sin(a),(.023+rand()*.027)*(.67+.45*u),ice?i%2+2:i%3===0?0:i%3===1?1:i%5===0?2:0);
    }
    if(!ice){
      for(let j=0;j<7;j++){
        const u=.17+.69*j/7,a=1.21+j*2.4,r=.082+u*radius;
        item('bow',r*cos(a),-.89+u*1.79,r*sin(a),.065+.059*u);
      }
    }
    // Separate packages are real boxes, with faces, lid, ribbons and a bow.
    for(let i=0;i<(ice?11:19);i++){
      const a=(i+.2+jitter()*.37)*tau/(ice?11:19),r=(.721+.242*rand())*(ice?.816:1);
      const size=(ice?.093:.116)+rand()*.075;
      item('gift',r*cos(a),.992-size*.42,r*sin(a),size,i%5);
    }
  }
  function plumTree(){
    const woods=[0x562c24,0x442325,0x39222a,0x63352b,0x482633,0x995135];
    const pinks=[0xd72739,0xff7c79,0xaa142e,0xec3047,0xff5b59,0xb71d33];
    function flower(x,y,z,r){
      const a=rand()*tau;
      for(let i=0;i<5;i++){
        const theta=i*tau/5+a,c=pick(pinks);
        for(let k=0;k<6;k++){
          const d=r*(.26+rand()*.69),t=theta+.74*jitter();
          dot(x+cos(t)*d,y+sin(t)*d,z+jitter()*r,1.75+rand()*1.31,c,0,.86+rand()*.35);
        }
      }
      dot(x,y,z+r*.45,1.86,0xffbe63,2);
    }
    function branch(path,thick,thin,level){
      const get=i=>path[clamp(i,0,path.length-1)];
      let prev=path[0];
      for(let i=0;i<path.length-1;i++){
        const a=get(i-1),b=get(i),c=get(i+1),d=get(i+2);
        const steps=Math.ceil(Math.hypot(c[0]-b[0],c[1]-b[1],c[2]-b[2])*115);
        for(let j=1;j<=steps;j++){
          const t=j/steps,f=(i+t)/(path.length-1);
          const p=b.map((v,k)=>v+.5*t*(c[k]-a[k]+t*(2*a[k]-5*v+4*c[k]-d[k]+t*(3*(v-c[k])+d[k]-a[k]))));
          const angle=Math.atan2(p[1]-prev[1],p[0]-prev[0]);
          const r=mix(thick,thin,f);
          for(let k=0;k<Math.max(2,r*(level===0?410:230));k++){
            const m=rand()*tau,g=.91+.1*rand()+.08*sin(7*m+f*25),normal=g*r*cos(m);
            const x=p[0]-sin(angle)*normal,y=p[1]+cos(angle)*normal,z=p[2]+sin(m)*g*r;
            const snow=cos(angle)*cos(m)<-.84&&rand()<.86;
            dot(x,y,z,(level===0?3.6:2.3)+rand()*1.7,snow?0xccdeee:pick(woods),level===0||level===1&&f<.81?1:0,snow?.69+.34*rand():.87+.5*sin(m*6+f*23));
          }
          if(level>0&&j%5===0&&rand()<.57+level*.09)flower(p[0]+jitter()*.037,p[1]+jitter()*.038,p[2]+.02,.016+rand()*.019);
          if(level<2&&j%9===0){
            dot(p[0],p[1],p[2]+r,1.39,0xffb162,3);
            if(rand()<.32)lamp(p[0],p[1],p[2]+r,.65);
          }
          if(level===1&&j%10===0&&rand()<.79){
            const q=(rand()>.5?1:-1)*(.15+rand()*.14);
            const v=-.125-rand()*.24,lateral=jitter()*.53;
            branch([p,[p[0]+q*.61,p[1]+v*.39,p[2]+lateral*.44],[p[0]+q,p[1]+v,p[2]+lateral]],.016,.003,2);
          }
          prev=p;
        }
      }
    }
    // A gnarled plum tree with asymmetric, rising branches and snowy roots.
    branch([[0,1,0],[-.024,.79,-.02],[.135,.61,.013],[.35,.415,.081],[.205,.19,0],[.44,-.018,-.14],[.357,-.35,-.19],[.03,-.53,-.18]],.155,.033,0);
    for(let i=0;i<7;i++){
      const a=i*.898;
      branch([[.046,.77,0],[cos(a)*.19,.93,sin(a)*.19],[cos(a)*.59,1.01,sin(a)*.26]],.073,.012,0);
    }
    const limbs=[
      [[.31,.43,.12],[.12,.24,.17],[-.33,-.058,.19],[-.89,.01,.12],[-1.30,-.02,.22],[-1.58,-.14,.29]],
      [[-.32,-.04,.18],[-.52,.13,.26],[-.9,.28,.14],[-1.4,.21,.07],[-1.65,.09,.14]],
      [[.28,.25,.01],[.55,.12,.02],[.98,-.17,-.08],[1.42,-.32,-.24]],
      [[.36,.045,-.15],[.87,.045,-.12],[1.37,.11,-.01]],
      [[.39,-.33,-.1],[.035,-.55,-.19],[-.37,-.61,-.26],[-.87,-.69,-.36]],
      [[.25,-.43,-.14],[.26,-.71,.06],[.57,-.807,.15],[.88,-.94,.29]],
      [[.19,-.54,-.17],[-.27,-.78,-.09],[-.62,-.759,.22]],
      [[.20,.28,.05],[-.08,.305,.23],[-.48,.44,.38],[-.81,.48,.58]],
      [[.31,.15,.06],[.48,.19,.43],[.93,.01,.7],[1.13,-.16,.82]],
      [[.23,.10,-.09],[-.1,-.05,-.57],[-.41,-.36,-.87],[-.81,-.55,-1.02]],
      [[.41,-.06,-.14],[.45,-.24,-.57],[.63,-.4,-.83],[1.03,-.44,-1.04]]
    ];
    limbs.forEach((path,i)=>branch(path,i<5?.068:.039,.007,1));
    for(const [i,f] of [[0,2],[0,3],[1,2],[2,2],[3,1],[4,2],[5,1],[7,2],[8,2],[9,2],[10,2]]){
      const [x,y,z]=limbs[i][f];
      const r=.062+rand()*.05;
      item('lantern',x,y+r*1.98,z+.015,r);
    }
  }
  function pavilion(){
    // Three storeys, eaves curved up at the corners, lattice windows, finial.
    for(let j=0;j<3;j++){
      const y=-.764+.56*j,roof=.69+j*.304,r=roof*.698,over=y+.254,base=over+.341;
      for(let side=0;side<4;side++){
        const a=tau*side/4+Math.PI/4;
        const at=(u,h,d)=>[(cos(a)-u*sin(a))*d*.7071,h,(sin(a)+u*cos(a))*d*.7071];
        for(let b=0;b<=128;b++){
          const u=b/64-1,curl=.156*u**4;
          for(let k=0;k<=26;k++){
            const t=k/26;
            const p=at(u,over-.306*(1-t)**2-curl*t*t,mix(j===0?.043:r*.53,roof,t));
            dot(...p,3.45,b%5===0?0x844132:0x26192b,0,.73+rand()*.56);
          }
          dot(...at(u,over-curl,roof),2.61,0xffcc7b,3);
          dot(...at(u,over-curl+.029,roof),1.64,0xe56327,0);
          if(b%9===0)lamp(...at(u,over-curl,roof),.41);
          for(let h=0;h<21;h++){
            const edge=b%16<2||h===0||h===20||h===4||h===16;
            dot(...at(u,mix(over+.031,base,h/20),r),3.73,edge?0x8d371c:pick([0xffaa42,0xf9822a,0xffdf81]),0,.78+rand()*.25);
          }
          dot(...at(u,base,r*1.13),2,0xffc877,3);
          if(j===2){
            // Colonnade and stone foot tucked behind the bridge.
            for(let h=0;h<39;h++){
              const rail=h<2||h===10||h===13||h>34;
              const material=rail?0x67302a:b%16<3?0x761d13:h<10?0xbd5b2b:0x331c29;
              dot(...at(u,base+.016*h,r*(h>32?1.16:1.035)),3.6,material,0,.69+rand()*.48);
            }
          }
        }
        segment(at(-1,over,r),at(-1,base,r),46,3.37,0xb12817);
        item('lantern',...at(-1,over-.036,roof*.985),.051+.013*j);
      }
    }
    for(let i=0;i<=45;i++)dot(0,-1.18+.008*i,0,2.9,0xffc17a,3);
    for(let j=0;j<31;j++){
      const a=tau*rand(),r=.95+2.61*rand();
      item('sky',Math.cos(a)*r,-.11-rand()*1.42,Math.sin(a)*r*.68,.035+rand()**2*.151);
    }
  }
  if(fir)pine();else if(plum)plumTree();else pavilion();
  const anchor=winter?[.6975,.469,.374]:ice?[.692,.426,.328]:plum?[.724,.458,.345]:[.724,.30,.179];
  return {kind,ice,plum,fir,anchor,vertices:buffer.subarray(0,at),decor,cord,bulbs};
};
