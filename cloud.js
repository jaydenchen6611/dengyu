'use strict';
// Render the *same* cloud of points in its resting and extended configurations.
// No screenshots or background textures participate in the particle simulation.
window.createDuskCloud=function(canvas,refresh){
  const vertex=`
    precision highp float;
    attribute vec4 home;
    attribute vec4 paint;
    attribute vec4 orbit;
    uniform vec2 viewport;
    uniform vec4 base,space,spin,mood;
    uniform mediump vec4 options;
    varying mediump vec4 tone;
    vec3 turn(vec3 p,vec2 cs){
      return vec3(p.x*cs.x+p.z*cs.y,p.y,p.z*cs.x-p.x*cs.y);
    }
    void main(){
      float seed=orbit.w;
      float tag=fract(seed*59.327);
      float material=paint.a;
      bool pinned=material==1.0||material==3.0;
      bool flying=options.x>0.5;
      float f=pinned?0.0:smoothstep(seed*.18,.77+seed*.22,mood.y);
      if((flying&&(pinned||tag>options.z||f<.002))||(!flying&&f>.54)){
        gl_Position=vec4(3.,3.,2.,1.);gl_PointSize=1.;tone=vec4(0.);return;
      }
      vec3 p=turn(home.xyz,spin.xy);
      float z=p.z;
      float sc=9.8/(9.8-z);
      vec2 uv=base.xy+base.z*vec2(p.x,p.y+.091*z)*sc;
      if(mood.w==3.&&!flying){
        vec2 local=(uv-base.xy)/base.z;
        if(local.y>1.285+.094*(local.x+.81)*(local.x+.81)){
          gl_Position=vec4(3.,3.,2.,1.);gl_PointSize=1.;tone=vec4(0.);return;
        }
      }
      float r=clamp(base.z/226.,.48,2.5);
      float radius=home.w*r*sc;
      vec3 color=paint.rgb;
      float a=1.;
      if(f>0.){
        vec3 q=turn(orbit.xyz,spin.zw);
        float swell=f*(1.0-f)*4.;
        float phi=seed*97.0;
        q.xy+=vec2(sin(phi+mood.x*.51),cos(phi*2.+mood.x*.66))*.019;
        float perspective=1./(1.-q.z*.52);
        vec2 end=space.xy+q.xy*space.zw*perspective;
        vec2 tangent=vec2(-q.y,q.x);
        uv=mix(uv,end,f)+space.zw*(swell*tangent*(.25+.25*seed)-vec2(0.,.086*swell));
        z=mix(p.z,q.z*2.,f);
        if(flying){
          float twinkle=sin(mood.x*(1.6+seed*1.7)+phi*5.);
          float big=fract(seed*231.72);
          float softness=pow(big,7.);
          radius=clamp(min(viewport.y/650.,viewport.x/495.),.61,1.74)*(5.09+7.77*big+softness*14.2)
            *(.95+.2*twinkle)*perspective*mix(.5,1.,f);
          float shade=fract(seed*123.57);
          vec3 light=shade<.59?vec3(1.,.827,.544):shade<.813?vec3(1.,.969,.84):
            shade<.926?vec3(1.,.32,.37):vec3(.52,.82,1.);
          if(mood.w==1.)light=shade<.44?vec3(.44,1.,.92):shade<.84?vec3(.81,.94,1.):vec3(1.,.791,.41);
          if(mood.w==2.)light=shade<.61?vec3(1.,.29,.31):shade<.8?vec3(1.,.69,.67):vec3(1.,.857,.53);
          if(mood.w==3.)light=shade<.32?vec3(1.,.345,.14):vec3(1.,.757,.39);
          color=mix(color,light,smoothstep(0.,.27,f));
          a=smoothstep(.0,.29,f)*(.73+.16*twinkle+.12*q.z)*(1.-mood.z*.6);
          float margin=options.y>.5?uv.y/viewport.y:uv.x/viewport.x;
          a*=options.y>.5?.047+.953*smoothstep(.307,.465,margin):.14+.86*smoothstep(.16,.45,margin);
          if(q.z>.63&&softness>.17){radius*=1.46;a*=.47;}
        }else{
          a=1.-smoothstep(.0,.53,f);
          radius*=1.-.39*f;
        }
      }
      if(!flying){
        float near=clamp(.57+.7*p.z,.07,1.15);
        float sun=clamp(.51+p.x*.57+p.y*.09,0.,1.);
        float twinkle=.78+.22*sin(mood.x*1.85+seed*145.);
        color*=.68+near*.40;
        if(material>1.5){
          color*=1.02+.4*twinkle;
          radius*=.86+.38*twinkle;
        }else{
          color+=near*vec3(.062,.038,.022)*sun;
          if(mood.w<1.5)color+=vec3(.045,.041,.012)*pow(fract(seed*86.52),16.);
        }
      }
      tone=vec4(color,a);
      gl_PointSize=clamp(radius*base.w,1.,options.w);
      gl_Position=vec4(uv.x*2./viewport.x-1.,1.-uv.y*2./viewport.y,-z*.22,1.);
    }`;
  const fragment=`
    precision mediump float;
    uniform vec4 options;
    varying mediump vec4 tone;
    void main(){
      vec2 q=gl_PointCoord*2.-1.;
      float d=dot(q,q);if(d>1.)discard;
      if(options.x<.5){
        float a=tone.a*(1.-smoothstep(.57,1.,d));
        gl_FragColor=vec4(tone.rgb*a,a);
      }else{
        float k=max(0.,1.-sqrt(d));
        float core=1.-smoothstep(.003,.129,d);
        float halo=k*k*k;
        float a=min(1.,tone.a*(.8*core+.52*halo));
        gl_FragColor=vec4((tone.rgb*(.75*core+.659*halo)+vec3(.089*core))*tone.a,a);
      }
    }`;
  let gl,program,buffer,uniform,model,limit=48,lost=false,failed=false,slow=false;
  function compile(type,src){
    const shader=gl.createShader(type);
    gl.shaderSource(shader,src);gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
    return shader;
  }
  function init(){
    if(failed)return;
    try{
      gl=canvas.getContext('webgl',{alpha:true,premultipliedAlpha:true,depth:true,antialias:false,powerPreference:'low-power'});
      if(!gl){failed=true;return;}
      program=gl.createProgram();
      for(const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
        const shader=compile(type,src);gl.attachShader(program,shader);gl.deleteShader(shader);
      }
      gl.linkProgram(program);
      if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
      gl.useProgram(program);
      buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
      ['home','paint','orbit'].forEach((name,i)=>{
        const id=gl.getAttribLocation(program,name);
        gl.enableVertexAttribArray(id);gl.vertexAttribPointer(id,4,gl.FLOAT,false,48,i*16);
      });
      limit=Math.min(75,gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE)[1]);
      uniform={};
      for(const name of ['viewport','base','space','spin','mood','options'])uniform[name]=gl.getUniformLocation(program,name);
      gl.clearColor(0,0,0,0);gl.enable(gl.BLEND);gl.depthFunc(gl.LEQUAL);
      if(model)gl.bufferData(gl.ARRAY_BUFFER,model.vertices,gl.STATIC_DRAW);
    }catch(e){
      console.warn('三维粒子已使用兼容绘制',String(e));failed=true;canvas.hidden=true;
    }
  }
  canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();lost=true;canvas.hidden=true;refresh();});
  canvas.addEventListener('webglcontextrestored',()=>{lost=false;canvas.hidden=false;init();refresh();});
  function load(value){
    model=value;
    if(!gl)init();
    else if(!lost&&!failed){
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.bufferData(gl.ARRAY_BUFFER,model.vertices,gl.STATIC_DRAW);
    }
  }
  function draw(ctx,v){
    if(!model)return;
    if(!gl||failed||lost){software(ctx,v);return;}
    const {w,h,x,y,s,cx,cy,rx,ry,co,si,ac,as,clock,f,focus,portrait}=v;
    if(v.slow>26)slow=true;
    const ratio=Math.min(window.devicePixelRatio||1,slow?1.16:1.8,Math.sqrt((slow?1250000:2700000)/(w*h)));
    const width=Math.round(w*ratio),height=Math.round(h*ratio);
    if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
    gl.viewport(0,0,width,height);gl.depthMask(true);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.uniform2f(uniform.viewport,w,h);
    gl.uniform4f(uniform.base,x,y,s,ratio);
    gl.uniform4f(uniform.space,cx,cy,rx,ry);
    gl.uniform4f(uniform.spin,co,si,ac,as);
    gl.uniform4f(uniform.mood,clock,f,+focus,model.ice?1:model.plum?2:model.fir?0:3);
    const n=model.vertices.length/12;
    gl.enable(gl.DEPTH_TEST);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    const bright=Math.min(.25,Math.min(slow?6100:12500,Math.max(3650,w*h*.0148))/n);
    gl.uniform4f(uniform.options,0,+portrait,bright,limit);
    gl.drawArrays(gl.POINTS,0,n);
    if(f>.001){
      gl.depthMask(false);gl.disable(gl.DEPTH_TEST);
      gl.blendFuncSeparate(gl.ONE,gl.ONE,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
      gl.uniform4f(uniform.options,1,+portrait,bright,limit);
      gl.drawArrays(gl.POINTS,0,n);
    }
  }

  // Project the 3D model on the existing 2D canvas if the GPU is unavailable.
  // Bucket by depth once per frame to avoid a full sort on older car computers.
  const buckets=Array.from({length:28},()=>[]);
  let dots;
  function dotAtlas(){
    // Render a palette of antialiased discs once. The fallback can draw many
    // differently coloured needles without a fillStyle change for each one.
    const a=document.createElement('canvas');
    a.width=a.height=768;
    const g=a.getContext('2d');
    for(let i=0;i<4096;i++){
      const x=(i%64)*12+6,y=(i>>6)*12+6;
      g.fillStyle='#'+i.toString(16).padStart(3,'0');
      g.beginPath();g.arc(x,y,5,0,Math.PI*2);g.fill();
    }
    return a;
  }
  const sprites=['#ffca79','#fff6cc','#e55650','#a6ecff'].map(c=>{
    const a=document.createElement('canvas'),g=a.getContext('2d');
    a.width=a.height=32;
    const glow=g.createRadialGradient(16,16,0,16,16,16);
    for(const [f,alpha] of [[0,'ff'],[.22,'fb'],[.41,'65'],[1,'00']])glow.addColorStop(f,c+alpha);
    g.fillStyle=glow;g.fillRect(0,0,32,32);return a;
  });
  function software(ctx,v){
    const a=model.vertices;
    if(!dots)dots=dotAtlas();
    const step=v.slow>18?11:5;
    for(const b of buckets)b.length=0;
    ctx.save();
    for(let i=0;i<a.length;i+=step*12){
      let z=a[i+2]*v.co-a[i]*v.si;
      const x=a[i]*v.co+a[i+2]*v.si;
      const sc=v.s*9.8/(9.8-z);
      let X=v.x+x*sc,Y=v.y+(a[i+1]+.091*z)*sc;
      const f=a[i+7]===1||a[i+7]===3?0:v.f;
      const r=Math.max(1.52,sc*a[i+3]/(step>5?86:105));
      if(f>.001){
        const seed=a[i+11],u=Math.min(1,Math.max(0,(f-seed*.18)/(.77+seed*.04)));
        const m=u*u*(3-2*u),gx=a[i+8]*v.ac+a[i+10]*v.as,gy=a[i+9];
        const gz=a[i+10]*v.ac-a[i+8]*v.as;
        const swell=m*(1-m)*4,twist=.25+.25*seed;
        X+=(v.cx+gx*v.rx/(1-.52*gz)-X)*m-v.rx*swell*gy*twist;
        Y+=(v.cy+gy*v.ry/(1-.52*gz)-Y)*m+v.ry*swell*(gx*twist-.086);
        z+=(gz-z)*m;
        if(m>.065){
          if((seed*59.327)%1>.43)continue;
          const key=(seed*123.57)%1,front=(seed*231.72)%1;
          const d=(5+8*front+front**7*16)*Math.max(.62,Math.min(1.85,v.h/630,v.w/489))/(1-.52*z);
          if(X<-d||X>v.w+d||Y<-d||Y>v.h+d)continue;
          const room=(v.portrait?Y/v.h:X/v.w);
          ctx.globalAlpha=(.67+.22*Math.sin(v.clock*2+seed*463))*(v.focus?.4:1)*Math.min(1,Math.max(v.portrait?.047:.13,(room-(v.portrait?.323:.18))*(v.portrait?7:4)));
          const color=model.ice?key>.7?1:3:model.plum?key>.7?0:2:key<.67?0:key<.87?1:key<.94?2:3;
          ctx.drawImage(sprites[color],X-d/2,Y-d/2,d,d);
          continue;
        }
      }
      if(model.kind==='river'&&(Y-v.y)/v.s>1.285+.094*((X-v.x)/v.s+.81)**2)continue;
      const b=buckets[Math.max(0,Math.min(27,Math.floor(14+z*10)))];
      b.push(X,Y,r,i);
    }
    ctx.globalAlpha=1;
    for(const b of buckets)for(let i=0;i<b.length;i+=4){
      const at=b[i+3],r=b[i+2];
      const key=(Math.min(15,a[at+4]*16)|0)*256+(Math.min(15,a[at+5]*16)|0)*16+(Math.min(15,a[at+6]*16)|0);
      ctx.drawImage(dots,(key%64)*12,(key>>6)*12,12,12,b[i]-r/2,b[i+1]-r/2,r,r);
    }
    ctx.restore();
  }
  return {load,draw};
};
