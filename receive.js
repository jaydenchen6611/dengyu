'use strict';
// Receiver UI is installed only in the website. The offline HTML stays local.
window.createPhotoReceiver=function({available,done}){
  const $=id=>document.getElementById(id);
  const pane=$('pairPane'),home=$('albumHome'),start=$('pairPhotos'),make=$('makeCode');
  const title=$('pairTitle'),note=$('pairNote'),canvas=$('pairCode'),clock=$('pairTime');
  const match=$('matchCode'),take=$('takePhotos'),bar=$('pairProgress'),back=$('backAlbum');
  const allow=$('allowBoost');
  let session=null,tick;
  function erase(){
    clearInterval(tick);clock.hidden=true;canvas.hidden=true;
    canvas.width=canvas.height=1;
  }
  function stop(){
    erase();session?.close();session=null;
    pane.hidden=true;home.hidden=false;match.textContent='';
    $('panelTitle').textContent='我的照片';
  }
  function show(text,detail,code=''){
    erase();match.hidden=!code;match.textContent=code;
    bar.hidden=make.hidden=take.hidden=allow.hidden=true;
    title.textContent=text;note.textContent=detail;
    $('sheet').scrollTop=0;
  }
  function qr(url){
    show('用手机相机扫码','请用系统浏览器打开，连接期间保持两个页面在前台。');
    const matrix=window.qrcode(0,'M');matrix.addData(url,'Byte');matrix.make();
    const n=matrix.getModuleCount(),scale=10;
    canvas.width=canvas.height=(n+8)*scale;
    const ctx=canvas.getContext('2d');
    ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.fillStyle='#07132d';
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      if(matrix.isDark(y,x))ctx.fillRect((x+4)*scale,(y+4)*scale,scale,scale);
    }
    const expires=Date.now()+120000;
    const update=()=>{clock.textContent=Math.max(0,Math.ceil((expires-Date.now())/1000))+' 秒后失效 · 请勿分享';};
    canvas.hidden=clock.hidden=false;update();tick=setInterval(update,1000);
  }
  function status(step){
    // Keep the same invitation until it expires or a channel actually opens.
    const copy={
      direct:['手机已扫码，正在直连','请保持两个页面打开，连接后再选择照片。'],
      permission:['手机请求增强直连','点允许后，本机会向 Cloudflare 的 STUN 服务查询公网 IP 和端口。照片只在两台设备间传输。'],
      enhanced:['正在尝试增强直连','请保持两个页面打开，核对码出现后再选图。'],
      retry:['暂时没有连上','二维码仍有效。可在手机重试，或选择「增强直连」。'],
      enhancedRetry:['增强直连未接通','可在手机重试，也可换用两台设备都能连接的 Wi-Fi。']
    };
    [title.textContent,note.textContent]=copy[step];
    allow.hidden=step!=='permission';
    back.textContent=allow.hidden?'取消配对':'拒绝并断开';
  }
  // Validate the JPEG's dimensions before allocating a decoder for peer input.
  async function receive(blob,task){
    const v=new DataView(await blob.slice(0,65536).arrayBuffer());
    if(v.getUint16(0)!==0xffd8)throw Error();
    for(let p=2;p+9<v.byteLength;){
      if(v.getUint8(p)!==255)break;
      const kind=v.getUint8(p+1),size=v.getUint16(p+2);
      if(size<2||kind===218)break;
      if(kind===192||kind===194){
        const w=v.getUint16(p+7),h=v.getUint16(p+5);
        if(size<8||!w||!h||w>1600||h>1600)break;
        return window.LanternPhotos.resize(blob,task);
      }
      p+=size+2;
    }
    throw Error();
  }
  start.onclick=()=>{
    if(!available())return;
    home.hidden=true;pane.hidden=false;$('panelTitle').textContent='手机扫码传图';
    const blocked=window.LanternTransfer.support();
    if(blocked)show('当前无法直传',blocked);
    else{
      show('连接同一 Wi-Fi 或手机热点','生成二维码时，PeerJS 会看到 IP 和临时连接信息。手机开热点时，若普通直连失败，可在手机选择「增强直连」。照片不经服务器。');
      make.hidden=false;make.textContent='生成二维码';
    }
    back.textContent='返回相册';(blocked?back:make).focus({preventScroll:true});
  };
  make.onclick=()=>{
    if(session||!available())return;
    show('正在连接配对服务…','本次最多可接收 '+available()+' 张照片。');
    back.textContent='取消配对';back.focus({preventScroll:true});
    session=window.LanternTransfer.begin({
      available:available(),qr,receive,status,
      paired(code){
        show('手机已连接','请在手机上选择照片并点发送。',code);
        back.textContent='断开连接';
      },
      ask(n){
        show('手机想发送 '+n+' 张照片','核对手机上的数字，确认一致再接收。',match.textContent);
        take.hidden=false;take.textContent='接收 '+n+' 张';back.textContent='拒绝';
      },
      progress(n,total){
        show('正在接收 '+n+' / '+total+' 张','请保持两个页面打开。');
        bar.hidden=false;bar.max=total;bar.value=n;back.textContent='取消接收';
      },
      error(reason){
        session=null;
        const T=window.LanternTransfer;
        show(reason===T.expired?'配对已过期':reason===T.service?'配对服务连接失败':'连接已结束',reason);
        make.hidden=false;make.textContent='重新配对';back.textContent='返回相册';
      },
      success(items){stop();done(items);}
    });
  };
  allow.onclick=()=>session?.allowBoost();
  take.onclick=()=>session?.accept();
  back.onclick=()=>{stop();start.focus({preventScroll:true});};
  function controls(n,busy){start.hidden=n>=window.LanternPhotos.limit;start.disabled=busy;}
  return {stop,controls};
};
