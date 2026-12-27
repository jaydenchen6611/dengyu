'use strict';
(()=>{
  const $=s=>document.querySelector(s);
  let invite=location.hash.slice(1);
  // Do not keep a usable invitation in the browser's current history entry.
  try{history.replaceState(null,'',location.pathname);}catch{location.hash='';}
  // Scanning again can reuse this tab with only a new fragment.
  window.addEventListener('hashchange',()=>{
    if(/^#[\w-]{43}$/.test(location.hash))location.reload();
  });
  const connect=$('#connect'),pick=$('#pick'),send=$('#send'),quit=$('#quit');
  const input=$('#files'),list=$('#thumbs'),review=$('#review'),notice=$('#notice');
  const bar=$('#progress'),code=$('#codeBox'),privacy=$('#privacy');
  let session,available=0,task,locked=false;
  const items=[];
  function title(head,detail){$('#title').textContent=head;$('#hint').textContent=detail;}
  function clear(){
    window.LanternPhotos.abort(task);task=null;input.value='';
    for(const item of items)URL.revokeObjectURL(item.url);
    items.length=0;list.replaceChildren();notice.textContent='';
  }
  function end(head,detail){
    session?.close();session=null;invite='';clear();
    for(const node of [connect,pick,send,code,review,quit,bar,privacy])node.hidden=true;
    $('#digits').textContent='';$('#home').hidden=false;$('#art').hidden=false;
    $('main').classList.remove('active');title(head,detail);
  }
  const stop=()=>end('连接已断开','如需传图，请在大屏上重新生成二维码。');
  function refresh(){
    list.replaceChildren();
    items.forEach((item,i)=>{
      const slot=document.createElement('div'),img=new Image(),del=document.createElement('button');
      img.alt='第 '+(i+1)+' 张照片';img.src=item.url;img.draggable=false;
      del.setAttribute('aria-label','移除第 '+(i+1)+' 张照片');
      del.innerHTML='<span aria-hidden="true">×</span>';del.disabled=!!task||locked;
      del.onclick=()=>{
        if(task||locked)return;
        URL.revokeObjectURL(items.splice(i,1)[0].url);notice.textContent='';refresh();
        (list.children[Math.min(i,items.length-1)]?.lastChild||pick).focus({preventScroll:true});
      };
      slot.append(img,del);list.appendChild(slot);
    });
    const n=items.length;
    title('选择要传的照片','本次最多 '+available+' 张。请先核对大屏上的四位数字。');
    review.hidden=false;pick.hidden=n>=available;pick.disabled=!!task;
    pick.classList.toggle('secondary',!!n);
    pick.textContent=task?'正在处理…':n?'继续添加':'选择照片';
    send.hidden=!n;send.disabled=!!task;send.textContent='发送 '+n+' 张';
  }
  const unsupported=window.LanternTransfer.support();
  if(!/^[\w-]{43}$/.test(invite))end('请从大屏扫码','在灯屿底部点「我的照片」，选择「手机扫码传图」，再生成二维码。');
  else if(unsupported)end('无法使用直传',unsupported);
  else connect.hidden=false;
  connect.onclick=()=>{
    if(!invite||session)return;
    connect.hidden=true;quit.hidden=false;
    title('正在测试直连…','连接成功后，就可以选择照片。');
    session=window.LanternTransfer.begin({
      invite,
      paired(digits,room){
        available=room;$('#digits').textContent=digits;code.hidden=false;
        $('main').classList.add('active');$('#art').hidden=true;
        privacy.textContent='手机会先缩小照片，不发送原文件和文件名。大屏确认接收后才开始传图。';
        quit.textContent='断开连接';refresh();
      },
      progress(n,total){
        title('正在发送 '+n+' / '+total+' 张','传图时请不要锁屏或切换应用。');
        bar.max=total;bar.value=n;bar.hidden=false;code.hidden=true;
      },
      success(){end('照片已送达','已在大屏打开 '+items.length+' 张照片。用完后，请在大屏的「我的照片」里清空。');},
      error(msg){end('未能完成配对或传图',msg);}
    });
    invite='';
  };
  quit.onclick=stop;
  pick.onclick=()=>{
    if(task||locked||!session)return;
    try{input.click();}catch{notice.textContent='请用手机系统浏览器打开。';}
  };
  input.onchange=async()=>{
    const files=Array.from(input.files);input.value='';
    if(!files.length||!session||task||locked)return;
    const job=task={},notes=new Set();notice.textContent='';refresh();
    for(const file of files){
      if(items.length>=available){notes.add('本次最多 '+available+' 张，已跳过其余照片。');break;}
      try{
        const {blob}=await window.LanternPhotos.resize(file,job);
        if(task!==job)return;
        if(blob.size>window.LanternTransfer.maxBytes)throw new RangeError('照片太大，请缩小再选。');
        items.push({blob,url:URL.createObjectURL(blob)});
      }catch(e){
        if(task!==job)return;
        notes.add(e instanceof RangeError?e.message:'有照片无法打开，请换用 JPG、PNG 或 WebP。');
      }
    }
    task=null;notice.textContent=Array.from(notes).join(' ');refresh();
  };
  send.onclick=()=>{
    if(locked||task||!session||!items.length)return;
    locked=true;
    review.hidden=pick.hidden=send.hidden=privacy.hidden=true;
    title('请在大屏确认接收','核对两边的数字，点大屏上的「接收 '+items.length+' 张」。');
    quit.textContent='取消发送';
    session.send(items.map(item=>item.blob));
  };
  window.addEventListener('pagehide',stop);
  document.addEventListener('visibilitychange',()=>document.body.classList.toggle('mask',document.hidden));
})();
