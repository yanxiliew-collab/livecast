/* Independent media controls. Only the local preview is mirrored. */
(() => {
 let microphone=null, cameraPending=false, microphonePending=false, mediaEpoch=0;
 const originalStop=stopStreamLocally, originalMute=toggleMute, originalControls=updateBgmControls;
 const allowed=()=>roomReady&&(userRole==='host'||isCohosting);
 const cameraOn=()=>!!localVideo.srcObject?.getVideoTracks().some(t=>t.readyState==='live');
 // edit by yanxi - 原始程式碼（v57.4 修改前，保留備查）：輸出畫布與所有遠端攝影機影片都以 CSS 水平鏡像顯示；
 //   畫布內的文字（SPLAT! 等）、名稱標籤、Emoji 因此在主播預覽與觀眾畫面上都左右顛倒，觀眾看到的主播也是鏡像
 // const style=document.createElement('style');style.textContent='#localOutputCanvas,.stream-card:not(.screen-share-card) > video{transform:scaleX(-1)}#screenShareBtn{position:static!important;inset:auto!important;flex:0 0 40px;width:40px;height:40px}#muteBtn[aria-pressed="false"]{opacity:.7}';document.head.append(style);
 // edit by yanxi - 修改後的程式碼（v57.4 方向修正）：不再用 CSS 鏡像任何畫面，自拍預覽與輸出方向分開管理。
 //   1) WebRTC 輸出（localOutputCanvas）與觀眾畫面：真實方向，文字、Emoji、名稱標籤正常。
 //   2) 主播自拍預覽：另一個 localPreviewCanvas，每格把輸出畫面水平翻轉複製過來，再由 LiveCastInteractive 以正確方向補畫文字／Emoji
 //      （只鏡像位置，不翻轉圖案）。網址加 ?ixmirror=0 時不做自拍鏡像，主播直接看輸出畫面。
 const previewMirror=(()=>{try{return new URLSearchParams(location.search).get('ixmirror')!=='0';}catch(_){return true;}})();
 const style=document.createElement('style');style.textContent=(previewMirror?'#localOutputCanvas{display:none}':'#localPreviewCanvas{display:none}')+'#screenShareBtn{position:static!important;inset:auto!important;flex:0 0 40px;width:40px;height:40px}#muteBtn[aria-pressed="false"]{opacity:.7}';document.head.append(style);
 const localPreviewCanvas=document.createElement('canvas');localPreviewCanvas.id='localPreviewCanvas';localPreviewCanvas.setAttribute('aria-hidden','true');localOutputCanvas.after(localPreviewCanvas);
 const previewCtx=localPreviewCanvas.getContext('2d');
 // 預覽目標：主播看得到預覽時才繪製（視窗被遮住／分頁在背景時略過，節省效能）
 const previewTarget=()=>previewMirror&&!document.hidden&&localPreviewCanvas.width?{ctx:previewCtx,canvas:localPreviewCanvas,copy:()=>mirrorToPreview(localPreviewCanvas.width,localPreviewCanvas.height)}:null;
 // 把目前的輸出畫面水平翻轉複製到預覽（攝影機、濾鏡、附著在臉上的污漬／塗鴉跟著鏡像；文字等之後另外補畫）
 function mirrorToPreview(W,H){previewCtx.save();previewCtx.setTransform(-1,0,0,1,W,0);previewCtx.globalCompositeOperation='copy';previewCtx.drawImage(localOutputCanvas,0,0,W,H);previewCtx.restore();}
 const screenButton=document.getElementById('screenShareBtn');muteBtn.after(screenButton);
 async function ensurePublisher(){
  if(isStreaming){await micAudioContext?.resume();return;}
  const Audio=window.AudioContext||window.webkitAudioContext;
  micAudioContext=new Audio();audioMixDestination=micAudioContext.createMediaStreamDestination();
  outboundMediaStream=new MediaStream(audioMixDestination.stream.getAudioTracks());isStreaming=true;isMuted=true;
  await micAudioContext.resume();
  if(!allowed()){originalStop();throw Error('Room is no longer available');}
  socket.send(JSON.stringify({type:'video_start',sender:userName}));knownUsers.forEach(name=>offerTo(name));
 }
 function controls(){
  const can=allowed(),cam=cameraOn();
  muteBtn.style.display=can?'inline-flex':'none';muteBtn.classList.toggle('danger',!microphone||isMuted);muteBtn.setAttribute('aria-pressed',String(!!microphone&&!isMuted));muteBtn.title=microphone&&!isMuted?'麥克風啟用中':'麥克風已靜音';muteBtn.setAttribute('aria-label',muteBtn.title);
  filterSelect.hidden=!can||!cam;filterSelect.disabled=!can||!cam;
  speechCaptionBtn.hidden=userRole!=='host'||!microphone||isMuted;
  screenButton.hidden=!can||!navigator.mediaDevices?.getDisplayMedia;
  if(can){const labels={'zh-TW':['開啟攝影機','關閉攝影機'],en:['Turn camera on','Turn camera off'],de:['Kamera einschalten','Kamera ausschalten'],ms:['Hidupkan kamera','Matikan kamera']};const label=(labels[window.LiveCastI18n?.language]||labels.en)[cam?1:0];streamBtn.dataset.i18nIgnore='true';streamBtn.innerText=label;streamBtn.title=label;streamBtn.setAttribute('aria-label',streamBtn.title);streamBtn.setAttribute('aria-pressed',String(cam));}
 }
 updateBgmControls=function(){originalControls();controls();};
 updateScreenShareControl=function(){screenButton.hidden=!allowed()||!navigator.mediaDevices?.getDisplayMedia;screenButton.disabled=screenSharePending;screenButton.setAttribute('aria-pressed',String(!!screenShareStream));screenButton.title=screenShareStream?'停止分享螢幕':'分享螢幕';screenButton.setAttribute('aria-label',screenButton.title);};
 function stopCamera(){
  cancelAnimationFrame(renderFrameId);drawCameraFrame=null;
  localVideo.srcObject?.getTracks().forEach(t=>{t.onended=null;t.stop();});localVideo.srcObject=null;
  filteredCameraStream?.getTracks().forEach(t=>t.stop());filteredCameraStream=null;
  outboundMediaStream?.getVideoTracks().forEach(t=>outboundMediaStream.removeTrack(t));
  localCard.style.display='none';currentFilter='none';filterSelect.value='none';meshResults=null;isPredicting=false;
  // edit by yanxi - 新增：主播關閉攝影機時，清除所有互動特效、追蹤與人體分割狀態（模型保留以便重新開鏡後再次使用）
  window.LiveCastInteractive?.resetHost();
  // edit by yanxi - 新增（v57.3 遮擋修復）：關閉攝影機時停止影格驅動排程（攝影機軌道複本一併停止）
  window.LiveCastFramePump?.stop();
  rebuildScreenPeers();updateBgmControls();updateGridLayout();
 }
 toggleStream=async function(){
  if(!allowed()||cameraPending)return;if(cameraOn()){stopCamera();return;}
  cameraPending=true;const epoch=mediaEpoch;let capture;
  try{
   capture=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:960},height:{ideal:540},frameRate:{ideal:24,max:30}},audio:false});
   if(epoch!==mediaEpoch||!allowed()){capture.getTracks().forEach(t=>t.stop());return;}
   await ensurePublisher();localVideo.srcObject=capture;await localVideo.play();
   if(epoch!==mediaEpoch||!allowed()){capture.getTracks().forEach(t=>t.stop());return;}
   localOutputCanvas.width=Math.min(localVideo.videoWidth||960,960);localOutputCanvas.height=Math.round(localOutputCanvas.width*(localVideo.videoHeight||540)/(localVideo.videoWidth||960));
   // edit by yanxi - 新增（v57.4 方向修正）：自拍預覽畫布與輸出畫布同尺寸（版面顯示大小相同）
   localPreviewCanvas.width=localOutputCanvas.width;localPreviewCanvas.height=localOutputCanvas.height;
   let last=0,detect=0;
   // edit by yanxi - 原始程式碼（修改前，保留備查）：Face Mesh 只在濾鏡不是 none 時執行
   // drawCameraFrame=function draw(now){if(!cameraOn())return;renderFrameId=requestAnimationFrame(draw);if(now-last<1000/24||localVideo.readyState<2)return;last=now;localCtx.drawImage(localVideo,0,0,localOutputCanvas.width,localOutputCanvas.height);if(currentFilter!=='none'&&faceMesh&&!isPredicting&&now-detect>80){isPredicting=true;detect=now;faceMesh.send({image:localVideo}).catch(()=>isPredicting=false);}if(currentFilter!=='none'&&meshResults?.multiFaceLandmarks)meshResults.multiFaceLandmarks.forEach(l=>applyCurrentFilter(localCtx,localOutputCanvas.width,localOutputCanvas.height,l));};
   // edit by yanxi - 修改後的程式碼：
   //   1) Face Mesh 依「濾鏡 或 互動特效需求」啟動（濾鏡為 none 時互動特效仍可追蹤臉部）；推論節流間隔由引擎依實測延遲調整。
   //   2) 互動特效由 LiveCastInteractive.composeHostFrame 合成進 localOutputCanvas（= captureStream(24) 送往 WebRTC 的畫面）。
   //   3) 仍是同一個 requestAnimationFrame 迴圈、同一個 24 FPS 節流；沒有特效時輸出與原本完全相同。
   // edit by yanxi - 新增（v57.3 遮擋修復）：主播端影格驅動排程（static/host-frame-pump.js）
   const pump=window.LiveCastFramePump||null;
   // edit by yanxi - 原始程式碼（v57.3 修改前，保留備查）：
   // drawCameraFrame=function draw(now){
   //  if(!cameraOn())return;renderFrameId=requestAnimationFrame(draw);if(now-last<1000/24||localVideo.readyState<2)return;last=now;
   // edit by yanxi - 修改後的程式碼（v57.3 遮擋修復）：
   //   pumped=true 代表由攝影機影格觸發（LiveCastFramePump，已節流到 24 FPS），此時不排 requestAnimationFrame；
   //   影格驅動運作中，其他地方排入的 requestAnimationFrame（例如既有 visibilitychange）呼叫進來時直接返回，不會形成第二個迴圈。
   //   不支援影格驅動時，與原本完全相同（requestAnimationFrame + 24 FPS 節流）。
   drawCameraFrame=function draw(now,pumped){
    if(!cameraOn())return;if(!pumped){if(pump&&pump.active)return;renderFrameId=requestAnimationFrame(draw);if(now-last<1000/24)return;}if(localVideo.readyState<2)return;last=now;
    const ix=window.LiveCastInteractive,W=localOutputCanvas.width,H=localOutputCanvas.height,filterOn=currentFilter!=='none';
    const wantFace=filterOn||!!(ix&&ix.needsFaceTracking(now));
    if(wantFace&&!faceMesh)initFaceMesh();
    if(isPredicting&&now-detect>4000)isPredicting=false; // 推論卡住保護：避免永遠不再送出偵測
    const gap=ix?ix.faceDetectInterval(now,filterOn):80;
    if(wantFace&&faceMesh&&!isPredicting&&now-detect>gap){isPredicting=true;detect=now;if(ix)ix.noteFaceSend(now);faceMesh.send({image:localVideo}).catch(()=>isPredicting=false);}
    const drawFilter=()=>{if(filterOn&&meshResults?.multiFaceLandmarks)meshResults.multiFaceLandmarks.forEach(l=>applyCurrentFilter(localCtx,W,H,l));};
    // edit by yanxi - 原始程式碼（v57.4 修改前，保留備查）：
    // if(ix)ix.composeHostFrame({ctx:localCtx,canvas:localOutputCanvas,video:localVideo,width:W,height:H,now,drawFilter});
    // else{localCtx.drawImage(localVideo,0,0,W,H);drawFilter();}
    // edit by yanxi - 修改後的程式碼（v57.4 方向修正）：同一次合成同時更新自拍預覽（preview）。
    //   引擎先畫攝影機與附著在臉上的特效 → 翻轉複製到預覽 → 再把文字／Emoji 以正確方向畫到輸出與預覽。
    const preview=previewTarget();
    if(ix)ix.composeHostFrame({ctx:localCtx,canvas:localOutputCanvas,video:localVideo,width:W,height:H,now,drawFilter,preview});
    else{localCtx.drawImage(localVideo,0,0,W,H);drawFilter();if(preview)preview.copy();}
    // edit by yanxi - 新增（v57.3 遮擋修復）：合成完成，請 captureStream(0) 送出這一格（合成影格與送出影格一一對應）
    if(pump)pump.composed(now);
   };
   // edit by yanxi - 原始程式碼（v57.3 修改前，保留備查）：
   // localCtx.drawImage(localVideo,0,0,localOutputCanvas.width,localOutputCanvas.height);filteredCameraStream=localOutputCanvas.captureStream(24);outboundMediaStream.addTrack(selectedCameraVideoTrack());localCard.style.display='flex';if(!document.hidden)renderFrameId=requestAnimationFrame(drawCameraFrame);
   // edit by yanxi - 修改後的程式碼（v57.3 遮擋修復）：仍是同一個 localOutputCanvas（主播預覽＝WebRTC 來源）。
   //   支援時：captureStream(0)+requestFrame()，並以攝影機影格驅動 drawCameraFrame，主播視窗被遮住／在背景時仍持續合成與送出；
   //   不支援或啟動失敗時：維持原本 captureStream(24)（或 requestFrame 模式）+ requestAnimationFrame。
   localCtx.drawImage(localVideo,0,0,localOutputCanvas.width,localOutputCanvas.height);filteredCameraStream=pump?pump.createOutputStream(localOutputCanvas):localOutputCanvas.captureStream(24);
   // edit by yanxi - 新增（v57.4 方向修正）：開鏡第一格也更新自拍預覽（避免預覽空白一格）
   {const p0=previewTarget();if(p0)p0.copy();}
   const pumpOn=!!pump&&pump.start(capture.getVideoTracks()[0],t=>{if(drawCameraFrame)drawCameraFrame(t,true);});
   outboundMediaStream.addTrack(selectedCameraVideoTrack());localCard.style.display='flex';if(!pumpOn&&!document.hidden)renderFrameId=requestAnimationFrame(drawCameraFrame);
   capture.getVideoTracks()[0].onended=()=>{if(localVideo.srcObject===capture)stopCamera();};
   rebuildScreenPeers();updateBgmControls();updateGridLayout();
  }catch(e){capture?.getTracks().forEach(t=>t.stop());triggerToast(window.LiveCastI18n?.t('裝置存取失敗: '+e.message)||e.message);}finally{cameraPending=false;}
 };
 toggleMute=async function(){
  if(!allowed()||microphonePending)return;
  if(microphone){originalMute();microphone.getAudioTracks().forEach(t=>t.enabled=!isMuted);controls();return;}
  microphonePending=true;const epoch=mediaEpoch;let capture;
  try{capture=await navigator.mediaDevices.getUserMedia({video:false,audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}});if(epoch!==mediaEpoch||!allowed()){capture.getTracks().forEach(t=>t.stop());return;}await ensurePublisher();if(epoch!==mediaEpoch||!allowed()){capture.getTracks().forEach(t=>t.stop());return;}microphone=capture;micSource=micAudioContext.createMediaStreamSource(capture);micGainNode=micAudioContext.createGain();micGainNode.gain.value=1;micSource.connect(micGainNode);micGainNode.connect(audioMixDestination);isMuted=false;capture.getAudioTracks()[0].onended=()=>{microphone=null;isMuted=true;micSource?.disconnect();controls();};updateBgmControls();}
  catch(e){capture?.getTracks().forEach(t=>t.stop());triggerToast(window.LiveCastI18n?.t('裝置存取失敗: '+e.message)||e.message);}finally{microphonePending=false;}
 };
 // getDisplayMedia must remain the first asynchronous call in its click handler.
 const oldScreen=toggleScreenShare;
 toggleScreenShare=async function(){
  if(screenShareStream){await oldScreen();return;}
  if(!allowed()||screenSharePending)return;
  if(!isStreaming){
   // AudioContext creation is synchronous; capture picker still opens within this gesture.
   const Audio=window.AudioContext||window.webkitAudioContext;micAudioContext=new Audio();audioMixDestination=micAudioContext.createMediaStreamDestination();outboundMediaStream=new MediaStream(audioMixDestination.stream.getAudioTracks());isStreaming=true;isMuted=true;
   socket.send(JSON.stringify({type:'video_start',sender:userName}));
  }
  await oldScreen();updateBgmControls();
 };
 stopStreamLocally=function(){mediaEpoch++;microphone?.getTracks().forEach(t=>{t.onended=null;t.stop();});microphone=null;originalStop();controls();};
 // edit by yanxi - 新增：停止串流／離開房間／斷線時，同步清除互動特效狀態（包裝既有函式，不改動原實作）
 const stopStreamWithoutInteractive=stopStreamLocally;stopStreamLocally=function(){stopStreamWithoutInteractive();window.LiveCastInteractive?.resetHost();};
 // edit by yanxi - 新增（v57.3 遮擋修復）：停止串流／離開房間／斷線時同步停止影格驅動排程（包裝既有函式，不改動原實作）
 const stopStreamWithoutPump=stopStreamLocally;stopStreamLocally=function(){window.LiveCastFramePump?.stop();stopStreamWithoutPump();};
 const oldClick=handleStreamButtonClick;
 handleStreamButtonClick=function(){if(allowed()){toggleStream();return;}oldClick();};
 new MutationObserver(controls).observe(document.documentElement,{attributes:true,attributeFilter:['data-room-ready']});
 window.addEventListener('livecast:languagechange',controls);
 controls();
})();
