'use strict';
// Receiver UI is installed only in the website. The offline HTML stays local.
window.createPhotoReceiver=function({available,done}){
  const $=id=>document.getElementById(id);
  const pane=$('pairPane'),home=$('albumHome'),start=$('pairPhotos'),make=$('makeCode');
  const title=$('pairTitle'),note=$('pairNote'),canvas=$('pairCode'),clock=$('pairTime');
  const match=$('matchCode'),take=$('takePhotos'),bar=$('pairProgress'),back=$('backAlbum');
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
    bar.hidden=make.hidden=take.hidden=true;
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
      show('先让两台设备连上同一 Wi-Fi','也可以让车机连手机热点。生成二维码将连接 PeerJS 配对服务，对方可见 IP 和临时连接信息。照片只在设备间直传。');
      make.hidden=false;make.textContent='生成二维码';
    }
    back.textContent='返回相册';(blocked?back:make).focus({preventScroll:true});
  };
  make.onclick=()=>{
    if(session||!available())return;
    show('正在检查直连条件…','本次最多可接收 '+available()+' 张照片。');
    back.textContent='取消配对';back.focus({preventScroll:true});
    session=window.LanternTransfer.begin({
      available:available(),qr,receive,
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
        session=null;show('未能完成配对或传图',reason);
        make.hidden=false;make.textContent='重新配对';back.textContent='返回相册';
      },
      success(items){stop();done(items);}
    });
  };
  take.onclick=()=>session?.accept();
  back.onclick=()=>{stop();start.focus({preventScroll:true});};
  function controls(n,busy){start.hidden=n>=window.LanternPhotos.limit;start.disabled=busy;}
  return {stop,controls};
};
