# YANXI_EDIT_LOG — LiveCast v57 AR 互動特效擴充

> 本檔記錄本次開發（LiveCast v57：灌酒／捏捏頭／臉部塗鴉／Emoji 砸主播）的**每一項**程式修改。
> 所有新增、修改、停用的程式碼在原始檔中都標記了 `edit by yanxi`；被修改的既有程式碼一律以註解保留原文，**沒有直接刪除任何既有程式碼**。

## 0. 總覽

| # | 修改檔案 | 修改類型 | 位置（目前行號） | 摘要 |
|---|---|---|---|---|
| 1 | `static/interactive-effects.js` | 新增（新檔案） | 全檔 | AR 互動特效引擎（主播端合成 + 觀眾端 Pointer Events） |
| 2 | `static/interactive-effects.css` | 新增（新檔案） | 全檔 | 選單區塊、預覽動畫、工具列、擷取層、按住回饋 |
| 3 | `static/independent-media-v43.js` | 新增 | 34–35 | 關閉攝影機時清除互動特效狀態 |
| 4 | `static/independent-media-v43.js` | **修改**（原碼保留為註解） | 50–75 | `drawCameraFrame`：Face Mesh 依特效需求啟動、特效合成進 `localOutputCanvas` |
| 5 | `static/independent-media-v43.js` | 新增 | 111–112 | 包裝 `stopStreamLocally`，停止串流時清除特效 |
| 6 | `index.html` | **修改**（原碼保留為註解） | 6–8 | `i18n.js` 快取版本號 |
| 7 | `index.html` | 新增 | 854–855 | 載入 `interactive-effects.css` |
| 8 | `index.html` | 新增 | 922–930 | 「互動特效」選單內新增 AR 互動特效區塊（4 個按鈕） |
| 9 | `index.html` | 新增 | 995–998 | 載入 `interactive-effects.js` |
| 10 | `index.html` | 新增 | 1420–1421 | 登入失效時結束互動工具 |
| 11 | `index.html` | 新增 | 1476–1477 | WebSocket 斷線時終止觀眾端互動 |
| 12 | `index.html` | **修改**（原碼保留為註解） | 1516–1521 | `auth_required` 加入 `interactive` scope |
| 13 | `index.html` | 新增 | 1568–1569 | 角色確定後通知引擎 |
| 14 | `index.html` | 新增 | 1681–1682 | 主播 `video_stop` 時結束觀眾端工具 |
| 15 | `index.html` | 新增 | 1702–1722 | 處理 `interactive_effect`／`interactive_notice`／`interactive_status` |
| 16 | `index.html` | 新增 | 3533–3555 | `LiveCastInteractive.init(...)` 依賴注入初始化 |
| 17 | `index.html` | **修改**（原碼保留為註解） | 3558–3560 | `independent-media-v43.js` 快取版本號 |
| 18 | `main.py` | 新增 | 19–20 | `import re` |
| 19 | `main.py` | 新增 | 347–517 | 互動特效白名單、`TokenBucket`、連線狀態、封包驗證、逾時代送 end |
| 20 | `main.py` | 新增 | 535–536 | 每條連線建立 `InteractiveConnectionState` |
| 21 | `main.py` | 新增 | 540–541 | 保留原始封包長度 `raw_length` |
| 22 | `main.py` | **修改**（原碼保留為註解） | 547–553 | 封包類型白名單加入 `interactive_effect` |
| 23 | `main.py` | 新增 | 563–565 | 每個封包檢查逾時的互動 session |
| 24 | `main.py` | 新增 | 607–688 | `interactive_effect` 處理：登入、大小、座標、頻率、session、只轉送主播、聊天室提示 |
| 25 | `main.py` | 新增 | 893–897 | 連線結束（含網路中斷）時代送 end 給主播 |
| 26 | `static/i18n.js` | 新增 | 804–860 | 新介面文字：英文／德文／馬來文 |
| 27 | `static/i18n.js` | 新增 | 894–895 | 聊天室提示模板「使用互動 [特效名稱]」 |
| 28 | `README.md` | 新增＋**修改**（原碼保留為註解） | 18–21、71–88、116–118、122–141 | 專案結構、現行檔案對照表（直播間列）、Git Branch 規範、程式碼修改紀錄規範 |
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

---

# v57.2 — AR 互動特效主播／觀眾畫面同步修復

> 以下為同步修復（以 commit `6168f6e` 為基準）的全部修改。標記一律為 `edit by yanxi - 新增（v57.2 同步修復）`、`edit by yanxi - 原始程式碼（修改前，保留備查）` ＋ `edit by yanxi - 修改後的程式碼（v57.2…）`，或 `edit by yanxi - 原功能停用（v57.2 同步修復）`。沒有刪除任何程式碼。

## v57.2-0. 真正造成不同步的原因

| # | 原因 | 影響 | 修復 |
|---|---|---|---|
| A | 觀眾看到的主播畫面比主播端晚「影片延遲＋網路延遲」，但主播端用**目前**的臉判斷觀眾在**舊影格**上點的位置 | 主播一移動，瞄準嘴巴的灌酒會被判成臉／身體／背景，塗鴉與準心也會錯位。實測（主播左右擺動、單程延遲 250 ms）瞄準嘴巴只有 3～4/10 判為嘴巴 | 主播端保留臉部 landmarks 歷史，觀眾封包帶 `viewLagMs`，在「觀眾看到的那一格」判斷後再對應到目前影格；按住不動時鎖定錨點 → 10/10 |
| B | 觀眾端本機動畫（預覽筆跡、傾斜酒瓶游標、丟出動畫） | 只有操作者看得到、不跟臉移動、早於直播畫面，主播與各觀眾看到不同結果 | 停用（註解保留），只留中性的按住提示圈 |
| C | 主播端完全沒有使用 `seq`，也沒有過期與重播保護 | 延遲、重複、順序顛倒或重送的封包可能覆蓋較新狀態或重新執行 | 依 `seq` 丟棄舊／重複 update、伺服器時鐘基準判斷過期、已結束 session 不再執行；`end` 永遠優先 |
| D | 舊版 Face Mesh 的全域 Emscripten `Module` 會讓之後才載入的 Pose Landmarker 中止 | 主播先開濾鏡或觀眾先用塗鴉時，人體分割失效，退回臉部推估 | 預先下載後，建立模型的短暫期間隔離該全域 |
| E | 動畫 dt 上限 0.1 秒 | 輸出低於 10 FPS 時動畫變慢 | 上限放寬為 0.25 秒（彈簧子步積分） |

**影像來源確認（未修改）**：主播預覽本來就是 `localOutputCanvas` 本身（原始 `localVideo` 為 `display:none`），WebRTC 送出的是同一個畫布的 `captureStream(24)`；鏡像只在顯示層（CSS），觀眾點擊座標只反轉一次，主播端不再反轉。唯一例外是主播分頁進入背景時，既有設計會改送原始攝影機（不含特效）——本次改為此時結束進行中的互動（#53），並由診斷面板顯示「目前送出的是原始攝影機」。

## v57.2-1. 修改總覽

| # | 修改檔案 | 修改類型 | 位置（目前行號） | 摘要 |
|---|---|---|---|---|
| 30 | `main.py` | **修改**（原碼保留為註解） | 356–361 | 白名單加入選填欄位 `viewLagMs` |
| 31 | `main.py` | 新增 | 372–373 | `INTERACTIVE_MAX_VIEW_LAG_MS = 5000` |
| 32 | `main.py` | **修改**（原碼保留為註解） | 482–495 | `viewLagMs` 驗證後一併轉送 |
| 33 | `main.py` | 新增 | 651–652 | 記錄 start 的 `seq` |
| 34 | `main.py` | 新增 | 657–660 | `seq` 不遞增的 update 丟棄，`end` 不檢查 |
| 35 | `main.py` | 新增 | 670–677 | `serverReceivedAt`；start／end／clear 回覆 `interactive_ack` |
| 36 | `static/interactive-effects.js` | **修改**（原碼保留為註解） | 251–277 | `faceAnchor` 可用歷史影格 landmarks |
| 37 | `static/interactive-effects.js` | **修改**（原碼保留為註解） | 397–409 | Pose 建立時隔離舊版 Face Mesh 全域 `Module` |
| 38 | `static/interactive-effects.js` | **修改**（原碼保留為註解） | 1048–1074 | 塗鴉點以觀眾看到的影格錨定（含暫存重播） |
| 39 | `static/interactive-effects.js` | 新增 | 1133–1136 | 主播端驗證後保留 `seq`、`serverReceivedAt`、`viewLagMs` |
| 40 | `static/interactive-effects.js` | 新增＋**修改** | 1169–1227 | 排序／重複／過期／重播保護、影格對齊目標、按住鎖定 |
| 41 | `static/interactive-effects.js` | 新增 | 1238–1239 | 已結束 session 記錄（防重播） |
| 42 | `static/interactive-effects.js` | **修改**（原碼保留為註解） | 1269–1288 | 灌酒目標點與嘴巴／臉／身體分類 |
| 43 | `static/interactive-effects.js` | **修改**（原碼保留為註解） | 1383–1388 | 捏捏頭手掌位置 |
| 44 | `static/interactive-effects.js` | **修改**（原碼保留為註解） | 1422–1425 | Emoji 落點 |
| 45 | `static/interactive-effects.js` | **修改**（原碼保留為註解） | 1527–1530 | Emoji 準心位置 |
| 46 | `static/interactive-effects.js` | **修改**（原碼保留為註解） | 1551–1555 | 動畫 dt 上限 0.1 → 0.25 秒 |
| 47 | `static/interactive-effects.js` | 新增 | 1615–1624 | `isolateLegacyModule`；隔離期間暫停 Face Mesh 推論 |
| 48 | `static/interactive-effects.js` | 新增 | 1634–1635 | 重設時清除影格歷史 |
| 49 | `static/interactive-effects.js` | 新增 | 1763–1764、1777–1778 | 觀眾端開始／停止追蹤主播影片影格 |
| 50 | `static/interactive-effects.js` | 新增 | 1803–1804 | 封包附上 `viewLagMs` |
| 51 | `static/interactive-effects.js` | **停用**＋修改 | 1834–1836、1851–1854、1901–1903 | 停用本機預覽筆跡與丟出動畫 |
| 52 | `static/interactive-effects.js` | 新增 | 1933–2280 | 同步模組：影格歷史、時鐘、對齊、`ViewLag`、診斷、面板、影格標記、背景處理、合成包裝 |
| 53 | `static/interactive-effects.js` | 新增 | 2296–2297、2300 | 啟動診斷面板與主播背景處理 |
| 54 | `static/interactive-effects.js` | **修改**（原碼保留為註解） | 2319–2322 | 對外 `composeHostFrame` 指向包裝版本 |
| 55 | `static/interactive-effects.js` | 新增 | 2344–2352 | `noteRtt`、`onAck`、`syncDiagnostics`、`debug` |
| 56 | `static/interactive-effects.css` | **停用**＋新增 | 90–103 | 停用游標傾斜／丟出動畫；按住時隱藏圖示；診斷面板樣式 |
| 57 | `index.html` | **修改**（原碼保留為註解） | 855–857、996–998 | 互動特效 CSS／JS 快取版本號 |
| 58 | `index.html` | 新增 | 1498–1499 | pong 時提供 RTT |
| 59 | `index.html` | 新增 | 1712–1716 | 處理 `interactive_ack` |
| 60 | `index.html` | 新增 | 3544–3548 | 依賴注入：WebRTC 連線、目前送出軌道、Face Mesh 是否忙碌 |
| 61 | `README.md` | 新增 | 90–91 | AR 特效同步架構與開發模式說明 |
| 62 | `YANXI_EDIT_LOG.md` | 新增 | 全檔 | 本章 |

## v57.2-2. 各項修改明細

### #30 `main.py` 白名單（修改）
- 原始內容：`INTERACTIVE_ALLOWED_KEYS = {"type", "effectType", "phase", "sender", "sessionId", "seq", "normalizedX", "normalizedY", "timestamp", "params"}`
- 新內容：同上並加入 `"viewLagMs"`
- 原因：觀眾需回報畫面延遲供主播端影格對齊。影響：其他欄位仍一律拒絕。

### #31 `main.py` `INTERACTIVE_MAX_VIEW_LAG_MS`（新增）
- 新內容：`INTERACTIVE_MAX_VIEW_LAG_MS = 5000`。原因：`viewLagMs` 上限。影響：無。

### #32 `main.py` 封包重建（修改）
- 原始內容：`return {"type": "interactive_effect", …, "params": clean_params}`
- 新內容：`viewLagMs` 存在時必須是 0～5000 的有限數字（拒絕 bool／字串／Infinity），重建後以整數加入 `rebuilt["viewLagMs"]`，再 `return rebuilt`
- 原因／影響：嚴格驗證新欄位；沒有 `viewLagMs` 的舊客戶端行為不變。

### #33～#35 `main.py` 序號與回覆（新增）
- #33：`ix_state.sessions[session_id]["seq"] = clean["seq"]`
- #34：`if phase == "update" and clean["seq"] <= session_info.get("seq", -1): continue`，否則更新最大序號；`end` 不檢查序號
- #35：`clean["serverReceivedAt"] = clean["receivedAt"]`；start／end／clear 轉送後回覆 `{"type": "interactive_ack", "sessionId", "phase", "seq", "effectType", "forwarded": true, "serverReceivedAt"}`
- 原因：封包排序、診斷「伺服器是否已轉送」。影響：只多一則回覆給送出者。

### #36 `faceAnchor`（修改）
- 原始內容：`function faceAnchor(x, y, w, h, now) { const g = Face.geom, d = Face.display; …`，mesh 外的大三角形用 `Face.px(…)`
- 新內容：`function faceAnchor(x, y, w, h, now, D) { const d = D || Face.display, g = D ? faceGeom(D, w, h) : Face.geom; …`，大三角形改用同一組 `d`
- 原因：可在觀眾看到的歷史影格上計算重心座標。影響：不傳 `D` 時與原本相同。

### #37 `Body.load`（修改）
- 原始內容：`try { …createFromOptions(fileset, opts('GPU')); } catch { …opts('CPU') }`
- 新內容：先預先下載 Tasks WASM 與模型，`restore = await isolateLegacyModule()`，在 `try { …GPU／CPU… } finally { restore(); }` 內建立模型
- 原因：Face Mesh 先啟動時 Pose 會載入失敗（原因 D）。影響：建立模型的短暫期間 Face Mesh 暫停推論（實測約 0.5 秒），之後自動恢復。

### #38 `Doodle.addPoint`／`replay`（修改）
- 原始內容：`addPoint(stroke, nx, ny, now, w, h)`；暫存 `[nx, ny]`；`faceAnchor(nx * w, ny * h, w, h, now)`；`replay` 呼叫 `addPoint(…, now, w, h)`
- 新內容：多一個參數 `ft`（觀眾畫這一點時看到的影格時間）；暫存 `[nx, ny, ft]`；`faceAnchor(…, hist ? hist.d : undefined)`；`replay` 帶入 `q[2]`
- 原因：主播移動時塗鴉仍落在觀眾畫的皮膚位置。影響：沒有歷史時退回目前影格（與原本相同）。

### #39 `validatePacket`（新增）
- 新內容：`clean.seq`、`clean.serverReceivedAt`、`clean.viewLagMs`（夾在 0～5000）

### #40 `handleRemoteEvent`（新增＋修改）
- 新增：`Diag.received++`；`ft = frameTimeFor(p, now)`；非 `end` 且過期（伺服器時間超過基準 2.5 秒）丟棄；已結束的 key 收到 `start` 丟棄；`update` 的 `seq` 不大於目前丟棄；重複 `start`、超過同時數量上限計入診斷；建立 session 時記錄 `lastSeq`、`aim = makeAim(…)`、`aimFrom`；之後的封包更新 `lastSeq`，手指移動超過約 1.5% 畫面才重新瞄準，否則保留錨點（按住鎖定）
- 修改：塗鴉 start／update 的 `Doodle.addPoint(…, now, w, h)` 改為 `Doodle.addPoint(…, now, w, h, ft)`（原呼叫保留為註解）
- 原因：原因 A、C。影響：`end` 永遠處理，不受序號與過期限制。

### #41 `endSession`（新增）
- 新內容：`Host.finished.set(s.key, now); Diag.onEnd(…)`。原因：防止重送或重新連線的舊 `start` 再執行（保留 60 秒）。

### #42 `stepPour`（修改）
- 原始內容：目標 `s.px += (s.x * w - s.px) * k…`；分類用目前 `g.mouth` 距離、`headLocal`、`Body.isPerson`
- 新內容：目標 `tp = aimPoint(s, w, h)`；分類依 `s.aim.kind`（mouth → 目前嘴巴、face → 臉、head／body → 身體、screen → 目前人物遮罩）
- 原因：原因 A。影響：所有觀眾看到的仍是這一個主播端判斷結果。

### #43 `stepHeadpat`（修改）
- 原始內容：`const lp = headLocal(s.x * w, s.y * h, g); s.lx += (clamp(lp.lx, …) - s.lx) * …`
- 新內容：`lpx = s.aim.headLx`（觀眾看到的影格）否則退回目前影格；`s.lx += (lpx - s.lx) * …`

### #44 `launchProjectile`（修改）
- 原始內容：`const tx = s.x * w, ty = s.y * h;`
- 新內容：`const ap = aimPoint(s, w, h), tx = ap.x, ty = ap.y;`（命中仍在撞擊當下由主播端人物遮罩判斷）

### #45 `drawAims`（修改）
- 原始內容：`const x = s.x * w, y = s.y * h, …`
- 新內容：`const ap = aimPoint(s, w, h), x = ap.x, y = ap.y, …`

### #46 `composeHostFrame` dt（修改）
- 原始內容：`const dt = clamp(gap / 1000, 0, 0.1);`
- 新內容：`const dt = clamp(gap / 1000, 0, 0.25);`

### #47、#48 隔離與重設（新增）
- `isolateLegacyModule()`：暫停 Face Mesh 送出（`Body.exclusiveUntil`），等待進行中的推論結束，暫時把 `window.Module` 設為 `undefined`，完成後若仍未被重新定義才還原
- `faceDetectInterval` 開頭：隔離期間回傳極大間隔
- `resetHost`：`FaceHist.reset(); Diag.sessions.clear();`（已結束 session 紀錄保留，避免主播重開鏡頭後舊事件重播）

### #49、#50 觀眾端畫面延遲（新增）
- 互動工具附著到主播影片時 `ViewLag.start(video)`，離開時 `ViewLag.stop()`
- 送出前 `packet.viewLagMs = ViewLag.estimate(); Diag.onSend(packet);`
- `ViewLag` 以 `requestVideoFrameCallback` 的 `captureTime` 計算「目前顯示的主播影格」距今多久，加上 WebSocket 單程（RTT／2）；不支援時用 `getStats` 的 jitter buffer＋解碼＋網路延遲推估

### #51 觀眾端本機動畫（停用＋修改）
- 停用：`if (effect === 'doodle') this.ghostBegin(e);`、Emoji 放開時加 `is-thrown` 的那一行（註解保留，說明原因）
- 修改：`a.pending.push([round4(x), round4(y)]); this.ghostTo(ev);` → `a.pending.push([round4(x), round4(y)]);`
- 原因：原因 B。影響：觀眾端只剩中性按住提示圈與工具列；特效只看直播影像。`ghostBegin`／`ghostTo` 函式保留未刪。

### #52 同步模組（新增，第 12 節）
- `Net`（RTT）、`FaceHist`（48 格 landmarks 環狀緩衝）、`Clock`（伺服器時間基準、允許緩慢漂移）、`frameTimeFor`、`makeAim`／`aimPoint`（含追蹤閒置與歷史時間差超過 250 ms 時不使用的保護）、`ViewLag`、`drawFrameMarker`／`decodeFrameMarker`（`?ixdebug=2`：左下角 2 格定位＋10 bit 影格編號）、`Diag`（每個 session 的 `sessionId`、`sender`、`seq`、`effectType`、`phase`、`serverReceivedAt`、`hostReceivedAt`、`effectStartedAt`、`lastUpdateAt`、`effectEndedAt`、`outputFrameTime`、丟棄數、`activeSessions`；WebRTC 編碼／送出 FPS 與目前送出的是否為合成畫布；觀眾端送出數、伺服器回覆、影格 FPS、看到的主播影格編號、延遲組成）、`Panel`（開發模式面板，只在本機 DOM）、`onHostVisibility`（主播進入背景時結束進行中的互動與飛行中的 Emoji）、`composeHostFrameSynced`（包裝原函式：影格編號、landmarks 歷史、診斷、影格標記）

### #53～#55 初始化與對外介面
- #53：`Panel.start(); document.addEventListener('visibilitychange', onHostVisibility);`
- #54 原始內容：`composeHostFrame, needsFaceTracking, faceDetectInterval,`；新內容：`composeHostFrame: composeHostFrameSynced, needsFaceTracking, faceDetectInterval,`（原 `composeHostFrame` 函式本身未改動）
- #55：`noteRtt`、`onAck`、`syncDiagnostics`、`debug`（`level`、`setLagCompensation`、`frameNo`、`decodeFrameMarker`）、`_sync`

### #56 `static/interactive-effects.css`（停用＋新增）
- 停用（以 `/* … */` 保留）：`.lc-ix-cursor.is-pressing .lc-ix-cursor-icon { transform: scale(1.2) rotate(-12deg); }`、`.lc-ix-capture[data-tool="pour"] … { transform: rotate(-115deg) scale(1.15); }`、`.lc-ix-cursor.is-thrown .lc-ix-cursor-icon { animation: lc-ix-thrown … }`
- 新增：按住時 `.lc-ix-cursor-icon { opacity: 0; }`；`.lc-ix-debug` 面板樣式

### #57 `index.html` 快取版本號（修改）
- 原始內容：`interactive-effects.css?v=57-4`、`interactive-effects.js?v=57-4`
- 新內容：`interactive-effects.css?v=57-5`、`interactive-effects.js?v=57-8`

### #58～#60 `index.html`（新增）
- #58：`window.LiveCastInteractive?.noteRtt(rtt);`
- #59：`if (packet.type === "interactive_ack") { window.LiveCastInteractive?.onAck(packet); return; }`
- #60：`getPeerConnections`、`getPublishedTrackInfo`、`isFaceMeshBusy`

### #61 `README.md`（新增）
- AR 特效同步架構與 `?ixdebug=1／2` 說明

## v57.2-3. WebSocket 欄位變更

| 方向 | 欄位／事件 | 說明 |
|---|---|---|
| 觀眾 → 伺服器 | `viewLagMs`（選填，0～5000 整數毫秒） | 觀眾畫面落後主播輸出的估計；其他欄位不變 |
| 伺服器 → 主播 | `serverReceivedAt` | 伺服器接收時間（毫秒，伺服器時鐘）；原本的 `receivedAt` 保留 |
| 伺服器 → 送出者 | `interactive_ack` | start／end／clear 已轉送給主播 |
| 伺服器 | `seq` 規則 | 同一 session 的 `update` 序號必須遞增，否則丟棄；`end` 不受限制 |

## v57.2-4. 測試結果（主播＋觀眾 A＋觀眾 B，真實 WebSocket 與 WebRTC，攝影機為 MediaPipe 範例人像的假鏡頭，非實機）

比對方式：`?ixdebug=2` 在主播輸出畫面加入影格編號；兩位觀眾從自己收到的 WebRTC 影片解出影格編號，與主播同一格輸出比對像素差（0～255，`effect` 為特效區域內）。無特效時主播↔觀眾約 0.7～0.8、觀眾 A↔B 約 0.4（影片壓縮誤差）。

| 測試 | 結果 |
|---|---|
| 影格對齊 | 兩位觀眾解出的影格編號相同，皆比主播晚 1 格（本機）；觀眾畫面與主播第 n 格最接近（3.3～3.6），與 n±1、±2 格差 6.5～9.8 |
| A 灌酒（嘴巴） | 主播判為 mouth，A↔B 特效區差 ≈1.1；放開後 250 ms 內停止、泡泡約 1.2 秒消失，三端都無殘留 |
| A 灌酒（身體） | 主播判為 body，有水漬；主播↔A／B 特效區差 3.3～3.5、A↔B 0.8～0.9 |
| B 捏捏頭 | 主播↔A／B 特效區差 1.8～2.0、A↔B 0.7～0.8；放開後回彈 0.68 → −0.32 → +0.12 → 0，三端都無殘留 |
| D Emoji（A 番茄＋B 雞蛋同時） | 兩顆同時飛行、都命中、晃動最大 31.6 px 後歸零；晃動中主播↔A／B 2.3～2.4、A↔B 1.2 |
| 影格對齊前後對照 | 主播左右擺動（±140 px、週期 2 秒）、觀眾 A 單程延遲 250 ms，瞄準觀眾當時看到的嘴巴：**修復後 10/10 判為嘴巴且按住期間持續在嘴巴**；關閉對齊（舊行為）3/10 |
| 伺服器單元測試 | 46/46 通過（含 `viewLagMs` 9 項） |
| Pose 載入順序 | Face Mesh 先啟動後再載入 Pose：修復前 `failed`，修復後約 500 ms `ready`、人體分割正常 |
| E1 延遲＋抖動（150～450 ms，封包順序顛倒） | 灌酒放開後沒有卡住的 session |
| E2 主播端排序 | 重複 start、舊序號 update、10 秒前的過期封包、已結束 session 的重送 start 各被丟棄 1 次；序號較小的 `end` 仍確實結束；重送沒有重新開始 |
| E3 網路中斷（按住時關閉觀眾 WebSocket） | 伺服器代送 end，主播端在下一次檢查內結束；觀眾工具已清除 |
| E4 觀眾關閉頁面（按住捏捏頭時） | 主播端在下一次檢查內結束 |
| E5 按住時切換視窗 | 主播端在下一次檢查內結束 |
| E6 主播重開鏡頭（觀眾仍按住） | 關鏡後 session／塗鴉／粒子全部歸零、Pose 迴圈停止；重開後舊 session 沒有復活，新的按壓正常 |
| E7 WebRTC 斷線重連 | 重新連線成功，期間主播端收到 0 個互動事件（沒有重播舊事件） |
| 背景分頁偵測 | 測試中瀏覽器視窗進入背景時，診斷面板正確顯示「目前送出 raw camera（未合成）」，主播端結束進行中的互動 |

| C 臉部塗鴉（主播靜止，對照組） | 愛心中心與預期位置相差 2 px（0.02 臉寬），27 點錨定 |
| C 臉部塗鴉（主播左右擺動＋單程延遲 250 ms） | **影格對齊：1 px（0.01 臉寬），29 點全部錨定**；關閉對齊（舊行為）：13 px，只剩 4 點錨定（其餘落在臉外被捨棄） |
| C 塗鴉跟隨（移動＋傾斜／靠近鏡頭／遠離鏡頭） | 三種姿勢下愛心誤差都維持 1 px；主播↔A／B 特效區差 2.7～4.5、A↔B 1.0～1.2（三端同一畫面） |

> E1～E7 是在瀏覽器視窗被系統判定為背景（計時器被節流）時執行，結果（是否卡住、是否重播、是否結束）有效，但毫秒數只精確到檢查間隔。C 塗鴉測試在視窗保持前景、使用主播端真實 requestAnimationFrame 迴圈時執行。
> 尚未完成：Safari、iOS、Android 實機與真實攝影機（含左右轉頭的 3D 轉動）。

---

# v57.3 — 主播／觀眾視窗前後全螢幕重疊時 AR 特效消失修復

> 以下為遮擋修復（以 commit `4f7124c` 為基準）的全部修改。標記一律為 `edit by yanxi - 新增（v57.3 遮擋修復）`，或 `edit by yanxi - 原始程式碼（v57.3 修改前，保留備查）` ＋ `edit by yanxi - 修改後的程式碼（v57.3 遮擋修復）`。沒有刪除任何程式碼，也沒有停用任何既有功能。不支援新機制的瀏覽器完全走原本的程式路徑。

## v57.3-0. 原因（實測，不是推測）

左右並排時，兩個視窗都看得到。前後重疊時，Chrome（Windows）的 **Native Window Occlusion** 會把「被另一個視窗完全蓋住」的視窗當成 hidden。這和切換分頁不同：主播分頁仍是該視窗的前景分頁，只是整個視窗被蓋住。

被蓋住的主播頁面實測（Chrome 158、Windows 11；三個獨立的 Chrome 程序，各自最大化、前後重疊；以 Win32 z-order 計算主播視窗被上層視窗覆蓋 100%）：

| 項目 | 主播視窗被蓋住 | 主播視窗可見 |
|---|---|---|
| `document.visibilityState` | `hidden` | `visible` |
| `requestAnimationFrame` | **0 FPS** | 144 FPS（螢幕更新率） |
| `requestVideoFrameCallback`（攝影機 `<video>`） | **0 FPS** | 24 FPS |
| 主執行緒 `setInterval(100)` 實際間隔 | 約 1000 ms | 約 100 ms |
| Dedicated Worker `setInterval(40)` 實際間隔 | 46 ms（不受節流） | — |
| `MediaStreamTrackProcessor` 攝影機影格 | **24 FPS** | 24 FPS |
| 攝影機 `<video>` 目前影格 | 與攝影機最新影格相同（0 格差） | 同左 |
| 舊版 Face Mesh 推論（由攝影機影格觸發） | 約 24 次／秒 | — |
| 畫布輸出 `captureStream(24)` | 17.8 FPS | — |
| 畫布輸出 `captureStream(0)` ＋ 每格 `requestFrame()` | **23.9 FPS** | 24 FPS |
| `MediaStreamTrackGenerator` 輸出 | 23.9 FPS | — |

因此主播視窗被蓋住時會發生下列連鎖反應（全部是 LiveCast 自己的程式，不是瀏覽器直接把特效拿掉）：

1. `drawCameraFrame`（`independent-media-v43.js`）只靠 `requestAnimationFrame` 驅動，rAF 停止後 `localOutputCanvas` 不再更新（合成 0 FPS）。
2. `selectedCameraVideoTrack()`（`index.html`）是 `document.hidden ? rawTrack : filteredTrack`：**頁面 hidden 時，App 主動改送原始攝影機**（這就是 raw-camera fallback）。濾鏡與 AR 特效從 WebRTC 畫面消失。
3. 既有 `visibilitychange` 監聽器取消 rAF；v57.2 的 `onHostVisibility` 結束進行中的互動；人體分割（`Body.tick`）在 hidden 時不推論。
4. 觀眾端看到的是沒有特效的原始畫面。主播端也沒有臉部 landmarks，觀眾無法瞄準（A/B 實測：關閉本次修復時，觀眾端在主播被蓋住時取得的臉部幾何為空）。

左右並排時，兩個視窗都是 visible，上述 1～4 都不會發生，所以只有前後重疊會失效。

## v57.3-1. 方案評估

| 方案 | 實測／評估 | 結論 |
|---|---|---|
| 把 rAF 換成 `setInterval` | 被蓋住時主執行緒計時器約 1 秒一次，只會變成 1 FPS | 不採用 |
| `requestVideoFrameCallback` | 被蓋住時 0 FPS（與 rAF 相同，依附畫面更新流程） | 不採用 |
| **A. 影格驅動：`MediaStreamTrackProcessor` 讀攝影機影格，觸發既有 `drawCameraFrame`** | 被蓋住時攝影機影格 24 FPS；`<video>` 影格與攝影機同步，既有合成程式（`drawImage(localVideo)`、Face Mesh、AR 特效）可直接沿用；輸出改 `captureStream(0)` ＋ `requestFrame()` 達 23.9 FPS | **採用** |
| B. Worker ＋ OffscreenCanvas | Worker 計時器不受節流（46 ms）。但既有 Face Mesh（舊版 solutions）依賴 DOM 與全域 `Module`，AR 特效引擎、濾鏡與合成也全部在主執行緒；搬進 Worker 等於重寫 LiveCast。方案 A 實測已在主執行緒達到 24 FPS，所以不需要 Worker | 不採用（記錄為未來選項） |
| C. 平台限制與替代方案 | 見 v57.3-4 | 寫入 README |

設計限制（皆遵守）：只有一個輸出來源 `localOutputCanvas` → WebRTC；`MediaStreamTrackProcessor` 讀的是**同一支攝影機軌道的 `clone()`**，只用來取得影格時間，不建立新的 `getUserMedia` 攝影機串流；支援時 rAF 不再驅動合成，所以沒有第二個繪製迴圈；六種禮物與四種 AR 特效的程式都沒有改動。

## v57.3-2. 修改總覽

| # | 修改檔案 | 修改類型 | 位置（目前行號） | 摘要 |
|---|---|---|---|---|
| 63 | `static/host-frame-pump.js` | 新增（新檔案） | 全檔 | `LiveCastFramePump`：攝影機影格驅動合成、24 FPS 節流、背壓、`captureStream(0)`＋`requestFrame()`、看門狗、統計 |
| 64 | `static/independent-media-v43.js` | 新增 | 36–37 | 關閉攝影機時停止影格驅動 |
| 65 | `static/independent-media-v43.js` | 新增 | 56–57 | 取得 `LiveCastFramePump` |
| 66 | `static/independent-media-v43.js` | **修改**（原碼保留為註解） | 58–66 | `drawCameraFrame(now, pumped)`：影格驅動時不排 rAF |
| 67 | `static/independent-media-v43.js` | 新增 | 76–77 | 合成完成後 `pump.composed(now)`（送出這一格） |
| 68 | `static/independent-media-v43.js` | **修改**（原碼保留為註解） | 79–86 | 輸出串流改由 pump 建立；啟動影格驅動；不支援時才排 rAF |
| 69 | `static/independent-media-v43.js` | 新增 | 113–114 | 包裝 `stopStreamLocally`，停止串流時停止影格驅動 |
| 70 | `index.html` | **修改**（原碼保留為註解） | 998–1000 | `interactive-effects.js` 快取版本號 |
| 71 | `index.html` | 新增 | 1001–1002 | 載入 `host-frame-pump.js` |
| 72 | `index.html` | **修改**（原碼保留為註解） | 3190–3194 | `selectedCameraVideoTrack`：合成運作中一律送合成畫面 |
| 73 | `index.html` | **修改**（原碼保留為註解） | 3224–3253 | `visibilitychange`：影格驅動時不停止、不重畫畫布 |
| 74 | `index.html` | 新增 | 3254–3260 | 合成中斷／恢復時重新選擇送出的影像 |
| 75 | `index.html` | **修改**（原碼保留為註解） | 3560–3562 | `independent-media-v43.js` 快取版本號 |
| 76 | `static/interactive-effects.js` | 新增 | 82–84 | `backgroundCompositing()` |
| 77 | `static/interactive-effects.js` | 新增 | 420–421 | `Body.tick` 記錄執行時間 |
| 78 | `static/interactive-effects.js` | **修改**（原碼保留為註解） | 423–426 | `Body.tick`：背景合成中仍推論人體分割 |
| 79 | `static/interactive-effects.js` | 新增 | 450–457 | `Body.kick(now)`：由合成影格推動人體分割 |
| 80 | `static/interactive-effects.js` | 新增 | 2176–2177 | 診斷面板加入背景執行資訊 |
| 81 | `static/interactive-effects.js` | 新增 | 2185–2186 | `onHostVisibility`：背景合成中不結束互動 |
| 82 | `static/interactive-effects.js` | 新增 | 2191–2199 | `onCompositeStalled()` |
| 83 | `static/interactive-effects.js` | 新增 | 2201–2268 | `BG` 背景執行與影像輸出診斷、`bgPanelText()` |
| 84 | `static/interactive-effects.js` | 新增 | 2269–2271 | 包裝 `Body.onResult` 計算人體分割推論次數 |
| 85 | `static/interactive-effects.js` | 新增 | 2281–2283 | 每次合成呼叫 `Body.kick`、`BG.onCompose` |
| 86 | `static/interactive-effects.js` | 新增 | 2298–2299 | `BG.start()` |
| 87 | `static/interactive-effects.js` | 新增 | 2348–2350 | 對外 `backgroundDiagnostics`、`onCompositeStalled` |
| 88 | `README.md` | 新增＋**修改**（原碼保留為註解） | 22、76、83–85、93–100 | 專案結構、現行檔案對照表（直播間列）、遮擋架構／診斷／平台限制 |
| 89 | `YANXI_EDIT_LOG.md` | 新增 | v57.3 章 | 本章 |

## v57.3-3. 各項修改明細

### #63 `static/host-frame-pump.js`（新增，新檔案）
- 新內容：`window.LiveCastFramePump`
  - `supported()`：需要 `MediaStreamTrackProcessor`、`VideoFrame`、`HTMLCanvasElement.captureStream`、`CanvasCaptureMediaStreamTrack.requestFrame`；網址 `?ixpump=0` 時停用。
  - `createOutputStream(canvas)`：支援時 `canvas.captureStream(0)`，否則 `captureStream(24)`（與原本相同）。
  - `start(cameraTrack, onFrame)`：以 `cameraTrack.clone()` 建立 `MediaStreamTrackProcessor({ maxBufferSize: 1 })`。每讀到一格就記錄時間戳記並立即 `close()`，再以相位累加器節流到 24 FPS，然後呼叫 `onFrame`。不支援或建立失敗時回傳 `false`。
  - `composed(t)`：合成完成時對輸出軌道 `requestFrame()`，合成影格與送出影格一一對應。
  - 看門狗（500 ms）：合成中斷 ≥ 1.5 秒（啟動後 4 秒內沒有任何合成也算）時發出 `stall`，下一次合成發出 `recover`。看門狗本身若被延後超過 1.6 秒，代表主執行緒剛被長時間佔用（例如第一次載入模型），該輪不判定，避免誤判。
  - `stats()`：模式、輸出模式、攝影機輸入／合成／輸出 FPS、丟棄與節流略過的影格數、最後影格年齡、中斷次數。
- 原因：被蓋住時 rAF 0 FPS，而攝影機影格仍有 24 FPS。
- 影響：只在主播端啟用攝影機時運作。`maxBufferSize: 1` 讓主執行緒忙碌時瀏覽器只保留最新一格，不會累積延遲。

### #64 `stopCamera`（新增）
- 新內容：`window.LiveCastFramePump?.stop();`（停止讀取器與攝影機軌道複本；原攝影機軌道不受影響）

### #65 `const pump`（新增）
- 新內容：`const pump=window.LiveCastFramePump||null;`

### #66 `drawCameraFrame`（修改）
- 原始內容：
  - `drawCameraFrame=function draw(now){`
  - `if(!cameraOn())return;renderFrameId=requestAnimationFrame(draw);if(now-last<1000/24||localVideo.readyState<2)return;last=now;`
- 新內容：
  - `drawCameraFrame=function draw(now,pumped){`
  - `if(!cameraOn())return;if(!pumped){if(pump&&pump.active)return;renderFrameId=requestAnimationFrame(draw);if(now-last<1000/24)return;}if(localVideo.readyState<2)return;last=now;`
- 原因：由攝影機影格觸發時（`pumped`）不排 rAF。影格驅動運作中，其他地方排入的 rAF（例如既有 `visibilitychange`）呼叫進來時直接返回，不會形成第二個迴圈。
- 影響：不支援影格驅動時，邏輯與原本完全相同。函式其餘部分（濾鏡、Face Mesh、AR 特效合成）沒有改動。

### #67 合成完成（新增）
- 新內容：`if(pump)pump.composed(now);`

### #68 輸出串流與啟動（修改）
- 原始內容：`…filteredCameraStream=localOutputCanvas.captureStream(24);outboundMediaStream.addTrack(selectedCameraVideoTrack());localCard.style.display='flex';if(!document.hidden)renderFrameId=requestAnimationFrame(drawCameraFrame);`
- 新內容：
  - `filteredCameraStream=pump?pump.createOutputStream(localOutputCanvas):localOutputCanvas.captureStream(24);`
  - `const pumpOn=!!pump&&pump.start(capture.getVideoTracks()[0],t=>{if(drawCameraFrame)drawCameraFrame(t,true);});`
  - `…if(!pumpOn&&!document.hidden)renderFrameId=requestAnimationFrame(drawCameraFrame);`
- 原因：輸出仍是同一個 `localOutputCanvas`（主播預覽＝WebRTC 來源）；被蓋住時由攝影機影格持續合成與送出。
- 影響：支援但啟動失敗時，改由 rAF 驅動，並在每次合成後 `requestFrame()`（輸出仍正常）。

### #69 停止串流（新增）
- 新內容：`const stopStreamWithoutPump=stopStreamLocally;stopStreamLocally=function(){window.LiveCastFramePump?.stop();stopStreamWithoutPump();};`

### #70、#75 `index.html` 快取版本號（修改）
- 原始內容：`interactive-effects.js?v=57-8`、`independent-media-v43.js?v=57-1`
- 新內容：`interactive-effects.js?v=57-9`、`independent-media-v43.js?v=57-2`

### #71 載入 `host-frame-pump.js`（新增）
- 新內容：`<script src="/static/host-frame-pump.js?v=57-4"></script>`（在 `interactive-effects.js` 之後、`independent-media-v43.js` 之前載入）

### #72 `selectedCameraVideoTrack`（修改）
- 原始內容：`return document.hidden ? rawTrack : (filteredTrack || rawTrack);`
- 新內容：先判斷 `if (window.LiveCastFramePump?.isCompositing()) return filteredTrack || rawTrack;`，否則執行原本那一行（原行保留執行，並另以註解保留）。
- 原因：這就是 App 端的 raw-camera fallback。合成仍在運作時，不再因為 hidden 就改送原始攝影機。
- 影響：只有在「不支援影格驅動」或「合成實際中斷超過 1.5 秒」時，才沿用原本的原始攝影機備援。

### #73 `visibilitychange`（修改）
- 原始內容：整段監聽器（取消 rAF、visible 時重新排 rAF 並畫一張原始畫面＋濾鏡、hidden 時顯示「背景直播中，返回頁面後恢復濾鏡。」）已以註解完整保留。
- 新內容：加入 `const frameDriven = !!window.LiveCastFramePump?.isCompositing();`。影格驅動運作中時，不重新排 rAF、不重畫原始畫面（否則主播預覽會閃一張沒有 AR 特效的畫面），也不顯示背景提示。仍呼叫 `syncPublishedCameraTrack()`。
- 影響：不支援影格驅動時，行為與原本完全相同。

### #74 合成中斷／恢復（新增）
- 新內容：`LiveCastFramePump.on("stall", …)` → `LiveCastInteractive.onCompositeStalled()`＋`syncPublishedCameraTrack()`；`on("recover", …)` → `syncPublishedCameraTrack()`
- 原因：瀏覽器若連攝影機影格都暫停（例如系統暫停整個瀏覽器），合成不可能繼續。此時沿用既有的原始攝影機備援，並結束進行中的互動，避免恢復後出現觀眾沒看過的中途狀態。

### #76 `backgroundCompositing()`（新增）
- 新內容：`const backgroundCompositing = () => !!(window.LiveCastFramePump && window.LiveCastFramePump.isCompositing());`

### #77、#78 `Body.tick`（新增＋修改）
- #77 新內容：`this.lastRunAt = now;`
- #78 原始內容：`if (this.state === 'ready' && video && video.readyState >= 2 && video.videoWidth && !document.hidden) {`
- #78 新內容：`… && (!document.hidden || backgroundCompositing())) {`
- 原因：被蓋住時仍在合成與送出，人體分割遮罩（Emoji 命中、灌酒判斷）必須持續更新。

### #79 `Body.kick(now)`（新增）
- 新內容：只有在已排程（`timer` 存在）、模型 ready、背景合成中，且距上次推論已超過 `interval` 時，才提前執行一次 `tick()`。
- 原因：hidden 時 `setTimeout` 被降到約 1 秒一次。改由合成影格檢查是否到期，所以不會與 `setTimeout` 重複推論。

### #80 診斷面板（新增）
- 新內容：`this.el.textContent += '\n' + bgPanelText();`

### #81 `onHostVisibility`（新增）
- 新內容：`if (backgroundCompositing()) return;`
- 原因：v57.2 在主播進入背景時結束互動，是因為當時一定改送原始攝影機。現在背景仍送合成畫面，所以不需要結束。
- 影響：不支援影格驅動時與 v57.2 相同。

### #82 `onCompositeStalled()`（新增）
- 新內容：主播端結束所有進行中的 session、清除飛行中的 Emoji，並把 `BG.stallEvents` 加一。

### #83 `BG` 診斷（新增）
- 只看 `document.hidden` 不夠，所以實際量測下列指標：
  - `requestAnimationFrame` 間隔與 FPS、主執行緒計時器（250 ms）實際間隔；兩者只在開發模式 `?ixdebug=1／2` 啟用，只記錄時間、不繪製。
  - 攝影機輸入、Face Mesh 結果、人體分割結果、合成、輸出各自的 FPS。
  - WebRTC 編碼影格數與 FPS；觀眾端以 `getStats` 讀取 `framesDecoded`、`framesDropped`。
  - 進行中的特效數，以及目前送出的是合成畫布還是原始攝影機。
- `snapshot()` 欄位：`visibilityState`、`hidden`、`hasFocus`、`rafDelta`、`rafFps`、`rafStalledMs`、`timerDelta`、`throttling`、`cameraInputFPS`、`faceInferenceFPS`、`poseInferenceFPS`、`composeHostFPS`、`outputFrameFPS`、`outboundFramesEncoded`、`outboundEncodedFps`、`inboundFramesDecoded`、`inboundDecodedFps`、`droppedFrames`、`activeEffectSessions`、`effectRenderState`（`idle`／`composited into output`／`stalled`／`NOT visible to viewers (raw camera published)`）、`effectFramesComposed`、`publishedSource`、`compositeStalls`、`framePump`
- `bgPanelText()`：面板上的 `[background]`、`[host pipeline]`、`[host output]`（觀眾端為 `[viewer video]`）三行。

### #84 `Body.onResult` 包裝（新增）
- 新內容：`const bodyOnResultOriginal = Body.onResult; Body.onResult = function (...args) { BG.poseTimes.push(nowMs()); …; return bodyOnResultOriginal.apply(this, args); };`（原函式不變）

### #85 `composeHostFrameSynced`（新增）
- 新內容：`Body.kick(o.now); BG.onCompose(o.now, Host.hasState(o.now));`

### #86 初始化（新增）
- 新內容：`BG.start();`（非開發模式時直接返回）

### #87 對外介面（新增）
- 新內容：`backgroundDiagnostics: () => BG.snapshot()`、`onCompositeStalled: () => onCompositeStalled()`

### #88 `README.md`（新增＋修改）
- 專案結構加入 `host-frame-pump.js`。
- 現行檔案對照表「直播間」列加入 `static/host-frame-pump.js`；v57.3 修改前的列以 `<!-- -->` 保留。
- 新增 v57.3 說明：遮擋原因、影格驅動架構、實測數據、開發診斷、平台限制、第一次載入模型的停頓、替代方案。

## v57.3-4. 平台限制與替代方案

| 情況 | 行為 |
|---|---|
| Chrome／Edge 桌面版（Windows 實測） | 主播視窗被完全蓋住時仍 24 FPS 合成並送出含 AR 特效的畫面 |
| Firefox、Safari（一般網頁沒有 `MediaStreamTrackProcessor`） | 維持原本行為：視窗被蓋住或分頁在背景時送原始攝影機（不含特效），並結束互動。診斷面板會顯示 `NOT visible to viewers (raw camera published)` |
| iOS／Android 瀏覽器 | App 切到背景時，系統會暫停攝影機或整個頁面，網頁無法繼續直播 |
| Chrome 更嚴格的背景節流，或系統暫停整個瀏覽器 | 若連攝影機影格都停止，看門狗在 1.5 秒後改送原始攝影機並結束互動；恢復後自動切回合成畫面。一般網頁無法保證這種情況下仍有 24 FPS |
| 第一次載入人體分割模型（GPU） | 主執行緒被佔用約 6.5 秒（可見）／7.5 秒（被蓋住），沒有著色器快取時實測。期間合成暫停，與遮擋無關；之後恢復 24 FPS |

需要「保證」背景直播時的替代方案：
1. Document Picture-in-Picture：主播把小視窗留在最上層，頁面保持可見。
2. 桌面應用程式（Electron 等，`backgroundThrottling: false`）。
3. 專用直播電腦以 `--disable-backgrounding-occluded-windows` 啟動 Chrome。
4. 伺服器端合成（主播只送原始影像與 landmarks）。這需要重新設計，不在本次範圍。

## v57.3-5. 測試結果（真實前後重疊的全螢幕 Chrome 視窗）

測試方式：
- 主播、觀眾 A、觀眾 B 是三個獨立的 Chrome 程序（各自的使用者設定檔），都最大化。以 Win32 `SetWindowPos`＋`SetForegroundWindow` 切換前後，每次記錄 z-order、覆蓋率與各頁的 `visibilityState`。
- 攝影機是假鏡頭：MediaPipe 範例人像左右擺動 ±150 px、傾斜 ±7°，每 4 秒循環。這是 2D 移動，**不是真人左右轉頭**。
- 觀眾 A 用 CDP 送出真實滑鼠事件；觀眾 B 送出與正式客戶端相同格式的 WebSocket 封包。
- 比對主播與觀眾 A「同一影格編號」（`?ixdebug=2`）的畫面：
  - 特效像素：與原始攝影機影格相差 > 50 的像素比例；
  - 同格差：觀眾畫面與主播同一格的平均像素差，沒有特效時約 6（影片壓縮誤差）。
- 表中數字為各階段的中位數。

| 測試 | 視窗狀態（實測） | 主播 rAF／主執行緒計時器 | 合成／輸出／編碼 FPS | 臉部／人體分割（次／秒） | 送出來源 | 特效像素：主播 → 觀眾 A | 結果 |
|---|---|---|---|---|---|---|---|
| 左右並排（對照組） | 主播、觀眾 A 都 visible，覆蓋率 0 | 124–137 FPS／100 ms | 24／24／24 | 12–15／6–10 | 合成畫布 | 灌酒 2.3%→2.1%、捏捏頭 6.3%→6.1%、Emoji 2.2%→1.8%（晃動 12 px）、塗鴉 0.67%→0.68%；同格差 6.4–7.3 | 通過 |
| 測試 1：主播在前、觀眾在後；B 灌酒，5 秒後觀眾 A 移到前面 | 主播 visible → hidden（覆蓋 100%）；A hidden → visible | 前段 144／100 ms，後段 0／1000 ms | 24／24／24 | 12／8 | 合成畫布 | 2.4%→2.1%；同格差 7.3 | 通過：A 被蓋住與移到前面兩段都看得到灌酒 |
| 測試 2：觀眾 A 在前、主播被蓋住；A 灌酒 7 秒 | 主播 hidden（覆蓋 100%） | 0／1000 ms | 24／24／24 | 12／7.7 | 合成畫布 | 2.5%→2.3%；同格差 7.2 | 通過 |
| 測試 3：B 捏捏頭、Emoji 番茄、雞蛋（A 被蓋住），再捏捏頭（主播被蓋住） | 主播 visible／A hidden；之後主播 hidden | 140／100 ms；之後 0／997 ms | 24／24／24 | 12／8–10 | 合成畫布 | 捏捏頭 5.9%→5.6%、番茄 2.6%→2.5%、雞蛋 2.5%→2.5%、主播被蓋住時捏捏頭 6.3%→6.0%；同格差 6.6–7.1 | 通過 |
| 測試 4：主播被蓋住 36 秒，A 持續互動（灌酒嘴巴、捏捏頭、番茄／雞蛋／番茄、灌酒身體、塗鴉），主播影像持續擺動與傾斜 | 主播全程 hidden（覆蓋 100%） | 0／1000 ms | 24／24／24 | 12／8 | 合成畫布（全程） | 2.7%→2.5%（Emoji 晃動最大 15.6 px）；同格差 7.0 | 通過：中斷 0 次 |
| 前後互換：B 灌酒 12 秒期間主播／A 前後互換 5 次 | 主播與 A 交替 visible／hidden | 交替 | 24／24／24 | 12／8.7 | 合成畫布（全程） | 2.5%→2.2%；同格差 7.3 | 通過：主播或觀眾重新顯示時特效持續，每次取樣（0.7 秒一次）送出的都是合成畫布 |
| 網路中斷：主播被蓋住，A 按住灌酒時停止送出封包 6 秒（WebSocket 未關閉） | 主播 hidden | 0／1000 ms | 24／24／24 | 12／8 | 合成畫布 | — | 主播端以既有 1.5 秒逾時結束 session（下一次取樣、2 秒內已結束），沒有卡住的特效；主播輸出全程 24 FPS |
| 主播關鏡（被蓋住且 A 按住灌酒時） | 主播 hidden | — | — | — | 無影像軌道 | — | session、Emoji、水漬、塗鴉全部歸零，影格驅動停止；觀眾端主播影像移除（主播仍在直播、只關閉鏡頭，A 的互動工具仍為選取狀態）。重新開鏡後恢復影格驅動、送出合成畫布 |
| A/B：同一套視窗配置，主播網址加 `?ixpump=0`（舊行為） | 主播 hidden（覆蓋 100%） | 0／993 ms | **合成 0**／—／24 | **0／0** | **原始攝影機** | 0%（觀眾端取不到臉部幾何，無法瞄準） | 重現原問題 |
| A/B：同一套視窗配置，正常網址（本次修復） | 主播 hidden（覆蓋 100%） | 0／1000 ms | 24／24／24（暖機後） | 12／7.7 | 合成畫布 | 3.2%→3.0%；同格差 7.3 | 通過。新頁面第一次載入臉部與人體分割模型時，主執行緒各停頓約 1～3 秒（期間送出影格減少），看門狗沒有誤判（中斷 0 次）；WebRTC 解析度在新連線的頻寬估計期間由 320×180 升到 960×540 |

> 每項測試中主播端 `stalls` 皆為 0。各測試在不同房間連線下執行，結果檔保存在本機暫存資料夾（未納入版控）。
> 尚未完成：Safari、Firefox、iOS、Android 實機，以及真實攝影機（含真人 3D 轉頭）。Firefox／Safari 不支援 `MediaStreamTrackProcessor`，依程式邏輯會走原本路徑（未實測）。
