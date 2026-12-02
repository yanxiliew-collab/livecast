# YANXI_EDIT_LOG — LiveCast v57 AR 互動特效擴充

> 本檔記錄本次開發（LiveCast v57：灌酒／捏捏頭／臉部塗鴉／Emoji 砸主播）的**每一項**程式修改。
> 所有新增、修改、停用的程式碼在原始檔中都標記了 `edit by yanxi`；被修改的既有程式碼一律以註解保留原文，**沒有直接刪除任何既有程式碼**。

## 0. 總覽

| # | 修改檔案 | 修改類型 | 位置（目前行號） | 摘要 |
|---|---|---|---|---|
| 1 | `static/interactive-effects.js` | 新增（新檔案） | 全檔 | AR 互動特效引擎（主播端合成 + 觀眾端 Pointer Events） |
| 2 | `static/interactive-effects.css` | 新增（新檔案） | 全檔 | 選單區塊、預覽動畫、工具列、擷取層、按住回饋 |
| 3 | `static/independent-media-v43.js` | 新增 | 34–35 | 關閉攝影機時清除互動特效狀態 |
| 4 | `static/independent-media-v43.js` | **修改**（原碼保留為註解） | 48–65 | `drawCameraFrame`：Face Mesh 依特效需求啟動、特效合成進 `localOutputCanvas` |
| 5 | `static/independent-media-v43.js` | 新增 | 91–92 | 包裝 `stopStreamLocally`，停止串流時清除特效 |
| 6 | `index.html` | **修改**（原碼保留為註解） | 6–8 | `i18n.js` 快取版本號 |
| 7 | `index.html` | 新增 | 854–855 | 載入 `interactive-effects.css` |
| 8 | `index.html` | 新增 | 920–928 | 「互動特效」選單內新增 AR 互動特效區塊（4 個按鈕） |
| 9 | `index.html` | 新增 | 993–994 | 載入 `interactive-effects.js` |
| 10 | `index.html` | 新增 | 1412–1413 | 登入失效時結束互動工具 |
| 11 | `index.html` | 新增 | 1468–1469 | WebSocket 斷線時終止觀眾端互動 |
| 12 | `index.html` | **修改**（原碼保留為註解） | 1506–1516 | `auth_required` 加入 `interactive` scope |
| 13 | `index.html` | 新增 | 1558–1559 | 角色確定後通知引擎 |
| 14 | `index.html` | 新增 | 1671–1672 | 主播 `video_stop` 時結束觀眾端工具 |
| 15 | `index.html` | 新增 | 1692–1706 | 處理 `interactive_effect`／`interactive_notice`／`interactive_status` |
| 16 | `index.html` | 新增 | 3489–3507 | `LiveCastInteractive.init(...)` 依賴注入初始化 |
| 17 | `index.html` | **修改**（原碼保留為註解） | 3509–3511 | `independent-media-v43.js` 快取版本號 |
| 18 | `main.py` | 新增 | 19–20 | `import re` |
| 19 | `main.py` | 新增 | 347–500 | 互動特效白名單、`TokenBucket`、連線狀態、封包驗證、逾時代送 end |
| 20 | `main.py` | 新增 | 517–518 | 每條連線建立 `InteractiveConnectionState` |
| 21 | `main.py` | 新增 | 522–523 | 保留原始封包長度 `raw_length` |
| 22 | `main.py` | **修改**（原碼保留為註解） | 529–543 | 封包類型白名單加入 `interactive_effect` |
| 23 | `main.py` | 新增 | 545–547 | 每個封包檢查逾時的互動 session |
| 24 | `main.py` | 新增 | 589–655 | `interactive_effect` 處理：登入、大小、座標、頻率、session、只轉送主播、聊天室提示 |
| 25 | `main.py` | 新增 | 861–865 | 連線結束（含網路中斷）時代送 end 給主播 |
| 26 | `static/i18n.js` | 新增 | 804–860 | 新介面文字：英文／德文／馬來文 |
| 27 | `static/i18n.js` | 新增 | 894–895 | 聊天室提示模板「使用互動 [特效名稱]」 |
| 28 | `README.md` | 新增＋**修改**（原碼保留為註解） | 18–21、70–83、99–101、103–126 | 專案結構、現行檔案對照表（直播間列）、Git Branch 規範、程式碼修改紀錄規範 |
| 29 | `YANXI_EDIT_LOG.md` | 新增（新檔案） | 全檔 | 本修改紀錄 |

**停用的既有功能：無。** 本次沒有停用或移除任何既有函式、事件監聽器、UI、CSS 或功能邏輯；被修改的 6 行既有內容（#4、#6、#12、#17、#22 的程式碼，以及 #28 的 README 表格列）原文皆以註解保留在修改處附近。

**提交紀錄（分支 `feat/ar-interactive-effects`）：**

| Commit | 內容 |
|---|---|
| `17c31ee` | AR 互動特效主要實作（#1–#27、#29），以及 README 初版說明 |
| 本次 README 整理 commit | 依專案維護規範更新 README（#28）並同步本紀錄 |

**檢閱 `main.py` diff 的注意事項：** 原始 `main.py`（第 224–243 行，`invalidate_user_sessions` 到 `change_password`）本來就含有 20 個 `\r\r\n`（雙 CR）行尾，Git 因此把它判定為非文字檔。本次已確認這 20 行的位元組與原檔完全相同（未改動）。請用 `git diff --text main.py` 檢視差異（結果為 247 行新增、1 行修改）。本紀錄的 `main.py` 行號依 Git／grep 計算（只以 `\n` 換行）；VS Code 等會把單獨的 `\r` 也當成換行的編輯器，在第 224 行之後顯示的行號會多 20 行。

---

## 1. `static/interactive-effects.js`（新檔案）

| 項目 | 內容 |
|---|---|
| 標記 | edit by yanxi（檔頭說明＋每個區塊各有 `edit by yanxi - 新增：…` 標記，共 28 處） |
| 修改檔案 | `static/interactive-effects.js` |
| 修改類型 | 新增 |
| 原始內容 | （無，新檔案） |
| 新內容 | 完整檔案即為新內容。主要區塊：① 白名單常數（需與 `main.py` 一致）② 依賴注入介面 ③ **臉部追蹤層**：讀取既有 Face Mesh `meshResults`，EMA 時間平滑、每幀位置插值、遺失 1.2 秒內保留、重新出現時直接對齊 ④ **Delaunay 三角化 + 重心座標**錨點（臉部塗鴉／污漬貼附臉部）＋背面剔除 ⑤ **人體追蹤層**：按需動態載入 MediaPipe Tasks Vision `PoseLandmarker`（0.10.14、lite 模型、GPU 失敗改 CPU），同時輸出人體 landmarks 與人物分割遮罩；推論以獨立 `setTimeout` 排程，依實測成本自動降頻；載入失敗時以臉部幾何推估人物區域（降級，不會退化成整畫面晃動）⑥ **背景補洞板**（push-pull 金字塔補洞）⑦ **頭部局部形變**：WebGL mesh warp（無 WebGL 時 Canvas 2D 三角形 mesh），權重只在頭部橢圓內、下巴以下為 0；有分割遮罩時只形變人物像素並以背景板補洞 ⑧ **人物晃動**：分割遮罩切出人物圖層 + 背景板補洞，只位移人物 ⑨ 粒子系統、污漬（錨定臉或身體）⑩ 四種特效（灌酒／捏捏頭／臉部塗鴉／Emoji 攻擊）⑪ 主播端 session 管理（start/update/end、1.5 秒逾時、22 秒上限、同時數量上限、主執行緒卡頓時暫停逾時、逾時後恢復）⑫ `composeHostFrame` 合成管線 ⑬ 觀眾端：選單、工具列、Pointer Events + pointer capture、正規化座標（object-fit／黑邊／水平鏡像）、節流、心跳、pointercancel／blur／hidden／斷線終止 ⑭ 公開介面 `window.LiveCastInteractive` |
| 修改原因 | 需求要求以獨立模組擴充四種互動式 AR 特效，並以清楚的初始化介面整合進既有系統，不重寫既有直播流程。 |
| 影響範圍 | 只在 `index.html` 呼叫 `init` 與 `independent-media-v43.js` 的 `drawCameraFrame` 呼叫時生效。**沒有特效時** `composeHostFrame` 只做原本的 `drawImage` + 濾鏡（快速路徑）。不建立攝影機串流、不建立 Video、不建立第二個攝影機 `requestAnimationFrame` 迴圈。 |

## 2. `static/interactive-effects.css`（新檔案）

| 項目 | 內容 |
|---|---|
| 標記 | edit by yanxi（檔頭＋各區塊 `/* edit by yanxi - 新增：… */`） |
| 修改檔案 | `static/interactive-effects.css` |
| 修改類型 | 新增 |
| 原始內容 | （無，新檔案） |
| 新內容 | 選單區塊（沿用 `.gift-menu-*`／`.gift-choice` 與主題變數 `--ui-*`）、選取／按壓狀態、4 個預覽動畫、浮動工具列（手機版改放影像下方，避免擋住頭部）、擷取層（`touch-action: none`、禁止長按選單與選取）、按住回饋（準心、蓄力圈、丟出動畫）、主播端「清除互動」按鈕、`prefers-reduced-motion`。另外明確覆寫既有 `.stream-card canvas { background:#000 }`，避免本機回饋畫布蓋黑直播影像。 |
| 修改原因 | 新 UI 樣式需與既有互動特效選單一致，並支援桌面與手機。 |
| 影響範圍 | 所有選擇器皆以 `.lc-ix-` 前綴，不覆寫既有元件樣式（唯一例外是限定在 `.stream-card .lc-ix-ghost` 的新元素）。 |

## 3. `static/independent-media-v43.js` — 關閉攝影機時清除特效（新增）

| 項目 | 內容 |
|---|---|
| 標記 | `// edit by yanxi - 新增：主播關閉攝影機時，清除所有互動特效、追蹤與人體分割狀態（模型保留以便重新開鏡後再次使用）` |
| 修改檔案 | `static/independent-media-v43.js`（`stopCamera()` 內，第 34–35 行） |
| 修改類型 | 新增 |
| 原始內容 | （無；插入在 `localCard.style.display='none';…isPredicting=false;` 與 `rebuildScreenPeers();…` 之間，前後原碼未改動） |
| 新內容 | `window.LiveCastInteractive?.resetHost();` |
| 修改原因 | 需求：主播關閉攝影機時確實清除辨識與特效狀態；重新開鏡後可再次使用。 |
| 影響範圍 | 只清除互動特效引擎的狀態；`?.` 確保引擎未載入時不影響原流程。 |

## 4. `static/independent-media-v43.js` — `drawCameraFrame`（修改）

| 項目 | 內容 |
|---|---|
| 標記 | `// edit by yanxi - 原始程式碼（修改前，保留備查）…`／`// edit by yanxi - 修改後的程式碼：…` |
| 修改檔案 | `static/independent-media-v43.js`（第 48–65 行） |
| 修改類型 | 修改（原碼以註解保留於第 49 行） |
| 原始內容 | 見下方 |
| 新內容 | 見下方 |
| 修改原因 | ① 原本 Face Mesh 只在 `currentFilter !== 'none'` 時執行，濾鏡為「無」時互動特效無法辨識臉部；② 特效必須合成進 `localOutputCanvas`（`captureStream(24)` 的來源），而不是另一層 DOM；③ 不可建立第二個繪製迴圈。 |
| 影響範圍 | 主播端直播畫面。仍是同一個 `requestAnimationFrame`、同一個 24 FPS 節流；沒有特效時輸出與原本相同、Face Mesh 節流仍是 80ms。新增推論卡住保護（`isPredicting` 超過 4 秒自動重置）。 |

原始內容：
```javascript
drawCameraFrame=function draw(now){if(!cameraOn())return;renderFrameId=requestAnimationFrame(draw);if(now-last<1000/24||localVideo.readyState<2)return;last=now;localCtx.drawImage(localVideo,0,0,localOutputCanvas.width,localOutputCanvas.height);if(currentFilter!=='none'&&faceMesh&&!isPredicting&&now-detect>80){isPredicting=true;detect=now;faceMesh.send({image:localVideo}).catch(()=>isPredicting=false);}if(currentFilter!=='none'&&meshResults?.multiFaceLandmarks)meshResults.multiFaceLandmarks.forEach(l=>applyCurrentFilter(localCtx,localOutputCanvas.width,localOutputCanvas.height,l));};
```
新內容：
```javascript
drawCameraFrame=function draw(now){
 if(!cameraOn())return;renderFrameId=requestAnimationFrame(draw);if(now-last<1000/24||localVideo.readyState<2)return;last=now;
 const ix=window.LiveCastInteractive,W=localOutputCanvas.width,H=localOutputCanvas.height,filterOn=currentFilter!=='none';
 const wantFace=filterOn||!!(ix&&ix.needsFaceTracking(now));
 if(wantFace&&!faceMesh)initFaceMesh();
 if(isPredicting&&now-detect>4000)isPredicting=false; // 推論卡住保護：避免永遠不再送出偵測
 const gap=ix?ix.faceDetectInterval(now,filterOn):80;
 if(wantFace&&faceMesh&&!isPredicting&&now-detect>gap){isPredicting=true;detect=now;if(ix)ix.noteFaceSend(now);faceMesh.send({image:localVideo}).catch(()=>isPredicting=false);}
 const drawFilter=()=>{if(filterOn&&meshResults?.multiFaceLandmarks)meshResults.multiFaceLandmarks.forEach(l=>applyCurrentFilter(localCtx,W,H,l));};
 if(ix)ix.composeHostFrame({ctx:localCtx,canvas:localOutputCanvas,video:localVideo,width:W,height:H,now,drawFilter});
 else{localCtx.drawImage(localVideo,0,0,W,H);drawFilter();}
};
```

## 5. `static/independent-media-v43.js` — 停止串流時清除特效（新增）

| 項目 | 內容 |
|---|---|
| 標記 | `// edit by yanxi - 新增：停止串流／離開房間／斷線時，同步清除互動特效狀態（包裝既有函式，不改動原實作）` |
| 修改檔案 | `static/independent-media-v43.js`（第 91–92 行，原 `stopStreamLocally=function(){…}` 那一行之後） |
| 修改類型 | 新增 |
| 原始內容 | （無；原本的 `stopStreamLocally` 覆寫行完全未改動） |
| 新內容 | `const stopStreamWithoutInteractive=stopStreamLocally;stopStreamLocally=function(){stopStreamWithoutInteractive();window.LiveCastInteractive?.resetHost();};` |
| 修改原因 | 離開房間、WebSocket 斷線、`stream_ended` 都會呼叫 `stopStreamLocally`；需確保離開房間後不留下動畫與追蹤狀態。 |
| 影響範圍 | 先完整執行原本的停止流程，再清除特效狀態。 |

## 6. `index.html` — `i18n.js` 快取版本號（修改）

| 項目 | 內容 |
|---|---|
| 標記 | `<!-- edit by yanxi - 原始程式碼（修改前，保留備查）：… -->`／`<!-- edit by yanxi - 修改後的程式碼：… -->` |
| 修改檔案 | `index.html`（第 6–8 行） |
| 修改類型 | 修改（原碼以 HTML 註解保留） |
| 原始內容 | `<script src="/static/i18n.js?v=20261117-v36"></script>` |
| 新內容 | `<script src="/static/i18n.js?v=57-1"></script>` |
| 修改原因 | `i18n.js` 新增翻譯，需避免瀏覽器使用舊快取。 |
| 影響範圍 | 只影響直播間頁面的快取；`lobby.html` 未修改。 |

## 7. `index.html` — 載入新樣式（新增）

| 項目 | 內容 |
|---|---|
| 標記 | `<!-- edit by yanxi - 新增：AR 互動特效樣式（選單、工具列、按住回饋） -->` |
| 修改檔案 | `index.html`（第 854–855 行，`gift-effects-v2.css` 之後） |
| 修改類型 | 新增 |
| 原始內容 | （無） |
| 新內容 | `<link rel="stylesheet" href="/static/interactive-effects.css?v=57-4">` |
| 修改原因 | 載入新模組樣式。 |
| 影響範圍 | 只新增 `.lc-ix-*` 樣式。 |

## 8. `index.html` — 互動特效選單新增 AR 區塊（新增）

| 項目 | 內容 |
|---|---|
| 標記 | `<!-- edit by yanxi - 新增：AR 互動特效（灌酒／捏捏頭／臉部塗鴉／Emoji 攻擊），沿用既有 gift-choice 樣式 -->` |
| 修改檔案 | `index.html`（`#giftMenuOverlay` 內，原有 6 個禮物按鈕的 `.gift-menu-grid` 之後，第 920–928 行） |
| 修改類型 | 新增 |
| 原始內容 | （無；原有 6 個禮物按鈕完全未改動） |
| 新內容 | 標題「AR 互動特效」、說明文字，以及 4 個 `button.gift-choice.lc-ix-choice[data-ix-effect]`（🍾 灌酒／🖐️ 捏捏頭／✍️ 臉部塗鴉／🍅 Emoji 攻擊），預覽 SVG 由引擎填入 |
| 修改原因 | 需求：在原有「互動特效」選單中擴充，不另做一套介面。 |
| 影響範圍 | 新按鈕使用 `data-ix-effect`（不是 `data-gift`），不會被 `gift-effects-v2.js` 的預覽填充或 `sendActionNotice` 誤觸。 |

## 9. `index.html` — 載入引擎（新增）

| 項目 | 內容 |
|---|---|
| 標記 | `<!-- edit by yanxi - 新增：AR 互動特效引擎（主播端合成 + 觀眾端 Pointer Events） -->` |
| 修改檔案 | `index.html`（第 993–994 行，`gift-effects-v2.js` 之後、主程式 `<script>` 之前） |
| 修改類型 | 新增 |
| 原始內容 | （無） |
| 新內容 | `<script src="/static/interactive-effects.js?v=57-4"></script>` |
| 修改原因 | 讓主程式在結尾呼叫 `init`，並讓 `independent-media-v43.js` 的繪製迴圈可使用引擎。 |
| 影響範圍 | 引擎檔案只定義 `window.LiveCastInteractive`，在 `init` 前不做任何事。 |

## 10. `index.html` — 登入失效時結束互動工具（新增）

| 項目 | 內容 |
|---|---|
| 標記 | `// edit by yanxi - 新增：登入失效時結束互動工具` |
| 修改檔案 | `index.html`（`invalidateRoomAuthentication()` 內，第 1412–1413 行） |
| 修改類型 | 新增 |
| 原始內容 | （無） |
| 新內容 | `window.LiveCastInteractive?.exitEffect();` |
| 修改原因 | 登入失效後不可繼續送出互動事件，也不可殘留按住狀態。 |
| 影響範圍 | 僅觀眾端互動工具。 |

## 11. `index.html` — WebSocket 斷線時終止互動（新增）

| 項目 | 內容 |
|---|---|
| 標記 | `// edit by yanxi - 新增：連線中斷時立即終止觀眾端按住中的互動（主播端由 stopStreamLocally 清除特效狀態）` |
| 修改檔案 | `index.html`（`socket.onclose` 內，第 1468–1469 行） |
| 修改類型 | 新增 |
| 原始內容 | （無） |
| 新內容 | `window.LiveCastInteractive?.onConnectionLost();` |
| 修改原因 | 需求：網路中斷時必須終止互動。伺服器端也會在連線結束時代送 end 給主播（#25）。 |
| 影響範圍 | 觀眾端工具列關閉並提示「連線中斷，互動特效已停止。」 |

## 12. `index.html` — `auth_required` 加入 `interactive` scope（修改）

| 項目 | 內容 |
|---|---|
| 標記 | `// edit by yanxi - 原始程式碼（修改前，保留備查）`／`// edit by yanxi - 修改後的程式碼：…` |
| 修改檔案 | `index.html`（`socket.onmessage` 的 `auth_required` 分支，第 1506–1516 行） |
| 修改類型 | 修改（原碼以註解保留） |
| 原始內容 | 見下方 |
| 新內容 | 見下方 |
| 修改原因 | 伺服器對訪客的互動特效回覆 `scope: "interactive"`，需與聊天／禮物一樣引導登入。 |
| 影響範圍 | 原有 5 個 scope 行為不變。 |

原始內容：
```javascript
if (["chat", "gift", "caption", "cohost", "session"].includes(packet.scope)) {
    openAuthGate(packet.message);
    return;
}
```
新內容：
```javascript
if (["chat", "gift", "caption", "cohost", "session", "interactive"].includes(packet.scope)) {
    if (packet.scope === "interactive") window.LiveCastInteractive?.exitEffect();
    openAuthGate(packet.message);
    return;
}
```

## 13. `index.html` — 角色確定後通知引擎（新增）

| 項目 | 內容 |
|---|---|
| 標記 | `// edit by yanxi - 新增：角色確定後同步互動特效引擎（主播不使用觀眾端工具）` |
| 修改檔案 | `index.html`（`role_assignment` 分支，第 1558–1559 行） |
| 修改類型 | 新增 |
| 原始內容 | （無） |
| 新內容 | `window.LiveCastInteractive?.onRoleAssigned(userRole);` |
| 修改原因 | 主播端不顯示觀眾端互動工具；角色改變時清除工具狀態。 |
| 影響範圍 | 僅互動工具。 |

## 14. `index.html` — 主播 `video_stop` 時結束觀眾端工具（新增）

| 項目 | 內容 |
|---|---|
| 標記 | `// edit by yanxi - 新增：主播關閉鏡頭時，觀眾端結束互動工具，不留下任何互動狀態` |
| 修改檔案 | `index.html`（`video_stop` 分支，第 1671–1672 行） |
| 修改類型 | 新增 |
| 原始內容 | （無） |
| 新內容 | `window.LiveCastInteractive?.onHostVideoStopped(packet.sender);` |
| 修改原因 | 主播停止串流時觀眾端不可殘留按住狀態。 |
| 影響範圍 | 只有發送者是主播時才作用。 |

## 15. `index.html` — 互動事件訊息處理（新增）

| 項目 | 內容 |
|---|---|
| 標記 | `// edit by yanxi - 新增：AR 互動特效事件…`／`// edit by yanxi - 新增：伺服器產生的互動提示（聊天室）與互動狀態（提示訊息）` |
| 修改檔案 | `index.html`（`socket.onmessage`，`action_notice` 分支之前，第 1692–1706 行） |
| 修改類型 | 新增 |
| 原始內容 | （無；`action_notice` 分支未改動） |
| 新內容 | `interactive_effect` → 主播端 `LiveCastInteractive.handleRemoteEvent(packet)`；`interactive_notice` → `appendChat(..., true)`；`interactive_status` → `triggerToast(...)`（主播未開鏡時同時結束工具） |
| 修改原因 | 主播端接收互動事件並在自己的畫布合成；聊天室顯示互動提示。 |
| 影響範圍 | 新封包類型，不影響既有封包。 |

## 16. `index.html` — 引擎初始化（新增）

| 項目 | 內容 |
|---|---|
| 標記 | `// edit by yanxi - 新增：AR 互動特效引擎初始化（以依賴注入方式取得既有直播狀態，不複製攝影機／WebRTC 流程）` |
| 修改檔案 | `index.html`（主程式 `<script>` 結尾、`pagehide` 監聽之後，第 3489–3507 行） |
| 修改類型 | 新增 |
| 原始內容 | （無） |
| 新內容 | `window.LiveCastInteractive?.init({ getSocket, getUserName, getRole, getHostUsername, isRoomReady, canInteract, getHostMedia, getLocalVideo, getFaceResults, ensureFaceMesh, isHostStreaming, toast, closeGiftMenu, giftMenu, videoContainer, actionsBar })` |
| 修改原因 | 以清楚的初始化介面整合，不讓引擎直接依賴全域變數名稱。 |
| 影響範圍 | 只讀取既有狀態；`ensureFaceMesh` 呼叫既有 `initFaceMesh()`，不建立第二個 Face Mesh。 |

## 17. `index.html` — `independent-media-v43.js` 快取版本號（修改）

| 項目 | 內容 |
|---|---|
| 標記 | `<!-- edit by yanxi - 原始程式碼（修改前，保留備查）：… -->`／`<!-- edit by yanxi - 修改後的程式碼：… -->` |
| 修改檔案 | `index.html`（第 3509–3511 行） |
| 修改類型 | 修改（原碼以 HTML 註解保留） |
| 原始內容 | `<script src="/static/independent-media-v43.js?v=45"></script>` |
| 新內容 | `<script src="/static/independent-media-v43.js?v=57-1"></script>` |
| 修改原因 | 該檔已修改，需避免瀏覽器使用舊快取。 |
| 影響範圍 | 快取。 |

## 18. `main.py` — `import re`（新增）

| 項目 | 內容 |
|---|---|
| 標記 | `# edit by yanxi - 新增：互動特效 sessionId 格式驗證需要 re` |
| 修改檔案 | `main.py`（第 19–20 行） |
| 修改類型 | 新增 |
| 原始內容 | （無） |
| 新內容 | `import re` |
| 修改原因 | `sessionId` 以正規表示式驗證。 |
| 影響範圍 | 無。 |

## 19. `main.py` — 互動特效驗證工具（新增）

| 項目 | 內容 |
|---|---|
| 標記 | `# edit by yanxi - 新增：互動式 AR 特效…事件驗證` 及各類別／函式 docstring 內的 `edit by yanxi - 新增：…` |
| 修改檔案 | `main.py`（`cleanup_room_connection` 之後、`@app.websocket` 之前，第 347–500 行） |
| 修改類型 | 新增 |
| 原始內容 | （無） |
| 新內容 | 常數：`INTERACTIVE_EFFECT_TYPES`、`INTERACTIVE_PHASES`、`INTERACTIVE_DOODLE_COLORS`、`INTERACTIVE_EMOJIS`、`INTERACTIVE_ALLOWED_KEYS`、封包上限 2048 bytes、每包最多 16 個塗鴉點、每連線最多 3 個進行中 session、閒置 3 秒／最長 25 秒、頻率 30/s（burst 45）、開始新互動 3/s（burst 6）、聊天提示每人每特效 8 秒；類別 `TokenBucket`、`InteractiveConnectionState`；函式 `_interactive_unit`（0～1 有限數字，拒絕 bool／字串／NaN／Infinity）、`sanitize_interactive_packet`（嚴格白名單，**重建**乾淨封包，未知欄位即拒絕）、`expire_interactive_sessions`（逾時或斷線時代送 `end` + `cancel` 給主播） |
| 修改原因 | 需求：嚴格白名單、座標範圍驗證、封包大小限制、登入權限、頻率限制，且不降低既有安全性。 |
| 影響範圍 | 純新增，不被既有封包路徑呼叫。 |

## 20. `main.py` — 連線狀態（新增）

| 項目 | 內容 |
|---|---|
| 標記 | `# edit by yanxi - 新增：此連線的互動特效狀態（頻率限制、進行中的 session）` |
| 修改檔案 | `main.py`（`websocket_endpoint`，第 517–518 行） |
| 修改類型 | 新增 |
| 原始內容 | （無） |
| 新內容 | `ix_state = InteractiveConnectionState()` |
| 修改原因 | 頻率限制與 session 追蹤以「每條連線」為單位，多觀眾互不覆蓋。 |
| 影響範圍 | 無。 |

## 21. `main.py` — 原始封包長度（新增）

| 項目 | 內容 |
|---|---|
| 標記 | `# edit by yanxi - 新增：保留原始封包長度，供互動特效封包大小限制使用` |
| 修改檔案 | `main.py`（第 522–523 行，`data = await websocket.receive_text()` 之後） |
| 修改類型 | 新增 |
| 原始內容 | （無） |
| 新內容 | `raw_length = len(data)` |
| 修改原因 | 既有程式會把 `data` 重新序列化，大小限制需使用原始長度。 |
| 影響範圍 | 無。 |

## 22. `main.py` — 封包類型白名單（修改）

| 項目 | 內容 |
|---|---|
| 標記 | `# edit by yanxi - 原始程式碼（修改前，保留備查）`／`# edit by yanxi - 修改後的程式碼：…`＋該行行尾 `# edit by yanxi - 修改：新增 interactive_effect` |
| 修改檔案 | `main.py`（第 529–543 行） |
| 修改類型 | 修改（原碼以註解保留） |
| 原始內容 | 見下方 |
| 新內容 | 見下方 |
| 修改原因 | 新封包類型必須進入白名單才會被處理（其後再經 #24 的嚴格驗證）。 |
| 影響範圍 | 只多允許 `interactive_effect`，其餘類型不變。 |

原始內容：
```python
if p_type not in {
    "ping", "join", "close_room", "cohost_request", "cohost_response",
    "cohost_hangup", "youtube_music", "chat", "caption", "caption_clear", "action_notice",
    "webrtc_offer", "webrtc_answer", "webrtc_ice", "webrtc_ready",
    "video_start", "video_stop", "stress_probe"
}:
    continue
```
新內容：
```python
if p_type not in {
    "ping", "join", "close_room", "cohost_request", "cohost_response",
    "cohost_hangup", "youtube_music", "chat", "caption", "caption_clear", "action_notice",
    "webrtc_offer", "webrtc_answer", "webrtc_ice", "webrtc_ready",
    "video_start", "video_stop", "stress_probe", "interactive_effect"  # edit by yanxi - 修改：新增 interactive_effect
}:
    continue
```

## 23. `main.py` — 每個封包檢查逾時 session（新增）

| 項目 | 內容 |
|---|---|
| 標記 | `# edit by yanxi - 新增：每個封包（含 ping 心跳）都檢查此連線是否有逾時的互動 session` |
| 修改檔案 | `main.py`（第 545–547 行） |
| 修改類型 | 新增 |
| 原始內容 | （無） |
| 新內容 | `if ix_state.sessions: await expire_interactive_sessions(room_id, ix_state, current_sender)` |
| 修改原因 | 漏收 `end` 時（例如觀眾分頁卡住），利用每 2 秒的 ping 也能讓特效在伺服器端逾時結束。 |
| 影響範圍 | 沒有進行中的互動時不做任何事。 |

## 24. `main.py` — `interactive_effect` 處理（新增）

| 項目 | 內容 |
|---|---|
| 標記 | `# edit by yanxi - 新增：互動式 AR 特效事件（嚴格驗證後只轉送給主播）` |
| 修改檔案 | `main.py`（replaced-connection 區塊之後、`webrtc_` 分支之前，第 589–655 行） |
| 修改類型 | 新增 |
| 原始內容 | （無） |
| 新內容 | 依序檢查：未登入 → 回覆 `auth_required`（scope `interactive`）；原始長度 > 2048 或房間不存在 → 丟棄；主播不能對自己送出；`sanitize_interactive_packet`；`TokenBucket`（超限回覆 `interactive_status: rate_limited`）；`start`：主播未開鏡則回覆 `host_not_streaming`、同 id 重複或超過 3 個進行中則丟棄、開始頻率限制；`update`／`end` 必須對應此連線已開始的同類型 session；`clear`（一次性）也受頻率限制。通過後由伺服器寫入 `sender`（不可偽造）與 `receivedAt`，**只用 `send_to_user` 轉送給主播**；`start` 時廣播 `interactive_notice` 聊天提示（節流）。 |
| 修改原因 | 需求：嚴格驗證、多人同時互動不互相覆蓋、控制頻率與同時數量。 |
| 影響範圍 | 新封包類型；處理後 `continue`，不進入既有廣播流程。 |

## 25. `main.py` — 連線結束代送 end（新增）

| 項目 | 內容 |
|---|---|
| 標記 | `# edit by yanxi - 新增：觀眾斷線（含網路中斷）時，代送 end 給主播，讓按住中的特效確實停止` |
| 修改檔案 | `main.py`（`websocket_endpoint` 的 `finally`，第 861–865 行，`cleanup_room_connection` 之前） |
| 修改類型 | 新增 |
| 原始內容 | （無；`await cleanup_room_connection(...)` 未改動） |
| 新內容 | `try: await expire_interactive_sessions(room_id, ix_state, current_sender, force=True)`／`except Exception: pass` |
| 修改原因 | 需求：網路中斷時也必須終止互動，避免特效永久持續。 |
| 影響範圍 | 以 `try/except` 包住，任何錯誤都不影響原本的連線清理流程。 |

## 26. `static/i18n.js` — 新介面翻譯（新增）

| 項目 | 內容 |
|---|---|
| 標記 | `// edit by yanxi - 新增：AR 互動特效…介面翻譯：繁中 → 英文／德文／馬來文` |
| 修改檔案 | `static/i18n.js`（第 804–860 行，`malayDictionary.set('連線中…', …)` 之後、`const dictionaries` 之前） |
| 修改類型 | 新增 |
| 原始內容 | （無） |
| 新內容 | 54 組 `[繁中, 英文, 德文, 馬來文]`，以 `forEach` 寫入既有 `dictionary`／`germanDictionary`／`malayDictionary`（涵蓋選單、工具列、ARIA 標籤、提示、伺服器訊息、主播端按鈕） |
| 修改原因 | 需求：新介面文字加入既有 i18n，維持繁中、英、德、馬來文完整度。 |
| 影響範圍 | 放在 `reverse` 對照表建立之前，切換語言時可正確反查；已確認與既有翻譯值不衝突。 |

## 27. `static/i18n.js` — 聊天室提示模板（新增）

| 項目 | 內容 |
|---|---|
| 標記 | `// edit by yanxi - 新增：AR 互動特效聊天室提示模板「使用互動 [特效名稱]」（以 push 加入，不改動原陣列內容）` |
| 修改檔案 | `static/i18n.js`（第 894–895 行，`templates` 陣列宣告之後） |
| 修改類型 | 新增 |
| 原始內容 | （無；`templates` 陣列原內容未改動） |
| 新內容 | `templates.push([/^使用互動 \[(.+)\]$/, m=>choose(m[0], \`Used [...]\`, \`Verwendet: [...]\`, \`Menggunakan [...]\`)]);` |
| 修改原因 | 伺服器產生的聊天提示 `使用互動 [灌酒]` 需可翻譯。 |
| 影響範圍 | 新增一條模板，放在既有模板之後，不影響既有比對。 |

## 28. `README.md` — 專案維護文件更新（新增＋修改）

| 項目 | 內容 |
|---|---|
| 標記 | 專案結構各行行尾 `（edit by yanxi 新增）`；`<!-- edit by yanxi - 修改：… -->`、`<!-- edit by yanxi - 原始內容（修改前，保留備查）：… -->`、清單項目行尾 `<!-- edit by yanxi - 新增 -->`、`<!-- edit by yanxi - 新增：程式碼修改紀錄規範 -->` |
| 修改檔案 | `README.md` |
| 修改類型 | 新增（專案結構 3 行、Branch 規範 2 項、修改紀錄規範一節、AR 特效說明）＋修改（「直播間（`index.html`）」表格列，原始列以 HTML 註解保留於表格下方第 78–80 行） |
| 原始內容 | 見下方 |
| 新內容 | ① 第 18–21 行：專案結構加入 `YANXI_EDIT_LOG.md`、`static/interactive-effects.js`、`static/interactive-effects.css` ② 第 70–80 行：「直播間（`index.html`）」列加入 `static/interactive-effects.js`、`static/interactive-effects.css`（已確認 `index.html` 以 `<link>`／`<script>` 實際載入，且不在註解內）③ 第 82–83 行：AR 互動特效資料流說明 ④ 第 99 行：Branch 清單新增 `feat/ar-interactive-effects` ⑤ 第 101 行：新增規範 4「先在獨立分支測試，經 Pull Request 審查後才能合併」⑥ 第 103–126 行：新增「程式碼修改紀錄規範（edit by yanxi）」章節（5 條規則＋註解格式表） |
| 修改原因 | 依專案維護規範：README 需反映實際載入的現行檔案、新的功能分支、PR 審查流程與 `edit by yanxi` 修改紀錄規則。 |
| 影響範圍 | 文件。原有章節、規範 1–3 與其他表格列未改動。 |

原始內容（「直播間（`index.html`）」列，修改前）：
```markdown
| **直播間（`index.html`）** | `static/gift-effects-v2.js`、`static/gift-effects-v2.css`、`static/independent-media-v43.js`、`static/art-v30/*`、`static/art-v31/*` |
```
新內容：
```markdown
| **直播間（`index.html`）** | `static/gift-effects-v2.js`、`static/gift-effects-v2.css`、`static/independent-media-v43.js`、`static/interactive-effects.js`、`static/interactive-effects.css`、`static/art-v30/*`、`static/art-v31/*` |
```

> 備註：commit `17c31ee` 曾在表格最後另外新增一列「直播間 AR 互動特效（v57，edit by yanxi 新增）」。這一列是本次開發自己新增、尚未合併的內容（不是原有程式碼）；本次依規範改為併入「直播間（`index.html`）」列，避免同一檔案在表格中重複出現。

---

## 附錄 A：WebSocket 事件格式

觀眾 → 伺服器（`type: "interactive_effect"`，原始文字長度 ≤ 2048 bytes；不允許任何其他欄位）：

```json
{
  "type": "interactive_effect",
  "effectType": "pour | headpat | doodle | emoji",
  "phase": "start | update | end",
  "sender": "（任意，伺服器會覆寫為登入帳號）",
  "sessionId": "[A-Za-z0-9_-]{6,40}",
  "seq": 12,
  "normalizedX": 0.4821,
  "normalizedY": 0.3107,
  "timestamp": 1764681600000,
  "params": {}
}
```

| effectType | start params | update params | end params |
|---|---|---|---|
| `pour` | `{}` | `{}` | `{}` 或 `{"cancel": true}` |
| `headpat` | `{}` | `{}` | `{}` 或 `{"cancel": true}` |
| `doodle` | `{"color": "red|blue|black|pink", "size": 2..16}`；或一次性清除 `{"action": "clear"}` | `{"points": [[x,y], …]}`（0～16 點，皆 0～1） | `{}` |
| `emoji` | `{"emoji": "tomato|egg|poop|clown|fish|banana|ice|heart"}` | `{}` | `{}`＝丟出；`{"cancel": true}`＝取消 |

- 座標是**主播畫布**的正規化座標（已扣除 object-fit 黑邊，並還原 CSS 水平鏡像），不依賴觀眾螢幕像素。
- 按住期間：位置更新最多約 15 Hz、塗鴉點批次約 20 Hz；按住不動時每 250 ms 送一次心跳 `update`。

伺服器 → 主播（只送給主播）：上列欄位重建後的乾淨封包，加上 `sender`（伺服器寫入）與 `receivedAt`；逾時／斷線時另有伺服器代送的 `end`（`params: {"cancel": true}`、`serverGenerated: true`）。

伺服器 → 房間所有人：`{"type": "interactive_notice", "sender", "effectType", "content": "使用互動 [灌酒]"}`（每人每種特效最多每 8 秒一次）。

伺服器 → 送出者：`{"type": "interactive_status", "status": "host_not_streaming | rate_limited", "message"}`；訪客會收到 `{"type": "auth_required", "scope": "interactive"}`。

## 附錄 B：多層逾時與終止機制

| 層級 | 條件 | 行為 |
|---|---|---|
| 觀眾端 | pointerup／pointercancel／lostpointercapture／視窗 blur／頁面隱藏／pagehide／切換工具／開啟選單／WebSocket 關閉／單次按住 20 秒 | 送出 `end`（Emoji 非正常放開時為 `cancel`，不丟出） |
| 伺服器 | 3 秒沒有封包、單次 25 秒、連線結束 | 代送 `end` + `cancel` 給主播 |
| 主播端 | 1.5 秒沒有封包、單次 22 秒、主播關鏡／停止串流 | 結束 session／清除全部特效；主執行緒卡頓期間暫停逾時計時；只因逾時結束而觀眾仍在送 `update` 時，10 秒內可恢復同一 session |

## 附錄 C：未納入版控的本機檔案

- `venv/`、`livecast.db`（測試帳號）：已在 `.gitignore` 中，未提交。
