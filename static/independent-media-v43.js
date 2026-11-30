/* Independent media controls. Only the local preview is mirrored. */
(() => {
 let microphone=null, cameraPending=false, microphonePending=false, mediaEpoch=0;
 const originalStop=stopStreamLocally, originalMute=toggleMute, originalControls=updateBgmControls;
 const allowed=()=>roomReady&&(userRole==='host'||isCohosting);
 const cameraOn=()=>!!localVideo.srcObject?.getVideoTracks().some(t=>t.readyState==='live');
 const style=document.createElement('style');style.textContent='#localOutputCanvas,.stream-card:not(.screen-share-card) > video{transform:scaleX(-1)}#screenShareBtn{position:static!important;inset:auto!important;flex:0 0 40px;width:40px;height:40px}#muteBtn[aria-pressed="false"]{opacity:.7}';document.head.append(style);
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
   let last=0,detect=0;
   drawCameraFrame=function draw(now){if(!cameraOn())return;renderFrameId=requestAnimationFrame(draw);if(now-last<1000/24||localVideo.readyState<2)return;last=now;localCtx.drawImage(localVideo,0,0,localOutputCanvas.width,localOutputCanvas.height);if(currentFilter!=='none'&&faceMesh&&!isPredicting&&now-detect>80){isPredicting=true;detect=now;faceMesh.send({image:localVideo}).catch(()=>isPredicting=false);}if(currentFilter!=='none'&&meshResults?.multiFaceLandmarks)meshResults.multiFaceLandmarks.forEach(l=>applyCurrentFilter(localCtx,localOutputCanvas.width,localOutputCanvas.height,l));};
   localCtx.drawImage(localVideo,0,0,localOutputCanvas.width,localOutputCanvas.height);filteredCameraStream=localOutputCanvas.captureStream(24);outboundMediaStream.addTrack(selectedCameraVideoTrack());localCard.style.display='flex';if(!document.hidden)renderFrameId=requestAnimationFrame(drawCameraFrame);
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
 const oldClick=handleStreamButtonClick;
 handleStreamButtonClick=function(){if(allowed()){toggleStream();return;}oldClick();};
 new MutationObserver(controls).observe(document.documentElement,{attributes:true,attributeFilter:['data-room-ready']});
 window.addEventListener('livecast:languagechange',controls);
 controls();
})();
