'use strict';
// The album retains only temporary object URLs. Never persist a selected file.
window.createSceneAlbum=function({change,picture,view}){
  const $=s=>document.querySelector(s);
  const picker=$('#photoFiles'),choose=$('#choosePhotos'),grid=$('#albumGrid');
  const status=$('#albumStatus'),total=$('#albumCount'),clear=$('#clearPhotos');
  const {limit,resize,abort}=window.LanternPhotos,photos=[];
  let job=null;
  const receiver=window.createPhotoReceiver?.({
    available:()=>job?0:limit-photos.length,
    done(items){
      if(job||!items.length||photos.length+items.length>limit)return;
      const start=photos.length;
      for(const {blob,ratio} of items)photos.push({src:URL.createObjectURL(blob),ratio});
      render();view(start);
    }
  });

  function controls(){
    const n=photos.length;
    $('#albumIntro').hidden=!!n;
    $('#albumActions').hidden=total.hidden=!n;
    total.textContent='已选 '+n+' / '+limit+' 张';
    choose.hidden=n===limit;
    receiver?.controls(n,!!job);
    choose.disabled=!!job;
    choose.classList.toggle('primary',!n&&!receiver);
    choose.querySelector('span').textContent=job?'正在处理…':n?'继续添加':'选择照片';
    document.querySelectorAll('.albumLink small').forEach(el=>el.textContent=n?n+' 张':'选择照片');
    grid.setAttribute('aria-busy',String(!!job));
  }
  function render(){
    grid.replaceChildren();
    grid.classList.toggle('many',photos.length>4);
    photos.forEach((photo,i)=>{
      const slot=document.createElement('div'),open=document.createElement('button');
      const remove=document.createElement('button'),img=new Image();
      img.alt='';img.draggable=false;img.src=photo.src;
      open.appendChild(img);open.className='photoThumb';
      open.setAttribute('aria-label','查看第 '+(i+1)+' 张照片');
      open.onclick=()=>view(i);
      remove.className='removePhoto';
      remove.setAttribute('aria-label','移除第 '+(i+1)+' 张照片');
      remove.innerHTML='<svg class="sm" aria-hidden="true"><use href="#close"/></svg>';
      remove.onclick=()=>{
        discard(i,1);
        const next=grid.children[Math.min(i,photos.length-1)];
        (next?next.lastChild:choose).focus({preventScroll:true});
      };
      slot.append(open,remove);grid.appendChild(slot);
    });
    controls();
    change(photos.slice());
  }
  function cancel(){
    picker.value='';
    receiver?.stop();
    abort(job);
    if(job){
      for(const photo of job.ready)URL.revokeObjectURL(photo.src);
      job.source=null;job=null;controls();
    }
    status.textContent='';
  }
  function discard(from,count){
    cancel();
    const removed=photos.splice(from,count);
    render();
    for(const item of removed)URL.revokeObjectURL(item.src);
  }
  clear.onclick=()=>{discard(0,photos.length);choose.focus({preventScroll:true});};
  $('#viewPhotos').onclick=()=>view(0);
  choose.onclick=()=>{
    status.textContent='';
    try{picker.click();}
    catch{status.textContent='浏览器无法打开相册，请用手机或电脑浏览器选择。';}
  };
  picker.onchange=async()=>{
    const files=Array.from(picker.files);
    picker.value='';
    if(!files.length||job)return;
    const task=job={ready:[]};
    const notes=new Set();
    status.textContent='';controls();
    // Bound peak memory on phones by decoding one photo at a time.
    for(const file of files){
      if(photos.length+task.ready.length===limit){notes.add('最多保留 '+limit+' 张，其余已跳过。');break;}
      try{
        const {blob,ratio}=await resize(file,task);
        if(task!==job)return;
        task.ready.push({src:URL.createObjectURL(blob),ratio});
      }catch(error){
        if(task!==job)return;
        notes.add(error instanceof RangeError?error.message:
          '有照片无法打开，请换用 JPG、PNG 或 WebP。');
      }
    }
    job=null;
    if(task.ready.length){photos.push(...task.ready);render();}else controls();
    status.textContent=Array.from(notes).join(' ');
    if(choose.hidden)$('#viewPhotos').focus({preventScroll:true});
  };
  function open(current,scenes){
    const others=scenes.filter(s=>s!==current);
    const prints=[others[0],others[1],current];
    document.querySelectorAll('.prints img').forEach((img,i)=>{
      const src=picture(prints[i]);
      if(img.getAttribute('src')===src)return;
      img.hidden=true;
      img.onload=()=>{img.hidden=false;};
      img.src=src;
    });
    controls();
  }
  // Navigation can put this document into the back/forward cache. A plain
  // visibility change can just be the OS picker opening, so don't clear there.
  window.addEventListener('pagehide',()=>photos.length?discard(0,photos.length):cancel());
  window.addEventListener('pageshow',()=>{picker.value='';});
  document.addEventListener('visibilitychange',()=>{
    document.documentElement.classList.toggle('maskPhotos',document.hidden);
  });
  return {open,cancel};
};
