'use strict';
// A camera inset and photo ornaments over the existing scene. The night view
// continues to own its original controls, geometry, animation and touch events.
window.createOrbit=function({prefs,scenes,field,exit,help,toast}){
  const $=s=>document.querySelector(s);
  const dock=$('#handDock'),tray=$('#memories'),card=$('#postcard');
  const video=$('#selfie'),ink=$('#joint'),pen=ink.getContext('2d');
  const poseLabel=$('#pose'),main=$('#handControl'),footer=$('footer');
  const poses={none:'等待入镜',rest:'已识别',open:'张掌',fist:'握拳',pinch:'捏合'};
  const frames=scenes.map((s,i)=>{
    const button=document.createElement('button'),photo=new Image();
    button.setAttribute('aria-label','查看'+s.name);
    photo.alt='';photo.draggable=false;button.hidden=true;
    button.appendChild(photo);tray.appendChild(button);button.onclick=()=>viewPhoto(i);
    return button;
  });
  const world=window.createPointWorld(frames,prefs,field.refresh);
  let stage='shape',index=0,live=false,playing=false,priorPose='',temporary=false,flight=null;
  function picture(s){const scene=s.id;return 'art/'+scene+'.webp';}
  function showFrames(){
    frames.forEach((b,i)=>{if(!b.firstChild.hasAttribute('src'))b.firstChild.src=picture(scenes[i]);});
  }
  function fly(back=false,change=false){
    if(flight){flight.onfinish=null;flight.cancel();flight=null;}
    card.style.pointerEvents=back?'none':'';
    const p=world.card(index);
    if(!p||prefs.motion||!card.animate){card.hidden=back;return;}
    const dx=p.x-card.offsetLeft,dy=p.y-card.offsetTop;
    const small={translate:dx+'px '+dy+'px',scale:String(p.d/card.offsetWidth),rotate:p.angle+'deg',opacity:.35};
    const big={translate:'0px 0px',scale:'1',rotate:'0deg',opacity:1};
    const path=back?[big,small]:[change?{scale:'.85',rotate:'7deg',opacity:.1}:small,big];
    flight=card.animate(path,{duration:back?260:change?240:360,easing:'cubic-bezier(.22,.75,.22,1)'});
    flight.onfinish=()=>{card.hidden=back;flight=null;};
  }
  function update(next){
    const previous=stage;
    stage=next;
    if(stage!=='cloud')temporary=false;
    const focused=stage==='photo';
    if(stage!=='shape')showFrames();
    world.mode(stage!=='shape',focused);
    if(focused){card.hidden=false;fly(false,previous==='photo');}
    else if(previous==='photo')fly(true);
    tray.hidden=focused;
    $('#orbOpen span').textContent=focused?'放回':'散开';
    $('#orbPinch span').textContent=focused?'换图':'看图';
    $('#orbPinch').disabled=stage==='shape';
  }
  function viewPhoto(i){
    index=i;
    const s=scenes[i];
    $('#postcard img').src=picture(s);
    $('#postcard img').alt=s.name;
    $('#postcard b').textContent=s.name;
    $('#postcard small').textContent='0'+(i+1)+'  /  0'+scenes.length;
    update('photo');
  }
  function act(action){
    if(action==='open')update('cloud');
    if(action==='fist')update('shape');
    if(action==='pinch'){
      if(stage==='shape'){toast('先张掌散开，再捏合看图',1800);return;}
      viewPhoto(stage==='photo'?(index+1)%scenes.length:index);
    }
  }
  $('#orbOpen').onclick=()=>act('open');
  $('#orbFist').onclick=()=>act('fist');
  $('#orbPinch').onclick=$('#photoNext').onclick=()=>act('pinch');
  $('#photoBack').onclick=()=>act(playing?'open':'fist');
  $('#orbitExit').onclick=exit;
  $('#poseBar').onclick=$('#touchGuide').onclick=help;
  function hold(){
    if(stage==='shape'){update('cloud');temporary=true;}
  }
  function release(){
    if(temporary&&stage==='cloud')update('shape');
    temporary=false;
  }
  // The same mirror transform and contain fit are used for the video and bones.
  const fingers=[[0,1,2,3,4],[0,5,6,7,8],[5,9,10,11,12],[9,13,14,15,16],[13,17,18,19,20],[17,0]];
  function trace(points){
    const w=video.videoWidth,h=video.videoHeight;
    if(!w||!h)return;
    if(ink.width!==w||ink.height!==h){ink.width=w;ink.height=h;}
    pen.clearRect(0,0,w,h);
    if(!points||points.length!==21)return;
    const r=Math.min(w,h)/160;
    pen.lineJoin='round';pen.lineCap='round';
    pen.beginPath();
    for(const finger of fingers){
      const root=points[finger[0]];
      pen.moveTo(w*root.x,h*root.y);
      for(const id of finger.slice(1))pen.lineTo(w*points[id].x,h*points[id].y);
    }
    pen.lineWidth=r*1.65;pen.strokeStyle='#12182977';pen.stroke();
    pen.lineWidth=r;pen.strokeStyle='#ffdd8bd9';pen.stroke();
    for(let i=0;i<points.length;i++){
      const p=points[i],tip=i===4||i===8;
      pen.beginPath();pen.arc(w*p.x,h*p.y,r*(tip?2.6:1.4),0,Math.PI*2);
      pen.fillStyle=tip?'#9affdb':'#fff7db';pen.fill();
    }
  }
  function observe({pose,action,delta,points}){
    if(!live||dock.hidden)return;
    trace(points);
    if(pose!==priorPose){poseLabel.textContent=poses[pose];priorPose=pose;}
    if(!$('#shade').hidden)return;
    if(delta&&stage!=='photo')world.turn(delta*5.8);
    if(action)act(action);
  }

  function position(){
    const gap=Math.max(9,Math.min(18,innerHeight*.018));
    const bottom=$('#view').getBoundingClientRect().bottom-footer.getBoundingClientRect().top+gap;
    dock.style.setProperty('--above-controls',Math.ceil(bottom)+'px');
    // Fit transient photos into free space. Never reflow the greeting or the video.
    const portrait=innerWidth/innerHeight<1.16;
    const title=$('#inscription').getBoundingClientRect();
    const inset=dock.hidden?{left:innerWidth*.975,top:footer.getBoundingClientRect().top}:dock.getBoundingClientRect();
    const left=portrait?innerWidth*.085:title.right+6;
    const right=portrait?innerWidth*.915:inset.left-7;
    const top=portrait?title.bottom+6:$('header').getBoundingClientRect().bottom+6;
    const edge=portrait?inset.top-7:footer.getBoundingClientRect().top-6;
    const wide=right-left,high=edge-top;
    const cx=(left+right)/2,cy=(top+edge)/2;
    const caption=innerHeight<=660?33:Math.max(42,innerHeight*.074);
    const width=Math.max(98,Math.min(wide*.97,(high-caption)*1.62,innerHeight*.81));
    Object.assign(card.style,{left:cx+'px',top:cy+'px',width:width+'px'});
    world.fit(cx,cy,wide,high);
  }
  if(window.ResizeObserver){
    const observer=new ResizeObserver(position);
    for(const el of [footer,dock,$('#inscription'),$('#resetView')])observer.observe(el);
  }
  window.addEventListener('resize',position);
  function display(mode){
    dock.hidden=false;
    dock.dataset.mode=mode;
    $('#mirror').hidden=$('#poseBar').hidden=mode!=='camera';
    $('#cameraNote').hidden=mode!=='loading'&&mode!=='error';
    $('#tryTouch').hidden=mode!=='error';
    $('#touchDeck').hidden=mode!=='demo';
    const name={camera:'关闭摄像头',demo:'退出体验',loading:'取消开启',error:'关闭提示'}[mode];
    $('#orbitExit').setAttribute('aria-label',name);
    $('#orbitExit').title=main.title=name;
    main.setAttribute('aria-pressed',String(mode!=='error'));
    position();
  }
  function note(text,error=false){
    display(error?'error':'loading');
    $('#cameraNote').textContent=text;
  }
  function setTheme(s){
    release();index=scenes.indexOf(s);
    if(s.id==='christmas')showFrames();
    update('shape');world.start(s.id);
    position();
  }
  function enter(s,withCamera){
    live=withCamera;playing=true;priorPose='';poseLabel.textContent=live?'加载手势':'';
    display(live?'camera':'demo');
    showFrames();world.enabled(true);
    setTheme(s);
  }
  function leave(){
    if(dock.hidden)return;
    const returnFocus=dock.contains(document.activeElement)||card.contains(document.activeElement);
    field.cancelTouches();world.enabled(false);update('shape');
    dock.hidden=true;
    playing=live=false;ink.width=ink.height=1;
    position();
    main.setAttribute('aria-pressed','false');
    main.title='开启摄像头，使用隔空手势';
    if(returnFocus)main.focus({preventScroll:true});
  }
  field.setLayer({get demo(){return playing&&!live;},draw:world.draw,turn:world.turn,
    hit:world.hit,target:world.target,moving:world.moving,hold,release});
  return {enter,leave,note,observe,setTheme,active:()=>!dock.hidden,showing:()=>stage!=='shape',
    escape:()=>stage==='photo'?act(playing?'open':'fist'):playing||!dock.hidden?exit():act('fist')};
};
