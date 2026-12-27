'use strict';
// Only small, re-encoded copies are used by the photo frames. A photo never
// enters the preferences, page address, a form submission or a network API.
window.createSceneAlbum=function({change,picture,view}){
  const $=s=>document.querySelector(s);
  const picker=$('#photoFiles'),choose=$('#choosePhotos'),grid=$('#albumGrid');
  const status=$('#albumStatus'),total=$('#albumCount'),clear=$('#clearPhotos');
  const limit=4,photos=[];
  let job=null;

  // The file picker is a hint, not a format check. Only decode raster images.
  async function format(file){
    const b=new Uint8Array(await file.slice(0,32).arrayBuffer());
    const header=String.fromCharCode(...b);
    if(b[0]===255&&b[1]===216&&b[2]===255)return 'image/jpeg';
    if(header.startsWith('\x89PNG\r\n\x1a\n'))return 'image/png';
    if(header.startsWith('RIFF')&&header.slice(8,12)==='WEBP')return 'image/webp';
    if(header.slice(4,8)==='ftyp'){
      const brand=header.slice(8,12);
      if(/^(avif|avis)$/.test(brand))return 'image/avif';
      if(/^(heic|heix|hevc|hevx|mif1|msf1)$/.test(brand))return 'image/heic';
    }
    return '';
  }
  async function prepare(file,task){
    if(file.size>24*1024*1024)throw new RangeError('照片超过 24 MB，请缩小后再选。');
    const type=await format(file);
    if(!type||task!==job)throw new Error();
    const img=new Image(),canvas=document.createElement('canvas');
    const source=URL.createObjectURL(file.slice(0,file.size,type));
    task.source=source;
    try{
      img.src=source;
      await img.decode();
      if(task!==job)throw new Error();
      const w=img.naturalWidth,h=img.naturalHeight;
      if(!w||!h||w*h>55000000)throw new RangeError('照片分辨率过高，请缩小后再选。');
      const scale=Math.min(1,1600/Math.max(w,h));
      canvas.width=Math.max(1,Math.round(w*scale));
      canvas.height=Math.max(1,Math.round(h*scale));
      const ctx=canvas.getContext('2d');
      ctx.fillStyle='#fff6e6';
      ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(img,0,0,canvas.width,canvas.height);
      const copy=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.9));
      if(!copy||task!==job)throw new Error();
      return {src:URL.createObjectURL(copy),ratio:canvas.width/canvas.height};
    }finally{
      img.removeAttribute('src');
      canvas.width=canvas.height=0;
      if(task.source)URL.revokeObjectURL(task.source);
      task.source=null;
    }
  }

  function controls(){
    const n=photos.length;
    $('#albumIntro').hidden=!!n;
    $('#albumActions').hidden=total.hidden=!n;
    total.textContent='已选 '+n+' / '+limit+' 张';
    choose.hidden=n===limit;
    choose.disabled=!!job;
    choose.classList.toggle('primary',!n);
    choose.querySelector('span').textContent=job?'正在处理…':n?'继续添加':'选择照片';
    document.querySelectorAll('.albumLink small').forEach(el=>el.textContent=n?n+' 张':'选择照片');
    grid.setAttribute('aria-busy',String(!!job));
  }
  function render(){
    grid.replaceChildren();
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
    if(job?.source)URL.revokeObjectURL(job.source);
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
      if(photos.length+task.ready.length===limit){notes.add('最多保留 4 张，其余已跳过。');break;}
      try{
        const photo=await prepare(file,task);
        if(task!==job){URL.revokeObjectURL(photo.src);return;}
        task.ready.push(photo);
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
