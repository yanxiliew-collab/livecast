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
 // edit by yanxi - 原始程式碼（v57.5 修改前，保留備查）：?ixmirror=0 時改顯示輸出畫布（鏡像只能靠網址參數關閉）
 // const style=document.createElement('style');style.textContent=(previewMirror?'#localOutputCanvas{display:none}':'#localPreviewCanvas{display:none}')+'#screenShareBtn{position:static!important;inset:auto!important;flex:0 0 40px;width:40px;height:40px}#muteBtn[aria-pressed="false"]{opacity:.7}';document.head.append(style);
 // edit by yanxi - 修改後的程式碼（v57.5 自拍鏡像開關）：主播一律看 localPreviewCanvas（是否鏡像由「自拍鏡像」開關決定），
 //   localOutputCanvas 只負責 WebRTC 輸出、永遠隱藏；?ixmirror=0 改為「本次載入預設關閉鏡像」（不寫入設定）
 const style=document.createElement('style');style.textContent='#localOutputCanvas{display:none}'+'#screenShareBtn{position:static!important;inset:auto!important;flex:0 0 40px;width:40px;height:40px}#muteBtn[aria-pressed="false"]{opacity:.7}';document.head.append(style);
 // edit by yanxi - 新增（v57.5 自拍鏡像開關）：開關樣式（沿用 action-btn 外觀；手機直向只顯示圖示與開關軌道）
 const mirrorStyle=document.createElement('style');mirrorStyle.textContent=[
  '.mirror-switch{display:inline-flex;align-items:center;gap:7px;flex:0 0 auto;position:relative}',
  '.mirror-switch[hidden]{display:none!important}',
  '.mirror-switch-icon{width:17px;height:17px;flex:0 0 17px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}',
  '.mirror-switch-icon .solid{fill:currentColor}',
  '.mirror-switch-track{position:relative;flex:0 0 30px;width:30px;height:17px;border-radius:999px;background:rgba(148,163,184,.38);transition:background .18s}',
  '.mirror-switch-knob{position:absolute;top:2px;left:2px;width:13px;height:13px;border-radius:50%;background:#e2e8f0;box-shadow:0 1px 2px rgba(0,0,0,.35);transition:transform .18s}',
  '.mirror-switch.on .mirror-switch-track{background:var(--room-accent,#55d6c2)}',
  '.mirror-switch.on .mirror-switch-knob{transform:translateX(13px);background:#fff}',
  '.mirror-switch-hint{position:absolute!important;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0}',
  '.mirror-switch:focus-visible{outline:2px solid var(--room-accent,#55d6c2);outline-offset:2px}',
  // edit by yanxi - 原始程式碼（v57.5 手機測試後修正前，保留備查）：直向只把開關縮小成橫向「圖示＋軌道」（58px），360～390px 手機會把「離開」擠出畫面
  // '@media (max-width:768px) and (orientation:portrait){.mirror-switch{gap:4px;padding:0 6px!important}.mirror-switch-label{display:none}.mirror-switch-icon{width:16px;height:16px;flex-basis:16px}.mirror-switch-track{flex-basis:24px;width:24px;height:14px}.mirror-switch-knob{width:10px;height:10px}.mirror-switch.on .mirror-switch-knob{transform:translateX(10px)}}',
  // '@media (max-width:420px) and (orientation:portrait){.mirror-switch{flex:0 0 30px;width:30px;min-width:30px;flex-direction:column;justify-content:center;gap:3px;padding:0!important}.mirror-switch-icon{width:14px;height:14px;flex:0 0 14px}.mirror-switch-track{flex:0 0 10px;width:18px;height:10px}.mirror-switch-knob{top:2px;left:2px;width:6px;height:6px}.mirror-switch.on .mirror-switch-knob{transform:translateX(8px)}.has-mirror-switch>.select-filter{flex:0 0 120px;flex-basis:120px;width:120px;min-width:120px}}',
  // '@media (max-width:340px) and (orientation:portrait){.mirror-switch{flex-basis:28px;width:28px;min-width:28px}.has-mirror-switch>.select-filter{flex:0 0 100px;flex-basis:100px;width:100px;min-width:100px}}',
  // edit by yanxi - 修改後的程式碼（v57.5 自拍鏡像開關，手機測試後修正）：手機直向操作列原本就沒有多餘空位（濾鏡選單 112～140px 依語言而定），
  //   開關改成與其他圖示按鈕同寬的 30px 直排「圖示在上、小開關在下」；≤420px 時開關顯示期間濾鏡選單縮為 120px（≤340px 為 100px），
  //   用 .actions-bar.has-mirror-switch 提高優先權，才能蓋過英／德／馬來文版本的 130～140px 規則。結果：「離開」按鈕位置與加入開關前相同
  '@media (max-width:768px) and (orientation:portrait){.mirror-switch{flex:0 0 30px;width:30px;min-width:30px;flex-direction:column;justify-content:center;gap:3px;padding:0!important}.mirror-switch-label{display:none}.mirror-switch-icon{width:14px;height:14px;flex:0 0 14px}.mirror-switch-track{flex:0 0 10px;width:18px;height:10px}.mirror-switch-knob{top:2px;left:2px;width:6px;height:6px}.mirror-switch.on .mirror-switch-knob{transform:translateX(8px)}}',
  '@media (max-width:420px) and (orientation:portrait){.actions-bar.has-mirror-switch>.select-filter{flex:0 0 120px;flex-basis:120px;width:120px;min-width:120px}}',
  '@media (max-width:340px) and (orientation:portrait){.mirror-switch{flex-basis:28px;width:28px;min-width:28px}.actions-bar.has-mirror-switch>.select-filter{flex:0 0 100px;flex-basis:100px;width:100px;min-width:100px}}',
  '@media (prefers-reduced-motion:reduce){.mirror-switch-track,.mirror-switch-knob{transition:none}}'
 ].join('');document.head.append(mirrorStyle);
 const localPreviewCanvas=document.createElement('canvas');localPreviewCanvas.id='localPreviewCanvas';localPreviewCanvas.setAttribute('aria-hidden','true');localOutputCanvas.after(localPreviewCanvas);
 const previewCtx=localPreviewCanvas.getContext('2d');
 // 預覽目標：主播看得到預覽時才繪製（視窗被遮住／分頁在背景時略過，節省效能）
 // edit by yanxi - 原始程式碼（v57.5 修改前，保留備查）：只有鏡像模式才有預覽目標
 // const previewTarget=()=>previewMirror&&!document.hidden&&localPreviewCanvas.width?{ctx:previewCtx,canvas:localPreviewCanvas,copy:()=>mirrorToPreview(localPreviewCanvas.width,localPreviewCanvas.height)}:null;
 // edit by yanxi - 修改後的程式碼（v57.5 自拍鏡像開關）：預覽一律繪製；mirror 記錄本格是否鏡像（本格內固定，切換開關從下一格生效）
 // edit by yanxi - 原始程式碼（v57.5 測試中修正前，保留備查）：帳號只在 controls()／按下開關時同步，開播第一格可能沿用載入時（尚未登入）的設定
 // const previewTarget=()=>{if(document.hidden||!localPreviewCanvas.width)return null;const mirror=selfieMirror;return {ctx:previewCtx,canvas:localPreviewCanvas,mirror,copy:()=>copyToPreview(localPreviewCanvas.width,localPreviewCanvas.height,mirror)};};
 // edit by yanxi - 修改後的程式碼（v57.5 自拍鏡像開關）：每格先確認帳號（只是字串比對，帳號沒變時不讀 localStorage）
 const previewTarget=()=>{if(document.hidden||!localPreviewCanvas.width)return null;syncMirrorOwner();const mirror=selfieMirror;return {ctx:previewCtx,canvas:localPreviewCanvas,mirror,copy:()=>copyToPreview(localPreviewCanvas.width,localPreviewCanvas.height,mirror)};};
 // 把目前的輸出畫面水平翻轉複製到預覽（攝影機、濾鏡、附著在臉上的污漬／塗鴉跟著鏡像；文字等之後另外補畫）
 function mirrorToPreview(W,H){previewCtx.save();previewCtx.setTransform(-1,0,0,1,W,0);previewCtx.globalCompositeOperation='copy';previewCtx.drawImage(localOutputCanvas,0,0,W,H);previewCtx.restore();}
 // edit by yanxi - 新增（v57.5 自拍鏡像開關）：依開關複製到預覽。關閉鏡像時以單位矩陣原樣複製（每格整張覆蓋，不殘留上一種模式的畫面或 transform）
 function copyToPreview(W,H,mirror){if(mirror){mirrorToPreview(W,H);return;}previewCtx.save();previewCtx.setTransform(1,0,0,1,0,0);previewCtx.globalCompositeOperation='copy';previewCtx.drawImage(localOutputCanvas,0,0,W,H);previewCtx.restore();}
 // edit by yanxi - 新增（v57.5 自拍鏡像開關）：設定 selfieMirrorEnabled。
 //   - 專案的帳號個人化設定只有主題（users.theme 欄位＋/api/user/theme），沒有通用的設定儲存；因此依帳號分開存在此瀏覽器的 localStorage：
 //     鍵名 livecast_selfieMirrorEnabled:<帳號（小寫，帳號不分大小寫）>，值 'true'／'false'；未登入（訪客）使用 guest。
 //   - 沒有既存設定、或讀取失敗（例如瀏覽器封鎖儲存空間）時一律為開啟，且不會丟出例外影響直播啟動。
 const MIRROR_PREF='livecast_selfieMirrorEnabled';
 const mirrorAccount=()=>{try{return authToken&&userName?String(userName).toLowerCase():'guest';}catch(_){return 'guest';}};
 const mirrorKey=account=>MIRROR_PREF+':'+encodeURIComponent(account);
 function readSelfieMirror(account){try{return localStorage.getItem(mirrorKey(account))!=='false';}catch(_){return true;}}
 function saveSelfieMirror(account,on){try{localStorage.setItem(mirrorKey(account),on?'true':'false');}catch(_){}}
 let mirrorOwner=mirrorAccount(),selfieMirror=previewMirror?readSelfieMirror(mirrorOwner):false;
 // edit by yanxi - 新增（v57.5 自拍鏡像開關）：?ixmirror=0 讓「本次載入」維持關閉（不寫入設定），直到使用者自己按下開關
 let mirrorUrlOff=!previewMirror;
 // 帳號改變（登入狀態不同）時重新讀取該帳號的設定，避免沿用上一個帳號的選擇
 // edit by yanxi - 原始程式碼（v57.5 測試中修正前，保留備查）：帳號在腳本載入後才確定時，?ixmirror=0 會被該帳號已儲存的設定蓋掉
 // function syncMirrorOwner(){const owner=mirrorAccount();if(owner!==mirrorOwner){mirrorOwner=owner;selfieMirror=readSelfieMirror(owner);}}
 // edit by yanxi - 修改後的程式碼（v57.5 自拍鏡像開關）：切換帳號時讀取該帳號設定，但 ?ixmirror=0 仍保持本次關閉
 function syncMirrorOwner(){const owner=mirrorAccount();if(owner!==mirrorOwner){mirrorOwner=owner;selfieMirror=mirrorUrlOff?false:readSelfieMirror(owner);renderSelfieMirror();}}
 // edit by yanxi - 新增（v57.5 自拍鏡像開關）：畫面設定區（濾鏡選單旁）的開關；顯示條件與濾鏡選單相同（主播／連麥者開啟攝影機時）
 const MIRROR_HINT='開啟後，只有你自己看到的攝影機預覽會左右鏡像，觀眾看到的畫面不受影響。';
 const mirrorSwitch=document.createElement('button');mirrorSwitch.type='button';mirrorSwitch.id='selfieMirrorBtn';mirrorSwitch.className='action-btn mirror-switch';mirrorSwitch.hidden=true;
 mirrorSwitch.setAttribute('role','switch');mirrorSwitch.setAttribute('aria-label','自拍鏡像');mirrorSwitch.setAttribute('aria-describedby','selfieMirrorHint');mirrorSwitch.title=MIRROR_HINT;
 mirrorSwitch.innerHTML='<svg class="mirror-switch-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v18" stroke-dasharray="2 2.5"/><path class="solid" d="M9.5 7 3.5 17h6z"/><path d="M14.5 7l6 10h-6z"/></svg><span class="mirror-switch-label">自拍鏡像</span><span class="mirror-switch-track" aria-hidden="true"><span class="mirror-switch-knob"></span></span><span class="mirror-switch-hint" id="selfieMirrorHint"></span>';
 mirrorSwitch.querySelector('#selfieMirrorHint').textContent=MIRROR_HINT;
 filterSelect.after(mirrorSwitch);
 function renderSelfieMirror(){mirrorSwitch.setAttribute('aria-checked',String(selfieMirror));mirrorSwitch.classList.toggle('on',selfieMirror);}
 // edit by yanxi - 原始程式碼（v57.5 手機測試後修正前，保留備查）
 // function syncSelfieMirrorSwitch(can,cam){syncMirrorOwner();mirrorSwitch.hidden=!can||!cam;renderSelfieMirror();}
 // edit by yanxi - 修改後的程式碼（v57.5 自拍鏡像開關）：開關顯示時在操作列加上 has-mirror-switch，讓手機版縮小濾鏡選單
 function syncSelfieMirrorSwitch(can,cam){syncMirrorOwner();mirrorSwitch.hidden=!can||!cam;mirrorSwitch.parentElement?.classList.toggle('has-mirror-switch',!mirrorSwitch.hidden);renderSelfieMirror();}
 // 切換只改變 selfieMirror（下一格合成時套用到預覽）：不碰攝影機、PeerConnection、captureStream、臉部追蹤或互動事件
 mirrorSwitch.addEventListener('click',()=>{
  // edit by yanxi - 原始程式碼（v57.5 測試中修正前，保留備查）
  // syncMirrorOwner();selfieMirror=!selfieMirror;saveSelfieMirror(mirrorOwner,selfieMirror);renderSelfieMirror();
  // edit by yanxi - 修改後的程式碼（v57.5 自拍鏡像開關）：使用者親自切換後，?ixmirror=0 的「本次關閉」即失效
  syncMirrorOwner();mirrorUrlOff=false;selfieMirror=!selfieMirror;saveSelfieMirror(mirrorOwner,selfieMirror);renderSelfieMirror();
  try{triggerToast(selfieMirror?'自拍鏡像已開啟：只有你自己看到的攝影機預覽會左右鏡像，觀眾看到的畫面不受影響。':'自拍鏡像已關閉：你的攝影機預覽恢復正常方向，觀眾看到的畫面不受影響。');}catch(_){}
 });
 renderSelfieMirror();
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
  // edit by yanxi - 新增（v57.5 自拍鏡像開關）：與濾鏡選單相同的顯示條件
  syncSelfieMirrorSwitch(can,cam);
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
