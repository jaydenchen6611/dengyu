'use strict';
// Shared by the local album and the phone. Only re-encoded pixels leave this function.
window.LanternPhotos=(()=>{
  const limit=10;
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
  async function resize(file,task){
    if(file.size>24*1024*1024)throw new RangeError('照片超过 24 MB，请缩小后再选。');
    const type=await format(file);
    if(!type||task.cancelled)throw new Error();
    const img=new Image(),canvas=document.createElement('canvas');
    const source=URL.createObjectURL(file.slice(0,file.size,type));
    task.source=source;
    try{
      img.src=source;
      await img.decode();
      if(task.cancelled)throw new Error();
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
      if(!copy||task.cancelled)throw new Error();
      return {blob:copy,ratio:canvas.width/canvas.height};
    }finally{
      img.removeAttribute('src');
      canvas.width=canvas.height=0;
      if(task.source)URL.revokeObjectURL(task.source);
      task.source=null;
    }
  }

  function abort(task){
    if(!task)return;
    task.cancelled=true;
    if(task.source)URL.revokeObjectURL(task.source);
    task.source=null;
  }
  return {resize,abort,limit};
})();
