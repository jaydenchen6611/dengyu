(() => {
  'use strict';
  const $ = q => document.querySelector(q);
  const $$ = q => Array.from(document.querySelectorAll(q));
  const on = (id, fn) => $(id).addEventListener('click', fn);
  const two = n => String(n).padStart(2, '0');
  const scenes = [
    {id:'plum', name:'梅雪迎春', title:'新春快乐', seal:'丁未', event:'春节', date:'2027-02-06', line:'愿新岁，常欢愉，皆胜意'},
    {id:'christmas', name:'圣诞小镇', title:'Merry Christmas', event:'圣诞节', line:'愿今夜有雪，回家有灯'},
    {id:'river', name:'上元灯会', title:'元宵喜乐', seal:'上元', event:'元宵节', date:'2027-02-20', line:'愿灯火可亲，人月两圆'},
    {id:'aurora', name:'极光跨年', title:'新年快乐', seal:'迎新', event:'元旦', date:'2027-01-01', line:'新的一年，去看更远的风景'}
  ];
  // The first track is the scene's entrance music. File numbers are stable,
  // but all playback controls use positions within the current playlist.
  const playlists = {
    plum: [
      [9,'梅花三弄','筝 · 箫'], [10,'茉莉花','竹笛 · 筝'],
      [1,'梅上月','古筝 · 洞箫'], [5,'山野微光','吉他 · 大提琴']
    ],
    christmas: [
      [11,'铃儿响叮当','八音盒 · 雪铃'], [12,'平安夜','钢琴 · 弦乐'],
      [4,'初雪来信','八音盒 · 钢琴'], [2,'小城灯火','爵士 · 钢琴']
    ],
    river: [
      [13,'紫竹调','竹笛 · 筝'], [14,'凤阳花鼓','弹拨 · 花鼓'],
      [7,'春风入巷','扬琴 · 竹笛'], [3,'归舟','琵琶 · 古琴']
    ],
    aurora: [
      [15,'友谊地久天长','钢琴 · 弦乐'], [16,'蓝色多瑙河','圆舞曲 · 竖琴'],
      [6,'夜航星','电子 · 氛围'], [8,'云间慢步','电钢琴 · 低保真']
    ]
  };
  const fortunes = [
    ['一路顺风','一路有好景，归来有人等'],['岁岁平安','愿你出门有伴，回家有灯'],
    ['花开富贵','春到枝头，好事也在路上'],['万事顺遂','走过的弯路，也开出了花'],
    ['心想事成','念了很久的事，今年有了回音'],['喜相逢','惦记的人，很快就能见面'],
    ['年年有余','日子有余闲，心里有余欢'],['自在安康','睡个好觉，吃顿热饭，常常开怀'],
    ['月常圆','隔山隔海，也能坐到一桌'],['一路生花','一路走来，处处是春天'],
    ['皆可期','慢慢来，好日子还长'],['小团圆','忙了一整年，好好吃顿团圆饭']
  ];
  const gifts = [
    ['一杯热可可','天冷了，给你留一杯刚好的暖意'],
    ['一张回程票','愿每一段归途，都有人等你'],
    ['一只雪球','摇一摇，让喜欢的冬天再来一次'],
    ['一条红围巾','愿有人替你挡住冬天的风'],
    ['一颗星星','愿每个晚归的夜晚，都有光陪你'],
    ['一封来信','想念的人，也刚好想起了你'],
    ['一双手套','愿你握紧的手，一路都暖和'],
    ['一枚松果','把今年的心愿，种进明年春天']
  ];
  const key = 'dengyu.2027.1';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let record = {};
  try { record = JSON.parse(localStorage.getItem(key)) || {}; } catch {}
  const directScene=()=>scenes.find(s=>s.id===location.hash.slice(1));
  const prefs = {
    scene: scenes.some(s => s.id === record.scene) ? record.scene : (document.documentElement.dataset.start || 'plum'),
    time: ['count','clock','none'].includes(record.time) ? record.time : 'count',
    holidayTime: ['count','clock','none'].includes(record.holidayTime) ? record.holidayTime : 'clock',
    snow: record.snow !== false, dim: !!record.dim, gestures: record.gestures !== false,
    motion: typeof record.motion === 'boolean' ? record.motion : reduced.matches,
    lines: Object.fromEntries(scenes.map(s => [s.id, record.lines && typeof record.lines[s.id] === 'string' ? record.lines[s.id].slice(0,20) : ''])),
    volume: Number.isFinite(record.volume) ? Math.max(0,Math.min(100,record.volume)) : 45,
    loop: !!record.loop
  };
  function save() {
    try {localStorage.setItem(key,JSON.stringify(prefs));return true;} catch {return false;}
  }
  let toastTimer;
  function toast(message, ms=2400) {
    const tip = $('#toast');
    tip.textContent = message;
    tip.classList.add('visible');
    clearTimeout(toastTimer);
    toastTimer=setTimeout(()=>tip.classList.remove('visible'),ms);
  }
  let clean=false;
  function setClean(state) {
    clean=state;
    document.body.classList.toggle('clear',state);
    if(state) {$('#air').focus({preventScroll:true});toast('轻触画面恢复界面',1800);}
    else { $('#toast').classList.remove('visible'); }
  }
  on('#hide',()=>setClean(true));
  const field = window.lanternScene({
    prefs, toast, isClear:()=>clean, reveal:()=>setClean(false), hide:()=>setClean(true), swipe,
    gift:()=>open('fortunePaper'),
    blessing:()=>holiday()?['圣诞快乐','心愿成真','一路平安','今夜好梦','岁岁安康'][Math.floor(Math.random()*5)]:fortunes[Math.floor(Math.random()*fortunes.length)][0]
  });
  let current = directScene() || scenes.find(s=>s.id===prefs.scene) || scenes[0];
  const holiday=()=>current.id==='christmas';
  const timeKey=()=>holiday()?'holidayTime':'time';
  const artwork = $('.cover');
  let tracks,activeTrack=0;
  const originalHint=$('.hint').textContent;
  const wording=[
    ['#greeting .suggestions button:nth-child(1)','愿今夜有雪，回家有灯'],
    ['#greeting .suggestions button:nth-child(2)','把这一颗星，送给你'],
    ['#greeting .suggestions button:nth-child(3)','愿你有爱，也有热可可'],
    ['#wishform label','写下心愿，把它送到树顶的星星'],
    ['#wishform small','心愿只在这次许愿时显示'],
    ['#wishform .primary','送上星空'],
    ['#drawAgain','再拆一份'],
    ['[data-time=count]','圣诞倒计时']
  ].map(([sel,copy])=>[$(sel),copy,$(sel).textContent]);
  const actions = [
    ['#fire','fir','点亮星树'],['#wish','shoot','许个愿'],['#fortune','package','拆礼物']
  ].map(([sel,icon,label])=>[$(sel),icon,label,$(sel+' use').getAttribute('href'),$(sel).lastChild.textContent]);
  function syncTheme(){
    const x=holiday();
    $('#inscription').setAttribute('aria-label',x?'圣诞祝福':'新年祝福');
    $('.heading h1:first-child').hidden=x;
    $('.holidayScript').hidden=!x;
    for(const [node,copy,defaultCopy] of wording)node.textContent=x?copy:defaultCopy;
    for(const [button,icon,label,defaultIcon,defaultLabel] of actions) {
      button.lastChild.textContent=x?label:defaultLabel;
      button.querySelector('use').setAttribute('href',x?'#'+icon:defaultIcon);
    }
    $$('.time-head use,.paper>svg use').forEach(u=>u.setAttribute('href',x?'#flake':'#flower'));
    const object=x?'圣诞树':current.id==='river'?'灯楼':current.id==='aurora'?'冰杉':'梅树';
    $$('.handGuide div span')[0].textContent='让'+object+'散开';
    $$('.handGuide div span')[1].textContent='让星光聚回'+object;
    $$('.handGuide div span')[2].textContent='旋转'+object+'或星云';
    $('.hint').textContent='点上方「隔空手势」用摄像头控制场景。'+(x?'也可以点星星看灯光秀，点礼盒拆礼物。':originalHint);
    $('#air').setAttribute('aria-label',x?'按住树身散开，松手聚合，左右拖动旋转。轻触星星点亮灯光，轻触礼盒拆礼物。按回车点亮星树':'轻触放烟花，拖动星光，双指缩放。按回车放烟花');
    enterPlaylist();
    $$('.seg button').forEach(el=>selectState(el,el.dataset.time===prefs[timeKey()]));
  }
  function christmasDate(now) {
    const today=new Date(now+8*3600000).toISOString().slice(0,10);
    const year=Number(today.slice(0,4))+(today.slice(5)>'12-25'?1:0);
    return year+'-12-25';
  }
  let priorDate, timerID=0;
  const spans=$$('#count span');
  function updateTime() {
    const now=Date.now();
    const date=holiday()?christmasDate(now):current.date;
    const left=Math.ceil((Date.parse(date+'T00:00:00+08:00')-now)/1000);
    const mode=prefs[timeKey()];
    const clock=mode==='clock' || left<=0;
    $('#timeBox').hidden=mode==='none';
    $('#clock').hidden=!clock;$('#count').hidden=clock;
    if (clock) {
      const n=new Date(now);
      const day=new Date(now+8*3600000).toISOString().slice(0,10);
      $('#timeLabel').textContent=day===date ? '今天是'+current.event : (n.getMonth()+1)+'月'+n.getDate()+'日  星期'+'日一二三四五六'[n.getDay()];
      $('#clock').textContent=two(n.getHours())+' : '+two(n.getMinutes());
    } else {
      $('#timeLabel').textContent='距离'+(holiday()?date.slice(0,4)+' 年':'')+current.event+'还有';
      [Math.floor(left/86400),Math.floor(left/3600)%24,Math.floor(left/60)%60,left%60].forEach((n,i)=>{
        if(spans[i].textContent!==two(n))spans[i].textContent=two(n);
      });
    }
    if (priorDate===current.id && timerID>0 && timerID<10 && left<=0 && left>-12 && !document.hidden && !prefs.motion) field.show();
    priorDate=current.id;timerID=left;
  }
  function drawGreeting() {
    $('#greet span').textContent=prefs.lines[current.id]||current.line;
  }
  const pageTitle = document.title;
  function applySkin() {
    document.body.dataset.scene=current.id;
    $('#scenes span').textContent=current.name;
    $('#scenes').setAttribute('aria-label','切换场景，当前为'+current.name);
    if(!holiday())$('.heading h1:first-child').textContent=current.title;
    $('#seal').textContent=current.seal||'';
    document.title=current.id==='plum'?pageTitle:current.name+' · '+(holiday()?'互动圣诞树':'2027 '+current.event+'夜景')+'｜灯屿';
    syncTheme();drawGreeting();updateTime();
    const selected=current;
    field.load(selected.id,()=>orbit.setTheme(selected));
  }
  function selectScene(s,replace=false) {
    if(s===current)return;
    current=s;
    if(directScene()){
      // A string of swipes should not fill the browser's Back history.
      if(replace)location.replace('#'+s.id);
      else location.hash=s.id;
    }else prefs.scene=s.id;
    applySkin();save();
  }
  function swipe(kind,step) {
    if(kind==='scene'){
      const i=(scenes.indexOf(current)+step+scenes.length)%scenes.length;
      selectScene(scenes[i],true);
      toast(current.name,1250);
      return;
    }
    const paused=sound.paused;
    if(paused)chooseTrack(activeTrack+step);
    else playAt(activeTrack+step);
    toast((paused?'已选':'切换到')+'《'+tracks[activeTrack][1]+'》',1500);
  }
  const switches=['snow','motion','dim','gestures'];
  function settings() {
    for (const id of switches) $('#'+id).checked=prefs[id];
    $('#shortcuts').hidden=!prefs.gestures;
    document.body.classList.toggle('reduced',prefs.motion);
    document.body.classList.toggle('dim',prefs.dim);
    $$('.seg button').forEach(el=>selectState(el,el.dataset.time===prefs[timeKey()]));
    updateTime();field.refresh();
  }
  function selectState(el,active) {
    el.classList.toggle('active',active);
    el.setAttribute('aria-pressed',String(active));
  }
  for(const id of switches) $('#'+id).onchange=e=>{
    prefs[id]=e.target.checked; settings();save();
  };
  $$('.seg button').forEach(el=>el.onclick=()=>{prefs[timeKey()]=el.dataset.time;settings();save()});
  const sound=$('#sound');
  const list=$('#list');
  const names=['顺序播放','单曲循环'];
  let sleepAt=0,request=0,waitingForInput=false;
  function enterPlaylist(){
    if(tracks===playlists[current.id])return;
    const resume=!sound.paused||sound.ended;
    tracks=playlists[current.id];
    const sleeve=current.id;
    artwork.style.backgroundImage='url(art/'+sleeve+'.webp)';
    artwork.style.backgroundPosition=({plum:'74%',christmas:'82%',river:'73%',aurora:'65%'})[sleeve]+' center';
    list.textContent='';
    tracks.forEach(([,name,type],i)=>{
      const b=document.createElement('button');
      b.innerHTML='<small></small><span>'+name+'</span>'+(i===0?'<small class="defaultSong">默认</small>':'')+'<small>'+type+'</small>';
      b.onclick=()=>{if(i===activeTrack)playPause();else playAt(i)};
      list.appendChild(b);
    });
    // A paused player still needs the new src for device playback controls.
    if(resume)playAt(0,true);
    else chooseTrack(0);
  }
  function chooseTrack(i){
    activeTrack=(i+tracks.length)%tracks.length;
    const path='music/'+two(tracks[activeTrack][0])+'.mp3';
    if(sound.getAttribute('src')!==path || sound.error)sound.src=path;
    paintMusic();
  }
  function paintMusic() {
    const [,name,type]=tracks[activeTrack];
    const playing=!sound.paused && !sound.ended;
    $('.track b').textContent=name;
    $('#instrument').textContent=type;
    $('#toggle use').setAttribute('href',playing?'#pause':'#play');
    $('#toggle').title=playing?'暂停音乐':'播放音乐';
    $('#toggle').setAttribute('aria-label',$('#toggle').title);
    $('#panelToggle').textContent=playing?'暂停':'播放';
    $('#playlist').setAttribute('aria-label','选择背景音乐，当前为'+name);
    $$('#list button').forEach((el,i)=>{
      selectState(el,i===activeTrack);
      el.firstChild.textContent=playing && i===activeTrack?'Ⅱ':two(i+1);
    });
    $('#playMode').textContent=names[+prefs.loop];
    sound.loop=prefs.loop;
  }
  function playAt(i,automatic=false) {
    const call=++request;
    waitingForInput=false;
    chooseTrack(i);
    const p=sound.play();
    paintMusic();
    if(p) p.catch(e=>{
      if(call!==request||e.name==='AbortError') return;
      paintMusic();
      if(automatic&&e.name==='NotAllowedError'){
        waitingForInput=true;
        return;
      }
      toast(e.name==='NotAllowedError'?'请再点一下播放键':'这首曲子加载失败，请重试或换一首');
    });
  }
  function pauseMusic(){
    waitingForInput=false;
    request++;
    sound.pause();
  }
  function playPause() {
    if(sound.paused) playAt(activeTrack);
    else pauseMusic();
  }
  // Give the player buttons their normal click first. A drag on the scene can
  // end without a click, so handle its pointer release in the same gesture.
  function startAfterInput(e){
    if(!waitingForInput||!e.isTrusted||document.hidden||!sound.paused)return;
    if(e.type==='pointerup'&&(e.button!==0||e.target.closest('button')))return;
    if(e.type==='keydown'&&(e.repeat||e.defaultPrevented||e.target.closest('button,input,select')||
      (e.key!=='Enter'&&e.code!=='Space')))return;
    playAt(activeTrack,true);
  }
  sound.onended=()=>{if(sound.ended&&!prefs.loop)playAt(activeTrack+1,true)};
  sound.onpause=sound.onplaying=sound.onplay=paintMusic;
  on('#toggle',playPause);on('#panelToggle',playPause);
  on('#prev',()=>playAt(activeTrack-1));on('#nextSong',()=>playAt(activeTrack+1));
  on('#playMode',()=>{prefs.loop=!prefs.loop;paintMusic();save()});
  let hardwareOnly;
  const setVolume=()=>{
    // Some mobile engines leave HTMLMediaElement.volume at 1.
    const target=prefs.volume/100;
    if(!hardwareOnly){
      try {
        const test = target === 1 ? .99 : target;
        sound.volume=test;
        hardwareOnly=Math.abs(sound.volume-test)>.005;
        if(test!==target)sound.volume=target;
      } catch {hardwareOnly=true;}
    }
    $('.volume').hidden=hardwareOnly;
    $('#deviceVolume').hidden=!hardwareOnly;
    $('#volume').value=prefs.volume;
    $('output').textContent=prefs.volume+'%';
  };
  $('#volume').oninput=e=>{prefs.volume=+e.target.value;setVolume();save()};
  $('#sleep').onchange=e=>{
    sleepAt=+e.target.value ? Date.now()+60000*Number(e.target.value) : 0;
    if(sleepAt)toast(e.target.value+' 分钟后停止播放');
  };
  function tick(){
    if(sleepAt && Date.now()>=sleepAt){
      sleepAt=0;pauseMusic();$('#sleep').value='0';toast('已定时停播');
    }
    if(!document.hidden)updateTime();
  }
  document.addEventListener('visibilitychange',tick);
  setInterval(tick,1000);
  const shade=$('#shade'), view=$('#view');
  let priorFocus, fortune=-1;
  const titles={skin:'切换场景',music:'背景音乐',wishform:'放一盏天灯',greeting:'编辑祝福',fortunePaper:'新年福签',options:'氛围设置',handPanel:'隔空手势',album:'我的照片'};
  const handStart=$('#handStart'),handNote=$('#handFeedback');
  function cameraInfo(){
    const blocked=camera.unavailable();
    handStart.disabled=!camera.busy()&&!!blocked;
    handStart.textContent=camera.busy()?'关闭摄像头':'开启摄像头';
    handNote.classList.toggle('warning',!!blocked);
    handNote.textContent=blocked||(camera.busy()?'点右下角小窗的 × 或顶部「隔空手势」即可关闭。':
      $('#hand-files')?'识别组件已内置。':'首次开启会加载约 22 MB 的手势识别组件。');
  }
  function endHands(){
    if(camera.busy())camera.stop();else orbit.leave();
  }
  const orbit=window.createOrbit({
    prefs,scenes,field,toast,exit:endHands,help:()=>open('handPanel')
  });
  const album=window.createSceneAlbum({
    change:orbit.setPhotos, picture:orbit.picture,
    view(i){close();orbit.viewPhoto(i);$('#photoNext').focus({preventScroll:true});}
  });
  const camera=window.createSceneCamera({
    video:$('#selfie'),observe:orbit.observe,
    status(phase){
      if(phase==='permission')orbit.note('请允许使用摄像头。车内请先驻车。');
      if(phase==='preview')orbit.enter(current,true);
      if(phase==='off')orbit.leave();
      if(!shade.hidden&&!$('#handPanel').hidden)cameraInfo();
    },
    problem:message=>{
      if(document.hidden)return;
      orbit.note(message,true);
      if(!shade.hidden&&!$('#handPanel').hidden)cameraInfo();
    }
  });
  function startCamera(){
    endHands();
    camera.start();
  }
  function touchDemo(){
    close();endHands();orbit.enter(current,false);
  }
  on('#handControl',()=>{if(orbit.active()||camera.busy())endHands();else startCamera();});
  on('#handHelp',()=>{close();open('handPanel');});
  on('#handStart',()=>{close();if(camera.busy())endHands();else startCamera();});
  on('#handDemo',touchDemo);
  on('#tryTouch',touchDemo);
  function drawFortune(){
    const drawPool=holiday()?gifts:fortunes;
    fortune=fortune<0 || fortune>=drawPool.length ? Math.floor(Math.random()*drawPool.length)
      : (fortune+1+Math.floor(Math.random()*(drawPool.length-1)))%drawPool.length;
    $('.paper h3').textContent=drawPool[fortune][0];
    $('.paper p').textContent=drawPool[fortune][1];
    if(!prefs.motion && $('.paper').animate) $('.paper').animate([{opacity:.3,transform:'translateY(6px)'},{opacity:1,transform:'translateY(0)'}],{duration:360,easing:'ease-out'});
  }
  function close() {
    if(shade.hidden)return;
    if(!$('#album').hidden)album.cancel();
    shade.hidden=true;view.removeAttribute('inert');view.removeAttribute('aria-hidden');
    $('#words').value='';
    if(priorFocus)(priorFocus.offsetWidth?priorFocus:$('#config')).focus({preventScroll:true});
    field.refresh();
  }
  function open(id) {
    field.cancelTouches();
    if(shade.hidden)priorFocus=document.activeElement;
    $$('.panel').forEach(el=>el.hidden=el.id!==id);
    const winterTitles={fortunePaper:'你的圣诞礼物',wishform:'向星星许愿'};
    $('#panelTitle').textContent=holiday()&&winterTitles[id]?winterTitles[id]:titles[id];
    if(id==='music')$('#panelTitle').textContent=current.name+' · '+titles.music;
    if(id==='handPanel')cameraInfo();
    if(id==='album')album.open(current,scenes);
    if(id==='greeting')$('#message').value=prefs.lines[current.id]||current.line;
    if(id==='fortunePaper')drawFortune();
    if(id==='skin'){
      const container=$('#skinList');
      container.textContent='';
      scenes.forEach(s=>{
        const b=document.createElement('button');
        b.className='skinOption'; selectState(b,s===current);
        b.style.backgroundImage='linear-gradient(90deg,rgba(2,6,18,.8),transparent 86%),url(art/'+s.id+'.webp)';
        b.innerHTML='<span>'+s.name+'</span><small>'+s.event+' · '+(s.date?s.date.split('-').join('.'):'12.25')+'</small>'+(s===current?'<svg><use href="#check"/></svg>':'');
        b.onclick=()=>{selectScene(s);close();};
        container.appendChild(b);
      });
    }
    shade.hidden=false;
    window.fitLanternSheet?.();
    $('#sheet').scrollTop=0;
    $('.close').focus({preventScroll:true});
    view.setAttribute('inert','');view.setAttribute('aria-hidden','true');
    field.refresh();
  }
  on('.close',close);shade.onclick=e=>{if(e.target===shade)close()};
  $$('[data-panel]').forEach(b=>b.onclick=()=>open(b.dataset.panel));
  $$('.suggestions button').forEach(b=>b.onclick=()=>{b.closest('form').querySelector('input').value=b.textContent;});
  function setGreeting(v) {
    prefs.lines[current.id]=v;
    drawGreeting();
    close();toast(save()?'祝福已更新':'祝福仅本次有效');
  }
  $('#greeting').onsubmit=e=>{e.preventDefault();setGreeting($('#message').value.trim())};
  on('#restoreGreeting',()=>setGreeting(''));
  on('#drawAgain',drawFortune); on('#useFortune',()=>setGreeting((holiday()?gifts:fortunes)[fortune][1]));
  $('#wishform').onsubmit=e=>{
    e.preventDefault();const words=$('#words').value.trim()||$('#words').placeholder;close();field.wish(words);
  };
  on('#fire',()=>field.show());
  on('#resetView',()=>field.reset());
  const isFull=()=>document.fullscreenElement||document.webkitFullscreenElement;
  function fullState(){
    const yes=!!isFull();
    $('#fullscreen use').setAttribute('href',yes?'#small':'#full');
    $('#fullscreen').title=yes?'退出全屏':'全屏';
    $('#fullscreen').setAttribute('aria-label',$('#fullscreen').title);
  }
  document.addEventListener('fullscreenchange',fullState);
  document.addEventListener('webkitfullscreenchange',fullState);
  on('#fullscreen',async()=>{
    try{
      const el=document.documentElement;
      if(isFull())await (document.exitFullscreen||document.webkitExitFullscreen).call(document);
      else await (el.requestFullscreen||el.webkitRequestFullscreen).call(el);
    }catch{
      setClean(true);toast('浏览器未开放全屏，已收起界面。轻触恢复',3000);
    }
  });
  document.addEventListener('keydown',e=>{
    if(!shade.hidden){
      if(e.key==='Escape'){e.preventDefault();close();}
      if(e.key==='Tab'){
        const focusables=$$('#sheet button:not(:disabled),#sheet input,#sheet select,#sheet a[href]').filter(el=>el.offsetWidth>0);
        const first=focusables[0],last=focusables[focusables.length-1];
        if(e.shiftKey && document.activeElement===first){e.preventDefault();last.focus();}
        else if(!e.shiftKey && document.activeElement===last){e.preventDefault();first.focus();}
      }
      return;
    }
    if((orbit.active()||orbit.showing())&&e.key==='Escape'){e.preventDefault();orbit.escape();return;}
    if(e.key==='Escape'){if(clean)setClean(false);else field.reset();return;}
    if(e.metaKey||e.ctrlKey||e.altKey||e.repeat)return;
    if(e.target.closest('button'))return;
    if(e.code==='Space'||e.key==='Enter'){
      e.preventDefault();
      if(clean)setClean(false);else if(e.key==='Enter')field.show();else playPause();
    }
    if(e.key==='h')setClean(!clean);
  });
  window.addEventListener('hashchange',()=>{
    const selected=directScene()||scenes.find(s=>s.id===prefs.scene)||scenes[0];
    if(selected!==current){close();current=selected;applySkin();}
  });
  applySkin();settings();setVolume();fullState();
  for(const type of ['pointerup','click','keydown'])document.addEventListener(type,startAfterInput);
  // Restore the loop mode and volume before starting the scene default. A tab
  // opened in the background starts only on its first foreground visit.
  if(document.hidden){
    document.addEventListener('visibilitychange',function firstVisit(){
      if(document.hidden)return;
      document.removeEventListener('visibilitychange',firstVisit);
      if(!request)playAt(activeTrack,true);
    });
  }else playAt(activeTrack,true);
})();
