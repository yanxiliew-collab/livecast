# YANXI_EDIT_LOG — LiveCast v57 AR 互動特效擴充

> 本檔記錄本次開發（LiveCast v57：灌酒／捏捏頭／臉部塗鴉／Emoji 砸主播）的**每一項**程式修改。
> 所有新增、修改、停用的程式碼在原始檔中都標記了 `edit by yanxi`；被修改的既有程式碼一律以註解保留原文，**沒有直接刪除任何既有程式碼**。

## 0. 總覽

| # | 修改檔案 | 修改類型 | 位置（目前行號） | 摘要 |
|---|---|---|---|---|
| 1 | `static/interactive-effects.js` | 新增（新檔案） | 全檔 | AR 互動特效引擎（主播端合成 + 觀眾端 Pointer Events） |
| 2 | `static/interactive-effects.css` | 新增（新檔案） | 全檔 | 選單區塊、預覽動畫、工具列、擷取層、按住回饋 |
| 3 | `static/independent-media-v43.js` | 新增 | 124–125 | 關閉攝影機時清除互動特效狀態 |
| 4 | `static/independent-media-v43.js` | **修改**（原碼保留為註解） | 142–173 | `drawCameraFrame`：Face Mesh 依特效需求啟動、特效合成進 `localOutputCanvas` |
| 5 | `static/independent-media-v43.js` | 新增 | 211–212 | 包裝 `stopStreamLocally`，停止串流時清除特效 |
| 6 | `index.html` | **修改**（原碼保留為註解） | 6–8 | `i18n.js` 快取版本號 |
| 7 | `index.html` | 新增 | 948–949 | 載入 `interactive-effects.css` |
| 8 | `index.html` | 新增 | 1059–1067 | 「互動特效」選單內新增 AR 互動特效區塊（4 個按鈕） |
| 9 | `index.html` | 新增 | 1133–1136 | 載入 `interactive-effects.js` |
| 10 | `index.html` | 新增 | 1564–1565 | 登入失效時結束互動工具 |
| 11 | `index.html` | 新增 | 1942–1943 | WebSocket 斷線時終止觀眾端互動 |
| 12 | `index.html` | **修改**（原碼保留為註解） | 1986–1991 | `auth_required` 加入 `interactive` scope |
| 13 | `index.html` | 新增 | 2038–2039 | 角色確定後通知引擎 |
| 14 | `index.html` | 新增 | 2171–2172 | 主播 `video_stop` 時結束觀眾端工具 |
| 15 | `index.html` | 新增 | 2192–2225 | 處理 `interactive_effect`／`interactive_notice`／`interactive_status` |
| 16 | `index.html` | 新增 | 4082–4104 | `LiveCastInteractive.init(...)` 依賴注入初始化 |
| 17 | `index.html` | **修改**（原碼保留為註解） | 4107–4109 | `independent-media-v43.js` 快取版本號 |
| 18 | `main.py` | 新增 | 19–20 | `import re` |
| 19 | `main.py` | 新增 | 528–721 | 互動特效白名單、`TokenBucket`、連線狀態、封包驗證、逾時代送 end |
| 20 | `main.py` | 新增 | 739–740 | 每條連線建立 `InteractiveConnectionState` |
| 21 | `main.py` | 新增 | 747–748 | 保留原始封包長度 `raw_length` |
| 22 | `main.py` | **修改**（原碼保留為註解） | 754–770、780 | 封包類型白名單加入 `interactive_effect` |
| 23 | `main.py` | 新增 | 791–793 | 每個封包檢查逾時的互動 session |
| 24 | `main.py` | 新增 | 836–925 | `interactive_effect` 處理：登入、大小、座標、頻率、session、只轉送主播、聊天室提示 |
| 25 | `main.py` | 新增 | 1373–1377 | 連線結束（含網路中斷）時代送 end 給主播 |
| 26 | `static/i18n.js` | 新增 | 804–860 | 新介面文字：英文／德文／馬來文 |
| 27 | `static/i18n.js` | 新增 | 932–933 | 聊天室提示模板「使用互動 [特效名稱]」 |
| 28 | `README.md` | 新增＋**修改**（原碼保留為註解） | 18–21、71–88、147–150、154–174 | 專案結構、現行檔案對照表（直播間列）、Git Branch 規範、程式碼修改紀錄規範 |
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
| 30 | `main.py` | **修改**（原碼保留為註解） | 537–542 | 白名單加入選填欄位 `viewLagMs` |
| 31 | `main.py` | 新增 | 553–554 | `INTERACTIVE_MAX_VIEW_LAG_MS = 5000` |
| 32 | `main.py` | **修改**（原碼保留為註解） | 686–699 | `viewLagMs` 驗證後一併轉送 |
| 33 | `main.py` | 新增 | 890–891 | 記錄 start 的 `seq` |
| 34 | `main.py` | 新增 | 896–899 | `seq` 不遞增的 update 丟棄，`end` 不檢查 |
| 35 | `main.py` | 新增 | 909–916 | `serverReceivedAt`；start／end／clear 回覆 `interactive_ack` |
| 36 | `static/interactive-effects.js` | **修改**（原碼保留為註解） | 251–277 | `faceAnchor` 可用歷史影格 landmarks |
| 37 | `static/interactive-effects.js` | **修改**（原碼保留為註解） | 397–409 | Pose 建立時隔離舊版 Face Mesh 全域 `Module` |
| 38 | `static/interactive-effects.js` | **修改**（原碼保留為註解） | 1101–1127 | 塗鴉點以觀眾看到的影格錨定（含暫存重播） |
| 39 | `static/interactive-effects.js` | 新增 | 1186–1189 | 主播端驗證後保留 `seq`、`serverReceivedAt`、`viewLagMs` |
| 40 | `static/interactive-effects.js` | 新增＋**修改** | 1224–1282 | 排序／重複／過期／重播保護、影格對齊目標、按住鎖定 |
| 41 | `static/interactive-effects.js` | 新增 | 1293–1294 | 已結束 session 記錄（防重播） |
| 42 | `static/interactive-effects.js` | **修改**（原碼保留為註解） | 1324–1343 | 灌酒目標點與嘴巴／臉／身體分類 |
| 43 | `static/interactive-effects.js` | **修改**（原碼保留為註解） | 1448–1453 | 捏捏頭手掌位置 |
| 44 | `static/interactive-effects.js` | **修改**（原碼保留為註解） | 1498–1501 | Emoji 落點 |
| 45 | `static/interactive-effects.js` | **修改**（原碼保留為註解） | 1611–1614 | Emoji 準心位置 |
| 46 | `static/interactive-effects.js` | **修改**（原碼保留為註解） | 1639–1643 | 動畫 dt 上限 0.1 → 0.25 秒 |
| 47 | `static/interactive-effects.js` | 新增 | 1703–1712 | `isolateLegacyModule`；隔離期間暫停 Face Mesh 推論 |
| 48 | `static/interactive-effects.js` | 新增 | 1722–1723 | 重設時清除影格歷史 |
| 49 | `static/interactive-effects.js` | 新增 | 1853–1854、1867–1868 | 觀眾端開始／停止追蹤主播影片影格 |
| 50 | `static/interactive-effects.js` | 新增 | 1893–1894 | 封包附上 `viewLagMs` |
| 51 | `static/interactive-effects.js` | **停用**＋修改 | 1926–1928、1943–1946、1993–1995 | 停用本機預覽筆跡與丟出動畫 |
| 52 | `static/interactive-effects.js` | 新增 | 2026–2388 | 同步模組：影格歷史、時鐘、對齊、`ViewLag`、診斷、面板、影格標記、背景處理、合成包裝 |
| 53 | `static/interactive-effects.js` | 新增 | 2500–2501、2504 | 啟動診斷面板與主播背景處理 |
| 54 | `static/interactive-effects.js` | **修改**（原碼保留為註解） | 2524–2527 | 對外 `composeHostFrame` 指向包裝版本 |
| 55 | `static/interactive-effects.js` | 新增 | 2556–2564 | `noteRtt`、`onAck`、`syncDiagnostics`、`debug` |
| 56 | `static/interactive-effects.css` | **停用**＋新增 | 90–103 | 停用游標傾斜／丟出動畫；按住時隱藏圖示；診斷面板樣式 |
| 57 | `index.html` | **修改**（原碼保留為註解） | 949–951、1134–1136 | 互動特效 CSS／JS 快取版本號 |
| 58 | `index.html` | 新增 | 1968–1969 | pong 時提供 RTT |
| 59 | `index.html` | 新增 | 2202–2206 | 處理 `interactive_ack` |
| 60 | `index.html` | 新增 | 4093–4097 | 依賴注入：WebRTC 連線、目前送出軌道、Face Mesh 是否忙碌 |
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
| 64 | `static/independent-media-v43.js` | 新增 | 126–127 | 關閉攝影機時停止影格驅動 |
| 65 | `static/independent-media-v43.js` | 新增 | 148–149 | 取得 `LiveCastFramePump` |
| 66 | `static/independent-media-v43.js` | **修改**（原碼保留為註解） | 150–158 | `drawCameraFrame(now, pumped)`：影格驅動時不排 rAF |
| 67 | `static/independent-media-v43.js` | 新增 | 174–175 | 合成完成後 `pump.composed(now)`（送出這一格） |
| 68 | `static/independent-media-v43.js` | **修改**（原碼保留為註解） | 177–186 | 輸出串流改由 pump 建立；啟動影格驅動；不支援時才排 rAF |
| 69 | `static/independent-media-v43.js` | 新增 | 213–214 | 包裝 `stopStreamLocally`，停止串流時停止影格驅動 |
| 70 | `index.html` | **修改**（原碼保留為註解） | 1136–1138 | `interactive-effects.js` 快取版本號 |
| 71 | `index.html` | 新增 | 1145–1146 | 載入 `host-frame-pump.js` |
| 72 | `index.html` | **修改**（原碼保留為註解） | 3693–3697 | `selectedCameraVideoTrack`：合成運作中一律送合成畫面 |
| 73 | `index.html` | **修改**（原碼保留為註解） | 3727–3756 | `visibilitychange`：影格驅動時不停止、不重畫畫布 |
| 74 | `index.html` | 新增 | 3757–3763 | 合成中斷／恢復時重新選擇送出的影像 |
| 75 | `index.html` | **修改**（原碼保留為註解） | 4109–4111 | `independent-media-v43.js` 快取版本號 |
| 76 | `static/interactive-effects.js` | 新增 | 82–84 | `backgroundCompositing()` |
| 77 | `static/interactive-effects.js` | 新增 | 420–421 | `Body.tick` 記錄執行時間 |
| 78 | `static/interactive-effects.js` | **修改**（原碼保留為註解） | 423–426 | `Body.tick`：背景合成中仍推論人體分割 |
| 79 | `static/interactive-effects.js` | 新增 | 450–457 | `Body.kick(now)`：由合成影格推動人體分割 |
| 80 | `static/interactive-effects.js` | 新增 | 2269–2270 | 診斷面板加入背景執行資訊 |
| 81 | `static/interactive-effects.js` | 新增 | 2278–2279 | `onHostVisibility`：背景合成中不結束互動 |
| 82 | `static/interactive-effects.js` | 新增 | 2284–2292 | `onCompositeStalled()` |
| 83 | `static/interactive-effects.js` | 新增 | 2294–2361 | `BG` 背景執行與影像輸出診斷、`bgPanelText()` |
| 84 | `static/interactive-effects.js` | 新增 | 2362–2364 | 包裝 `Body.onResult` 計算人體分割推論次數 |
| 85 | `static/interactive-effects.js` | 新增 | 2389–2391 | 每次合成呼叫 `Body.kick`、`BG.onCompose` |
| 86 | `static/interactive-effects.js` | 新增 | 2502–2503 | `BG.start()` |
| 87 | `static/interactive-effects.js` | 新增 | 2560–2562 | 對外 `backgroundDiagnostics`、`onCompositeStalled` |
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

---

# v57.4 — 貼圖、特效文字、使用者名稱標籤左右顛倒修正

> 以下為方向修正（以 commit `159c9af` 為基準）的全部修改。標記一律為 `edit by yanxi - 新增（v57.4 方向修正）`，或 `edit by yanxi - 原始程式碼（v57.4 修改前，保留備查）` ＋ `edit by yanxi - 修改後的程式碼（v57.4 方向修正）`。沒有刪除任何程式碼，也沒有移除任何功能。四種 AR 特效與六種禮物的行為不變（禮物程式沒有修改）。本次沒有修改任何 JSON 檔案。

## v57.4-0. 原因（追蹤程式碼並實測，不是推測）

鏡像發生在**顯示層的 CSS**，不在畫布繪製流程裡：

- `static/independent-media-v43.js` 第 7 行（修改前）注入樣式 `#localOutputCanvas, .stream-card:not(.screen-share-card) > video { transform: scaleX(-1) }`。
- `localOutputCanvas` 是主播端唯一的合成畫布。以下內容全部畫在這張畫布上，再由 `captureStream` 送進 WebRTC：
  - 攝影機與濾鏡；
  - AR 特效：擬聲字 `SPLAT!` 等、`drawLabel` 名稱標籤、Emoji、捏捏頭手掌、`Hic!`。
- 這條 CSS 規則造成：
  1. **主播預覽**：整張畫布被水平翻轉，畫布內所有文字、Emoji、名稱標籤都左右顛倒。使用者截圖中的 `SPLAT!` 與「122」就是這個原因。
  2. **觀眾端**：同一條規則也套在遠端攝影機 `<video>` 上。觀眾看到的主播畫面一樣是鏡像，文字一樣顛倒。換句話說，修改前觀眾端並不是「正常畫面」，而是被 CSS 鏡像過的畫面。
  3. **WebRTC 實際送出的影像**（畫布本身）方向正確：文字正常，攝影機是真實方向。

已檢查、但不是原因的項目：

| 檢查項目 | 結果 |
|---|---|
| 畫布 `scale`／`translate`／`setTransform`／`save`／`restore` | 所有變形都包在 `save()`／`restore()` 內，沒有任何 `scale(-1, 1)`，也沒有雙重鏡像 |
| 名稱標籤是否繼承父元素鏡像 | 直播卡 DOM 標籤（`.stream-label`，例如「occhost22aa（主講人）」）不在被鏡像的元素裡，方向一直正確。截圖中的「122」不是 DOM 標籤，而是畫布上的 `drawLabel`（送出者名稱），所以跟著畫布一起被翻轉 |
| 禮物特效（`gift-effects-v2`） | DOM 舞台掛在 `.video-container`，不在被鏡像的元素裡。實測禮物節點的祖先沒有任何負 `scaleX` |
| 預覽與 WebRTC 是否不同邏輯 | 修改前兩者是同一張畫布，只差在 CSS 顯示；觀眾端套用的是同一條 CSS 規則 |
| 觀眾點擊座標 | `Viewer.mapPointer` 以 `getComputedStyle(video).transform` 自動偵測鏡像並反轉 x。移除鏡像後偵測結果自動變為「未鏡像」，不需修改，實測灌酒仍正確判定為嘴巴 |

## v57.4-1. 方案評估

| 方案 | 評估 | 結論 |
|---|---|---|
| 在文字、貼圖上再套一次 `scaleX(-1)` 抵銷 CSS 鏡像 | WebRTC 送出的畫面裡文字會變成反的；任何不套 CSS 鏡像的地方（錄影、日後的客戶端）都會顯示反字；觀眾看到的主播仍是鏡像 | 不採用（需求也明確禁止） |
| 只移除 CSS 鏡像 | 主播與觀眾都看到真實方向、文字正常，但主播失去自拍鏡像 | 保留為選項：網址加 `?ixmirror=0` |
| 翻轉整個主播畫面（改送鏡像影像給觀眾） | 違反「不要讓觀眾端的正常畫面變成鏡像」 | 不採用 |
| **自拍預覽與 WebRTC 輸出分開（採用）** | 輸出畫布保持真實方向（觀眾看到的就是它）；主播另有一張自拍預覽畫布，攝影機鏡像，文字／Emoji／標籤以正確方向補畫 | **採用** |

## v57.4-2. 架構：攝影機鏡像與貼圖方向如何分開

每一格的合成順序（`composeHostFrameSynced`）：

1. `Glyphs.clear()`。
2. 既有 `composeHostFrame` 照原順序繪製：攝影機 → 頭部形變／人物晃動 → 濾鏡 → 污漬、塗鴉、酒液、泡泡、星星、酒瓶。
   - 「有閱讀方向」的圖層（文字、名稱標籤、Emoji、手掌）此時不直接畫，而是呼叫 `Glyphs.add(ctx, draw)`。
   - `Glyphs.add` 記下當下的座標矩陣（包含人物晃動矩陣）與透明度。
3. 如果主播看得到預覽（`document.hidden` 為 false，且網址沒有 `?ixmirror=0`），把此時的輸出畫布水平翻轉複製到 `localPreviewCanvas`。做法是 `setTransform(-1, 0, 0, 1, W, 0)` 加上 `globalCompositeOperation = 'copy'`，並包在 `save()`／`restore()` 內。
4. `Glyphs.flush(輸出畫布, 0)`：以原本的矩陣、原本的方向繪製。結果與修改前的輸出相同，這就是送給觀眾的 WebRTC 畫面。
5. `Glyphs.flush(預覽畫布, W)`：以 `F·m` 繪製（`F` 為水平翻轉矩陣）。`draw` 在圖案自己的原點呼叫 `unflipAt` 再翻轉一次，所以**位置與旋轉角跟著鏡像，圖案本身不翻轉**。
6. `Glyphs.clear()`。開發模式影格標記（`?ixdebug=2`）在這之後才畫，而且只畫在輸出畫布上。

| 圖層 | WebRTC 輸出／觀眾 | 主播自拍預覽 |
|---|---|---|
| 攝影機、濾鏡 | 真實方向 | 鏡像（自拍） |
| 附著在臉或身體上的圖層：番茄等污漬、塗鴉、酒液、泡泡、星星、酒瓶、頭部形變 | 真實方向 | 跟著臉一起鏡像，留在臉上同一個位置 |
| 擬聲字（`SPLAT!`、`CRACK!`、`EWW!`、`HONK!`、`SLAP!`、`BONK!`、`CLINK!`）、`Hic!` | 正常 | 位置鏡像，文字正常 |
| 名稱標籤（`drawLabel`：送出者名稱） | 正常 | 位置鏡像，文字正常 |
| Emoji（粒子、飛行中、準心旁圖示） | 正常 | 位置鏡像，圖案不翻轉 |
| 捏捏頭手掌與手臂 | 正常 | 位置與頭部傾斜角鏡像，手掌圖案不翻轉 |
| DOM：直播卡名稱標籤、禮物特效 | 正常（未改動） | 正常（未改動） |

設計說明：

- **送出來源**：送給觀眾的仍然只有 `localOutputCanvas` 一個來源。`localPreviewCanvas` 只顯示給主播看，不進入 WebRTC。
- **觀眾端方向**：觀眾端移除了 CSS 鏡像，觀眾看到的主播是真實左右，不再是鏡像。
- **臉部塗鴉**：在主播自拍預覽中，塗鴉方向與觀眾看到的相反。例如觀眾畫「7」，主播預覽看到鏡像的「7」。塗鴉是畫在臉上的，自拍預覽就像照鏡子，塗鴉要留在臉上同一個位置就必須跟著臉鏡像。觀眾與 WebRTC 輸出看到的是觀眾實際畫的方向。主播若要看到與觀眾完全相同的畫面，可在網址加 `?ixmirror=0`。
- **效能**：預覽每格多一次 960×540 的 `drawImage`。文字、Emoji 只在畫面上有這些元素時才會重畫第二次。主播視窗被遮住（`document.hidden`）時略過預覽，v57.3 的背景合成不受影響。
- **上限**：`Glyphs` 每格最多 400 項，避免異常情況下無限增長。
- **舊紀錄**：本紀錄前面章節（附錄 A 的座標說明「已還原 CSS 水平鏡像」、v57.2-0 的「影像來源確認」）與 README v57.2 段落中「主播預覽就是同一個 `localOutputCanvas`」「鏡像只在顯示層（CSS）」的敘述，描述的是 v57.4 之前的狀態。現行狀態以本章為準。

## v57.4-3. 修改總覽

| # | 修改檔案 | 修改類型 | 位置（目前行號） | 摘要 |
|---|---|---|---|---|
| 90 | `static/independent-media-v43.js` | **修改**（原碼保留為註解）＋新增 | 7–14、44–46、54–55 | 移除輸出畫布與遠端影片的 CSS 鏡像；新增 `localPreviewCanvas`、`previewTarget()`、`mirrorToPreview()`、`?ixmirror=0` |
| 91 | `static/independent-media-v43.js` | 新增 | 139–140 | 預覽畫布與輸出畫布同尺寸 |
| 92 | `static/independent-media-v43.js` | **修改**（原碼保留為註解） | 166–173 | `drawCameraFrame`：合成時傳入 `preview`；沒有特效引擎時直接翻轉複製 |
| 93 | `static/independent-media-v43.js` | 新增 | 183–184 | 開鏡第一格也更新預覽 |
| 94 | `static/interactive-effects.js` | 新增 | 836–856 | `Glyphs` 延後繪製佇列、`unflipAt()` |
| 95 | `static/interactive-effects.js` | **修改**（原碼保留為註解） | 861–874 | `drawLabel` 名稱標籤改由 `Glyphs` 繪製 |
| 96 | `static/interactive-effects.js` | **修改**（原碼保留為註解） | 970–1004 | 粒子 `emoji`、`text`（擬聲字）改由 `Glyphs` 繪製 |
| 97 | `static/interactive-effects.js` | **修改**（原碼保留為註解） | 1427–1437 | 灌酒醉意文字 `Hic!` 改由 `Glyphs` 繪製 |
| 98 | `static/interactive-effects.js` | **修改**（原碼保留為註解） | 1472–1488 | 捏捏頭手掌與手臂改由 `Glyphs` 繪製 |
| 99 | `static/interactive-effects.js` | **修改**（原碼保留為註解） | 1532–1542 | 飛行中的 Emoji（含影子）改由 `Glyphs` 繪製 |
| 100 | `static/interactive-effects.js` | **修改**（原碼保留為註解） | 1619–1623 | 準心旁的 Emoji 圖示改由 `Glyphs` 繪製 |
| 101 | `static/interactive-effects.js` | 新增 | 2368–2383 | `composeHostFrameSynced`：清空佇列 → 合成 → 翻轉複製到預覽 → 文字畫到輸出與預覽 |
| 102 | `index.html` | **修改**（原碼保留為註解） | 1138–1140 | `interactive-effects.js` 快取版本號 `57-9` → `57-10` |
| 103 | `index.html` | **修改**（原碼保留為註解） | 4111–4113 | `independent-media-v43.js` 快取版本號 `57-2` → `57-3` |
| 104 | `README.md` | 新增 | 102–109 | 畫面方向（v57.4）說明 |
| 105 | `YANXI_EDIT_LOG.md` | 新增＋行號更新 | v57.4 章 | 本章；並依目前檔案重新計算前面各章的「位置（目前行號）」欄 |

## v57.4-4. 各項修改明細

### #90 CSS 鏡像與自拍預覽畫布（`independent-media-v43.js`，修改＋新增）
- 原始程式碼（保留為註解）：樣式 `#localOutputCanvas,.stream-card:not(.screen-share-card) > video{transform:scaleX(-1)}` 加上螢幕分享與靜音按鈕樣式。
- 新程式碼：
  - `previewMirror`：網址 `?ixmirror=0` 時為 `false`。
  - 樣式改為只隱藏其中一張畫布：預設隱藏 `#localOutputCanvas`，主播看 `#localPreviewCanvas`；`?ixmirror=0` 時相反。螢幕分享與靜音按鈕的樣式保持原樣。
  - 建立 `localPreviewCanvas`，插在 `localOutputCanvas` 後面，套用相同的既有 `.stream-card canvas` 樣式。
  - `previewTarget()`：主播看得到預覽時回傳 `{ ctx, canvas, copy }`，否則回傳 `null`。
  - `mirrorToPreview(W, H)`：`save` → `setTransform(-1, 0, 0, 1, W, 0)` → `copy` 合成模式 `drawImage(localOutputCanvas)` → `restore`。
- 原因：自拍預覽與 WebRTC 輸出方向分開管理；觀眾端不再鏡像。
- 影響：
  - 觀眾看到的主播由鏡像變成真實方向。
  - 主播看到的仍是自拍鏡像，但文字方向正確。
  - 輸出畫布 `display: none` 不影響 `captureStream`：`?ixpump=0` 實測仍有 22.5 FPS。

### #91 預覽畫布尺寸（新增）
- 新內容：開鏡設定輸出畫布尺寸後，`localPreviewCanvas` 設成相同的寬高。

### #92 `drawCameraFrame` 合成（修改）
- 原始程式碼（保留為註解）：
  - `if(ix)ix.composeHostFrame({...,drawFilter});`
  - `else{localCtx.drawImage(localVideo,0,0,W,H);drawFilter();}`
- 新程式碼：
  - `const preview=previewTarget();`
  - 有特效引擎時，`composeHostFrame` 多傳 `preview`；
  - 沒有特效引擎時，畫完後直接 `preview.copy()`（沒有文字可補畫）。

### #93 開鏡第一格（新增）
- 新內容：開鏡時輸出畫布先畫第一格，接著立即更新預覽，避免預覽空白一格。

### #94 `Glyphs` 與 `unflipAt`（新增）
- `Glyphs.add(ctx, draw)`：記下 `ctx.getTransform()` 與 `ctx.globalAlpha`，最多 400 項。
- `Glyphs.flush(ctx, mirrorWidth)`：
  - 每項都在 `save()`／`restore()` 內執行；
  - `setTransform(F ? F·m : m)` 後呼叫 `draw(ctx, unflip)`；
  - 例外由既有的 `logOnce` 記錄，不中斷串流。
- `unflipAt(ctx, unflip)`：只在預覽時，於圖案原點執行 `scale(-1, 1)`。

### #95～#100 有閱讀方向的圖層（修改）
- 原始程式碼全部保留為註解。
- 新程式碼的繪製內容（字型、顏色、外框、大小、位置、旋轉、擠壓、透明度）與原本相同。只有兩點不同：
  - 改以圖案中心或基準點為原點畫出；
  - 經過 `Glyphs.add`，由 #101 在每格最後繪製。
- 涵蓋：
  - #95 `drawLabel`：所有送出者名稱標籤，包含灌酒、捏捏頭、Emoji 瞄準、塗鴉。
  - #96 粒子 `emoji`、`text`（命中後的擬聲字）。
  - #97 `Hic!`。
  - #98 捏捏頭手掌與手臂。
  - #99 飛行中的 Emoji 與其影子。
  - #100 準心旁的 Emoji 圖示（準心圓圈左右對稱，維持原樣）。
- 輸出畫布上的圖層順序：這些圖層改為在每格最後才畫，所以永遠在同一格其他特效的上層。原本也大多是最後幾個繪製的圖層，實測畫面沒有可見差異。

### #101 `composeHostFrameSynced`（新增）
- 新內容：
  - `Glyphs.clear()`；
  - `composeHostFrame(o)`；
  - `o.preview` 存在時 `copy()`（例外由 `logOnce` 記錄）；
  - `Glyphs.flush(o.ctx, 0)`；
  - `o.preview` 存在時 `Glyphs.flush(o.preview.ctx, o.width)`；
  - `Glyphs.clear()`。
- 之後的診斷、影格標記、`Body.kick`、`BG.onCompose` 不變。

### #102、#103 `index.html` 快取版本號（修改）
- `interactive-effects.js?v=57-9` → `57-10`；`independent-media-v43.js?v=57-2` → `57-3`。原始 `<script>` 以 `<!-- -->` 保留。

### #104 `README.md`（新增）
- 新增「畫面方向（v57.4）」段落：原因、輸出與預覽的分工、塗鴉在自拍預覽中的方向、`?ixmirror=0`、測試摘要。
- 這段明確取代 v57.2 段落中「主播預覽就是同一個 `localOutputCanvas`」的敘述。原段落保持不變。

### #105 `YANXI_EDIT_LOG.md`
- 新增本章。
- 依目前檔案重新計算所有表格的「位置（目前行號）」欄，因為本次修改使 `interactive-effects.js`、`independent-media-v43.js`、`index.html` 的行號往後移。
- #4 的範圍結尾改為新的 `else{...if(preview)preview.copy();}` 那一行。

## v57.4-5. 測試結果

測試方式：
- 與 v57.3 相同的實機環境：Chrome 158、Windows 11。
- 主播、觀眾 A、觀眾 B 是三個獨立的 Chrome 程序，透過真實 WebSocket 與 WebRTC 連線。
- 主播使用假鏡頭：MediaPipe 範例人像，左右擺動並傾斜。這不是真人，也不是 3D 轉頭。
- 觀眾 A 以 CDP 送出真實滑鼠事件。觀眾 B 送出與正式客戶端相同格式的 WebSocket 封包。
- 主播與觀眾 A 左右並排，兩個視窗同時可見。
- 比對方式：
  - 在**同一次合成呼叫**中同時擷取主播輸出畫布與自拍預覽畫布。
  - 觀眾 A 擷取實際解碼的 WebRTC 影格（960×540）。
- 「字形遮罩 IoU」：取文字或 Emoji 本身顏色的像素遮罩，計算兩張畫面在對應位置的重疊率。1 為完全相同；若預覽中的圖案是左右顛倒的，「同方向」的分數會明顯低於「顛倒」的分數。

| # | 測試項目 | 結果 | 判定 |
|---|---|---|---|
| 1 | 主播自拍預覽 | 主播頁實際顯示的是 `localPreviewCanvas`，`localOutputCanvas` 為 `display: none`。兩者版面樣式相同（`object-fit: contain`、圓角、尺寸 479×445）。攝影機為鏡像。擬聲字 `SPLAT! 122` 在預覽中位於鏡像位置、方向正常：字形遮罩 IoU 同方向 0.993，若顛倒則為 0.62。魚 Emoji 同方向 0.983，若顛倒則為 0.67 | 通過 |
| 2 | 觀眾端 | 觀眾 A、B 的主播 `<video>` 計算後的 `transform` 為 `none`。觀眾 A 影格與主播輸出的平均像素差為 2.7～13，與鏡像後輸出的差為 47～57，代表觀眾看到真實方向。唯一例外是第一次灌酒擷取：影像快速擺動，觀眾影格落後，差值為 30.7，仍小於鏡像的 47.8；重測為 5.1。文字 IoU：輸出同位置 0.959，鏡像位置 0.0 | 通過 |
| 3 | 灌酒 | 觀眾 A 用真實滑鼠按住嘴巴 5 秒。主播端判定 `mode: mouth`，座標與嘴巴相差在 0.03 以內。名稱標籤在輸出、預覽、觀眾三個畫面都可正常閱讀。酒瓶與酒液在自拍預覽中跟著臉鏡像 | 通過 |
| 4 | 捏捏頭手掌 | 觀眾 B 持續 4.5 秒。在預覽中，手掌、手臂與「🖐️ 名稱」標籤位於鏡像後的頭頂，圖案與文字不顛倒。觀眾端與輸出一致 | 通過 |
| 5 | 臉部塗鴉 | 觀眾 A 用真實滑鼠畫「7」。觀眾端與輸出相同，是觀眾實際畫的方向。自拍預覽中跟著臉鏡像（設計行為，見 v57.4-2） | 通過 |
| 6 | Emoji 攻擊 | 觀眾 A 選魚瞄準，觀眾 B 丟番茄。準心旁的 Emoji 與名稱標籤方向正常。命中後 `SPLAT!` 在輸出與預覽中方向都正常，番茄污漬跟著臉鏡像 | 通過 |
| 7 | 禮物 | 觀眾 A 送出「玫瑰花」。主播與觀眾都顯示花瓣與「送出 玫瑰花」橫幅，方向正常。兩端各 6 個禮物 DOM 節點，祖先都沒有鏡像 `transform`。禮物程式沒有修改 | 通過 |
| 8 | 使用者名稱標籤 | 畫布上的名稱標籤（`drawLabel`）在預覽、輸出、觀眾三處都可正常閱讀。直播卡 DOM 標籤本來就正常，未改動 | 通過 |
| 9 | 主播與觀眾同時 | 主播與觀眾 A 左右並排、同時可見。觀眾畫面與輸出一致，兩邊的文字、標籤、Emoji、手掌方向一致 | 通過 |
| — | `?ixmirror=0` | 預覽畫布隱藏，主播看到的就是輸出畫面，與觀眾相同 | 通過 |
| — | `?ixpump=0`（舊的 rAF＋`captureStream(24)`） | 輸出畫布為 `display: none` 時仍正常串流：觀眾端 22.5 FPS；預覽持續更新 | 通過 |
| — | 主播視窗被完全蓋住（v57.3 回歸測試） | 主播視窗被 Win32 z-order 覆蓋 100%，`visibilityState` 為 `hidden`。觀眾端 24 FPS，畫面含特效文字且方向正常。主播視窗恢復可見後，預覽立即更新 | 通過 |
| — | 例外 | 全部測試後，主播端 `Host.errorLogged` 為 `false`，合成過程沒有拋出例外 | 通過 |

> 失敗項目：無。
> 測試輸出（截圖、比對數據）保存在本機暫存資料夾，未納入版控。
> 尚未完成：真實攝影機與真人測試、手機實機測試、Firefox 與 Safari。程式使用的 `getTransform()`、`DOMMatrix.multiply()`、`setTransform(DOMMatrix)` 在現行主流瀏覽器都有支援，但這三種環境沒有實測。

---

# v57.5 — 「自拍鏡像」開關

> 以下為自拍鏡像開關（以 commit `e44fd98` 為基準）的全部修改。
> - 標記一律為 `edit by yanxi - 新增（v57.5 自拍鏡像開關）`，或 `edit by yanxi - 原始程式碼（v57.5 修改前，保留備查）` ＋ `edit by yanxi - 修改後的程式碼（v57.5 自拍鏡像開關）`。
> - 測試過程中修正的三處，修正前的版本也以 `原始程式碼（v57.5 測試中修正前／手機測試後修正前，保留備查）` 保留為註解。
> - 沒有刪除任何程式碼。四種 AR 特效、六種禮物、WebRTC 與互動事件同步的程式都沒有修改。
> - 本次沒有修改任何 JSON 檔案，也沒有修改 `main.py` 或資料庫。

## v57.5-0. 需求與設計決策

目標：主播可以自由選擇自拍鏡像或正常方向，而觀眾永遠看到正常方向的直播畫面。

| 項目 | 決定 | 原因 |
|---|---|---|
| 開關位置 | 直播間操作列，緊接在濾鏡選單（`#filterSelect`）右邊。顯示條件與濾鏡選單相同：主播或連麥者、而且攝影機開啟時才顯示 | 濾鏡選單就是現有的「攝影機／畫面設定」。依需求不放進互動特效選單 |
| 控制範圍 | 只決定 `localPreviewCanvas` 每格要「鏡像複製」還是「原樣複製」輸出畫面 | `localOutputCanvas`、`captureStream`、WebRTC、觀眾畫面、錄影、禮物、互動事件同步都不經過這個判斷 |
| 套用時機 | 每格在 `previewTarget()` 讀取一次開關，存在該格的 `mirror` 欄位。同一格內的「複製攝影機」與「補畫文字」用同一個值 | 切換時不會出現半格鏡像、半格不鏡像；下一格立即生效，不需要重新整理 |
| 設定保存 | 瀏覽器 `localStorage`，鍵名 `livecast_selfieMirrorEnabled:<帳號>`，值為 `'true'`／`'false'`。帳號名稱轉小寫，以 `encodeURIComponent` 編碼。未登入時使用 `guest` | 專案現有的帳號個人化設定只有主題（`users.theme` 欄位＋`/api/user/theme`），沒有通用的設定 API。若要存到伺服器，必須新增資料庫欄位與後端 API，超出本次範圍，也會動到 `main.py`。依需求「沒有帳號個人化設定時使用 localStorage，並依帳號區分」 |
| 預設值與讀取失敗 | 沒有既存值、值不是 `'false'`、或 `localStorage` 讀取時拋出例外（例如瀏覽器封鎖儲存空間）時一律為開啟；寫入失敗時忽略 | 依需求預設開啟，且讀取失敗不可影響開播 |
| `?ixmirror=0` | 由 v57.4 的「隱藏預覽畫布、改顯示輸出畫布」改為「這次載入先關閉、不寫入設定」。主播親自按開關後即失效，之後照一般方式保存 | 開關取代網址參數成為正式做法；保留參數供開發測試使用 |
| 不採用的做法 | 不在任何共同父元素或 `<video>`／`<canvas>` 上套 CSS `scaleX(-1)` | 需求明確禁止。CSS 鏡像會連文字一起翻轉，並可能影響觀眾端 |

## v57.5-1. 架構：開關如何只影響主播預覽

每格合成順序（v57.4 的 `composeHostFrameSynced`，只改第 3、5 步的判斷）：

1. `Glyphs.clear()`。
2. 既有 `composeHostFrame` 照原順序繪製到輸出畫布。文字、名稱標籤、Emoji、手掌改為放進 `Glyphs` 佇列（v57.4）。
3. 預覽複製：`previewTarget()` 回傳 `{ ctx, canvas, mirror, copy }`。
   - `mirror` 為 `true`：沿用 v57.4 的 `mirrorToPreview()`，`setTransform(-1, 0, 0, 1, W, 0)` 水平翻轉複製。
   - `mirror` 為 `false`：新的 `copyToPreview()` 以單位矩陣原樣複製。
   - 兩者都使用 `globalCompositeOperation = 'copy'`，每格整張覆蓋預覽畫布，並包在 `save()`／`restore()` 內。所以切換時不會殘留上一個模式的座標或變形。
4. `Glyphs.flush(輸出畫布, 0)`：與 v57.4 相同。這就是觀眾收到的畫面。
5. `Glyphs.flush(預覽畫布, pv.mirror === false ? 0 : W)`：
   - 開啟時：位置與旋轉角鏡像，圖案不翻轉（v57.4 的 `F·m`＋`unflipAt`）。
   - 關閉時：與輸出畫布完全相同的位置與方向。
6. `Glyphs.clear()`。

| 圖層 | 觀眾／WebRTC 輸出（兩種狀態相同） | 預覽：自拍鏡像開啟 | 預覽：自拍鏡像關閉 |
|---|---|---|---|
| 攝影機、濾鏡 | 真實方向 | 鏡像 | 真實方向（與輸出相同） |
| 附著在臉上的圖層：污漬、塗鴉、酒液、泡泡、星星、酒瓶、頭部形變 | 真實方向 | 跟著鏡像後的臉 | 與輸出相同 |
| 擬聲字（`SPLAT!` 等）、`Hic!`、名稱標籤 | 正常 | 位置鏡像，文字正常 | 與輸出相同 |
| Emoji、捏捏頭手掌 | 正常 | 位置與角度鏡像，圖案不翻轉 | 與輸出相同 |
| DOM：直播卡名稱、禮物 | 正常（未改動） | 正常（未改動） | 正常（未改動） |

效能：

- 沒有新增 `getUserMedia`、`MediaStream`、`RTCPeerConnection`，也沒有新增臉部或人體推論。
- 沒有新增 `requestAnimationFrame` 迴圈或計時器。
- 關閉鏡像時的複製成本與開啟時相同（每格一次 `drawImage`）。
- 每格的帳號確認只是一次字串比對。帳號沒變時不會讀取 `localStorage`。

## v57.5-2. 修改總覽

| # | 修改檔案 | 修改類型 | 位置（目前行號） | 摘要 |
|---|---|---|---|---|
| 106 | `static/independent-media-v43.js` | **修改**（原碼保留為註解） | 15–19 | 樣式：`localOutputCanvas` 一律隱藏，主播一律看 `localPreviewCanvas`（是否鏡像由開關決定） |
| 107 | `static/independent-media-v43.js` | 新增 | 20–43 | 開關樣式（沿用 `action-btn` 外觀、開／關兩種軌道顏色、鍵盤焦點、手機直向精簡版、減少動態效果） |
| 108 | `static/independent-media-v43.js` | **修改**（原碼保留為註解） | 47–53 | `previewTarget()`：預覽一律繪製，回傳本格的 `mirror`；每格先確認帳號 |
| 109 | `static/independent-media-v43.js` | 新增 | 56–57 | `copyToPreview(W, H, mirror)`：依開關鏡像複製或原樣複製 |
| 110 | `static/independent-media-v43.js` | 新增＋**修改**（測試中修正，原碼保留為註解） | 58–74 | 設定讀寫：`livecast_selfieMirrorEnabled:<帳號>`、預設開啟、讀取失敗為開啟、帳號切換重新讀取、`?ixmirror=0` 本次關閉 |
| 111 | `static/independent-media-v43.js` | 新增＋**修改**（測試中修正，原碼保留為註解） | 75–95 | 開關按鈕（`role="switch"`、`aria-checked`、說明文字）、點擊切換、保存、提示訊息 |
| 112 | `static/independent-media-v43.js` | 新增 | 110–111 | `controls()`：開關顯示條件與濾鏡選單相同 |
| 113 | `static/interactive-effects.js` | **修改**（原碼保留為註解） | 2378–2382 | `composeHostFrameSynced`：預覽的文字圖層依 `pv.mirror` 決定是否鏡像位置 |
| 114 | `static/i18n.js` | 新增 | 861–867 | 開關名稱、說明、開啟／關閉提示的英、德、馬來文翻譯（另立陣列，原陣列不變） |
| 115 | `index.html` | **修改**（原碼保留為註解） | 8–10 | `i18n.js` 快取版本號 `57-1` → `57-2` |
| 116 | `index.html` | **修改**（原碼保留為註解） | 1140–1142 | `interactive-effects.js` 快取版本號 `57-10` → `57-11` |
| 117 | `index.html` | **修改**（原碼保留為註解） | 4113–4115 | `independent-media-v43.js` 快取版本號 `57-3` → `57-4` |
| 118 | `README.md` | 新增 | 111–117 | 自拍鏡像開關（v57.5）說明 |
| 119 | `YANXI_EDIT_LOG.md` | 新增＋行號更新 | v57.5 章 | 本章；並依目前檔案重新計算前面各章的「位置（目前行號）」欄 |

## v57.5-3. 各項修改明細

### #106 樣式（`independent-media-v43.js`，修改）
- 原始程式碼（保留為註解）：`(previewMirror ? '#localOutputCanvas{display:none}' : '#localPreviewCanvas{display:none}') + 螢幕分享與靜音按鈕樣式`。
- 新程式碼：`'#localOutputCanvas{display:none}' + 螢幕分享與靜音按鈕樣式`。螢幕分享與靜音按鈕樣式保持原樣。
- 原因：預覽畫布現在兩種模式都會繪製（關閉時是輸出的原樣複本），所以主播一律看預覽畫布。
- 影響：輸出畫布原本在預設模式就是隱藏的，`captureStream` 不受 `display:none` 影響（v57.4 已實測）。

### #107 開關樣式（新增）
- 外觀沿用操作列的 `action-btn`（背景、邊框、圓角、高度），由三部分組成：
  - 鏡像圖示；
  - 文字「自拍鏡像」；
  - 開關軌道：開啟時為房間主色 `--room-accent`，圓點在右；關閉時為灰色，圓點在左。
- `:focus-visible` 外框，`prefers-reduced-motion` 時取消動畫。說明文字以視覺隱藏方式提供給螢幕閱讀器（`aria-describedby`）。
- 手機直向（`max-width: 768px` 且直向）：
  - 隱藏文字，開關改為 30px 寬、「圖示在上、小開關在下」的直排，與其他圖示按鈕同寬。
  - 寬度 ≤420px 且開關顯示時，濾鏡選單由 136px 縮為 120px（≤340px：120px → 100px）。英、德、馬來文原本是 130～140px，同樣縮為 120px。
  - 選擇器使用 `.actions-bar.has-mirror-switch > .select-filter`，才能蓋過 `index.html` 中 `html:is([lang=...]) .select-filter` 的語言規則。
- 測試中修正（原碼保留為註解）：第一版在手機直向只把開關縮成橫向的「圖示＋軌道」（58px）。實測 360～390px 寬時會把「離開」按鈕擠出畫面 3～33px，所以改為上述做法。修正後「離開」按鈕位置與加入開關前完全相同（見 v57.5-4）。

### #108 `previewTarget()`（修改）
- 原始程式碼（v57.4，保留為註解）：只有鏡像模式（沒有 `?ixmirror=0`）才回傳預覽目標。
- 新程式碼：
  - 主播看得到預覽（`document.hidden` 為 false）且預覽畫布已有尺寸時，一律回傳 `{ ctx, canvas, mirror, copy }`。
  - `mirror` 是本格讀到的開關值。
  - 視窗被遮住時仍回傳 `null`，v57.3 的背景合成不變。
- 測試中修正（原碼保留為註解）：回傳前先呼叫 `syncMirrorOwner()`。
  - 修正前，帳號只在 `controls()` 與按下開關時同步。
  - 頁面載入時這支腳本先執行，登入狀態（`authToken`、`userName`）稍後才確定。
  - 因此開播第一格理論上可能沿用 `guest` 的設定。

### #109 `copyToPreview()`（新增）
- `mirror` 為 `true` 時呼叫原本的 `mirrorToPreview()`（未修改）。
- `mirror` 為 `false` 時以 `setTransform(1, 0, 0, 1, 0, 0)`＋`copy` 合成模式原樣複製，包在 `save()`／`restore()` 內。

### #110 設定讀寫（新增；`syncMirrorOwner` 為測試中修正）
- `mirrorAccount()`：已登入時為 `userName` 的小寫，否則為 `guest`。
- `readSelfieMirror(account)`：值不是 `'false'` 就是開啟；拋出例外時為開啟。
- `saveSelfieMirror(account, on)`：寫入 `'true'`／`'false'`；例外時忽略。
- `mirrorUrlOff`：網址有 `?ixmirror=0` 時為 `true`，本次載入維持關閉、不寫入設定；使用者按下開關後改為 `false`。
- `syncMirrorOwner()`：目前帳號與上次不同時，重新讀取該帳號的設定，並更新開關外觀。
- 測試中修正（原碼保留為註解）：
  - 修正前，`syncMirrorOwner()` 在帳號確定時一律讀取已儲存的設定，讓 `?ixmirror=0` 失效。
  - 實測：已儲存為開啟時，加 `?ixmirror=0` 仍是鏡像。
  - 修正後依 `mirrorUrlOff` 保持關閉。

### #111 開關按鈕（新增；點擊處理為測試中修正）
- 元素：`<button id="selfieMirrorBtn" class="action-btn mirror-switch" role="switch" aria-checked aria-label="自拍鏡像" aria-describedby="selfieMirrorHint" title="開啟後，只有你自己看到的攝影機預覽會左右鏡像，觀眾看到的畫面不受影響。">`。
- 插在 `#filterSelect` 後面，預設隱藏。
- `renderSelfieMirror()`：同步 `aria-checked` 與 `.on` 樣式。
- `syncSelfieMirrorSwitch(can, cam)`：
  - 設定顯示／隱藏，並在操作列加上或移除 `has-mirror-switch`（#107 的手機版排版用）。
  - 原碼保留為註解：修正前的版本沒有 `has-mirror-switch`。
- 點擊流程：
  1. 確認帳號；
  2. 取消 `?ixmirror=0` 的本次關閉（原碼保留為註解：修正前沒有這一步）；
  3. 切換狀態並保存；
  4. 更新外觀；
  5. 以既有的 `triggerToast` 顯示提示：
     - 開啟：「自拍鏡像已開啟：只有你自己看到的攝影機預覽會左右鏡像，觀眾看到的畫面不受影響。」
     - 關閉：「自拍鏡像已關閉：你的攝影機預覽恢復正常方向，觀眾看到的畫面不受影響。」
- 不碰攝影機、`MediaStream`、`PeerConnection`、`captureStream`、臉部追蹤或互動事件。

### #112 `controls()`（新增）
- 在設定濾鏡選單顯示狀態的下一行呼叫 `syncSelfieMirrorSwitch(can, cam)`，所以開關與濾鏡選單同時出現、同時隱藏（關閉攝影機、離開房間、失去主播／連麥身分時都會隱藏）。

### #113 `composeHostFrameSynced`（`interactive-effects.js`，修改）
- 原始程式碼（保留為註解）：`if (pv) Glyphs.flush(pv.ctx, o.width);`（預覽的文字圖層一律鏡像位置）。
- 新程式碼：`if (pv) Glyphs.flush(pv.ctx, pv.mirror === false ? 0 : o.width);`。
- 未提供 `mirror` 欄位的呼叫者維持原本的鏡像行為。

### #114 翻譯（`i18n.js`，新增）
- 在原本的 `].forEach(...)` 之後、`dictionaries` 建立之前，另立一個陣列，以相同方式加入三種語言字典。原陣列沒有改動。
- 「自拍鏡像」：英文 `Mirror Selfie Preview`、德文 `Selfie-Vorschau spiegeln`、馬來文 `Cermin Pratonton Swafoto`。
- 說明：英文 `Only your own camera preview is mirrored. Viewers see the normal video.`，德文與馬來文同義翻譯。
- 開啟／關閉提示：三種語言各兩句。
- 既有的 `MutationObserver` 會翻譯開關文字、`title`、`aria-label`。提示訊息由 `triggerToast` 建立的節點一樣會被翻譯。
- 中文說明使用需求第二節較完整的版本：「開啟後，只有你自己看到的攝影機預覽會左右鏡像，觀眾看到的畫面不受影響。」

### #115～#117 `index.html` 快取版本號（修改）
- `i18n.js?v=57-1` → `57-2`。
- `interactive-effects.js?v=57-10` → `57-11`。
- `independent-media-v43.js?v=57-3` → `57-4`。
- 原始 `<script>` 以 `<!-- -->` 保留。

### #118 `README.md`（新增）
- 新增「自拍鏡像開關（v57.5）」段落，內容包括：開關位置與作用範圍、預設值與保存方式、`?ixmirror=0` 的新行為、手機版排版、測試摘要。
- 這段明確取代 v57.4 段落中「`&ixmirror=0` 關閉自拍鏡像」的說明。原段落保持不變。

### #119 `YANXI_EDIT_LOG.md`
- 新增本章。
- 依目前檔案重新計算所有表格的「位置（目前行號）」欄，因為 `independent-media-v43.js`、`interactive-effects.js`、`i18n.js`、`index.html` 的行號往後移。
- v57.4 的 #90 原本是一個連續範圍（7–21），中間有幾行已被 v57.5 改成註解（#106、#108）。現在只列 v57.4 仍在使用的部分。
- #101 的範圍內含 #113，兩者重疊。

## v57.5-4. 測試結果

測試方式：

- 與 v57.4 相同的實機環境：Chrome 158、Windows 11。
- 主播、觀眾 A、觀眾 B 是三個獨立的 Chrome 程序（各自的使用者設定檔與帳號），透過真實 WebSocket 與 WebRTC 連線。
- 主播使用假鏡頭（範例人像，左右擺動並傾斜）。假鏡頭會在自己畫面的**右上角**燒入黑白索引條：
  - 索引條出現在右上角 → 該畫面是真實方向；
  - 出現在左上角 → 該畫面是鏡像。
- 開關一律以 CDP 送出真實滑鼠點擊（手機測試為觸控事件），不是直接呼叫函式。
- 比對方式：
  - 在同一次合成呼叫中擷取主播輸出畫布與預覽畫布；
  - 觀眾 A 擷取實際解碼的 WebRTC 影格。
- 「預覽＝輸出」：兩張畫面每個像素差 ≤40 的比例。排除只畫在輸出畫布上的開發模式影格標記區域。
- 文字方向：在 `SPLAT! 122` 位置取文字外框顏色的遮罩，比較 IoU。
  - 先用「外框＋填色」兩種顏色測，臉部膚色會落入文字填色的範圍，兩個截圖的分數因此偏低（0.68）。人工檢視截圖，文字方向正確。
  - 改為只取外框深紅色後，結果如下表。

| # | 測試項目（需求第七節） | 結果 | 判定 |
|---|---|---|---|
| 1 | 預設為開啟 | 主播帳號沒有既存設定：開關 `aria-checked="true"`，預覽為鏡像，輸出與觀眾為真實方向。同一個瀏覽器的另一個帳號第一次開播也是開啟 | 通過 |
| 2 | 關閉後主播預覽立即恢復正常方向 | 點擊後立即擷取的第一個合成格：預覽方向為真實，「預覽＝輸出」100.0%，`SPLAT!` 同位置 IoU 1.0。觀眾 B 正在灌酒，酒瓶、酒液、名稱標籤也一樣 | 通過 |
| 3 | 再次開啟立即恢復鏡像 | 點擊後的第一個合成格：預覽為鏡像，「預覽＝鏡像後的輸出」98.0%。其餘差異是正向補畫的文字圖層。`SPLAT!` 在鏡像位置的 IoU：正向 0.94，若顛倒則為 0.41 | 通過 |
| 4 | 兩種狀態下觀眾畫面方向一致 | 6 個時間點（開啟、灌酒中、關閉、關閉＋灌酒、再開啟、再開啟＋灌酒）觀眾 A 都是真實方向，主播 `<video>` 的 CSS `transform` 為 `none`。`SPLAT!` 在觀眾畫面同位置 IoU 0.92～0.96（WebRTC 落後數格）。輸出畫布在任何狀態都是真實方向 | 通過 |
| 5 | `SPLAT!`、Emoji、酒瓶、禮物、名稱方向正確 | 關閉時，捏捏頭、Emoji 瞄準、番茄命中、塗鴉、禮物各時間點的「預覽＝輸出」都是 100.0%。開啟時，「預覽＝鏡像後的輸出」為 96.1～99.2%，差異為正向補畫的手掌、名稱標籤、Emoji、文字。禮物在兩種狀態都有 6 個 DOM 節點，祖先沒有鏡像 `transform` | 通過 |
| 6 | 塗鴉與臉部特效位置 | 觀眾 A 用真實滑鼠畫「7」。關閉時預覽與輸出逐像素相同（100.0%）。開啟時跟著鏡像後的臉（99.2%）。番茄污漬、酒液、捏捏頭頭部形變相同 | 通過 |
| 7 | 切換不中斷直播 | 多次切換前後比對：<br>• `getUserMedia` 呼叫 0 次，新建 `RTCPeerConnection` 0 個；<br>• 兩個觀眾連線維持同一個 `RTCPeerConnection` 物件，狀態都是 `connected`；<br>• 送出的影像軌、輸出軌、攝影機軌 id 都不變，合成排程維持 `frame-driven (MediaStreamTrackProcessor)`；<br>• 切換期間觀眾 A 持續收到新影格（約 9 秒內 +206、+210）；<br>• 主播頁每秒 `requestAnimationFrame` 呼叫數：開啟 286.6、關閉 286.0、再切換 3 次後 286.6，沒有增加迴圈；<br>• 灌酒的互動 session 正常結束 | 通過 |
| 8 | 重新整理後設定保留 | 關閉 → 整頁重新載入並建立新房間、重新開播 → 開關仍為關閉，預覽為真實方向。再切回開啟 → 重新載入後仍為開啟 | 通過 |
| 9 | 不同帳號、同一瀏覽器不互相污染 | 同一個 Chrome 設定檔：<br>• 主播帳號已存「關閉」，改登入觀眾 A 的帳號並自己開一個房間開播 → 開關預設「開啟」；<br>• 觀眾 A 帳號切換關閉、開啟，只有 `livecast_selfieMirrorEnabled:occviewera22aa` 改變，主播帳號仍是 `'false'`；<br>• 切回主播帳號 → 仍為關閉。<br>測試中修正 #108、#110 後重測一次，結果相同 | 通過 |
| 10 | 桌面與手機 | **桌面**：兩個 Chrome 視窗左右並排，以上 1～9 全部在桌面版完成。<br>**手機**：以 CDP 模擬（`Emulation.setDeviceMetricsOverride` 行動模式＋觸控），寬度 320、360、375、390、412、430、768 直向與 844×390 橫向，中、英、德、馬來文各測一次：<br>• 開關在畫面內、點擊位置命中開關，觸控兩次為關閉→開啟；開／關狀態以軌道顏色與圓點位置區分；<br>• 麥克風關閉時，所有尺寸與語言的「離開」按鈕位置都與加入開關前相同，沒有超出畫面；<br>• 麥克風開啟（多出「語音字幕」按鈕）時的排版見下方「已知問題」。<br>這是瀏覽器模擬，不是手機實機 | 通過（模擬；麥克風開啟時見已知問題） |
| — | `?ixmirror=0` | 已儲存為開啟時，加 `?ixmirror=0` 載入：開關為關閉，預覽為真實方向，已儲存的值仍是 `'true'`。之後一般載入恢復開啟。修正前這項失敗，修正見 #110 | 通過 |
| — | 開播第一格 | 已儲存為關閉時關閉再開啟攝影機，擷取開播後第一個合成格：預覽為真實方向 | 通過 |
| — | 多國語言 | 中、英、德、馬來文切換後，開關文字、`aria-label`、`title`、說明文字與開啟／關閉提示都是對應語言。測試後語言設定恢復原狀 | 通過 |
| — | 例外 | 全部測試期間，主播頁 `error`、`unhandledrejection` 事件 0 次，`Host.errorLogged` 為 `false` | 通過 |

> 失敗項目：無（麥克風開啟時的手機排版見下方已知問題）。測試中發現並修正三個問題：`?ixmirror=0` 被已儲存設定覆蓋（#110）、開播第一格可能沿用未登入設定（#108）、手機直向「離開」按鈕被擠出畫面（#107）。修正後全部重測。
> 已知問題（本次未修改）：主播開啟麥克風時，操作列會多出「語音字幕」按鈕。
> - **加入開關前**：手機直向多數寬度已經放不下，「離開」按鈕超出畫面。320px 超出 28～38px，360px 超出 7～27px，375px 超出 0～12px，430px 英／德／馬來文超出 2～16px。
> - **加入開關後**：再多超出 2～36px。其中 390px 中文、375px 德文、430px 中文原本放得下，現在也會超出。
> - 麥克風關閉時沒有這個問題。
> - 這需要調整整個操作列（例如語音字幕按鈕的寬度，或改為可捲動的操作列），超出本次範圍，建議另外處理。
> 測試輸出（截圖、比對數據）保存在本機暫存資料夾，未納入版控。
> 尚未完成：手機實機（iOS Safari、Android Chrome）、Firefox、Safari、真實攝影機與真人測試。

---

# v58 — 主播互動權限開關＋組員 youzi 版本整合

> 本章記錄 v58 的兩部分工作：
> 1. Yanxi 新增的「允許觀眾使用特效互動」開關（commit `f163a7f`，#120～#143）。
> 2. 組員 youzi（柚子）ZIP 版本的匯入、比對與整合（匯入 commit `66e16f1`，整合 commit `b85e36f`，#144～#173）。
>
> 標記規則：
> - Yanxi 的新增一律標記 `edit by yanxi - 新增（v58 互動權限）`、`edit by yanxi - 新增（v58 整合）` 或 `edit by yanxi - 整合修正（v58）`。
> - 修改既有程式時，用 `edit by yanxi - 原始程式碼（…保留備查）`＋`edit by yanxi - 修改後的程式碼（…）`，原文保留為註解。
> - 組員的程式碼保留原本的 `new add by youzi` … `new add by youzi end` 標記，內容逐行不變。Yanxi 只在每段前面加一行說明來源的 `edit by yanxi - 整合（v58）` 註解，沒有把組員的程式碼改標為 Yanxi 的。
> - 沒有刪除任何程式碼。專案資料庫 `livecast.db` 沒有被覆蓋、修改或提交，也沒有刪除任何帳號。

## v58-0. 提交與還原點

| 順序 | 分支 | Commit | 作者 | 內容 |
|---|---|---|---|---|
| 1 | `feat/youzi-version-import` | `66e16f1`（`66e16f16a21c2200e936c241a2ce4f24eeb01f2c`） | youzi（Git 作者設為組員，email 為 `.invalid` 佔位，因為沒有提供真實信箱） | 組員 ZIP 原樣匯入，不含任何 Yanxi 的程式碼 |
| 2 | `feat/ar-interactive-effects` | `f163a7f` | Yanxi | 允許觀眾使用特效互動開關（第一部分） |
| — | `feat/ar-interactive-effects` | tag `checkpoint/pre-youzi-integration` → `f163a7f` | — | 整合前的還原點（annotated tag） |
| 3 | `feat/ar-interactive-effects` | `b85e36f` | 124–125 | 移植組員 PK 程式碼＋整合修正（組員程式碼原樣，Yanxi 修正另外標記） |
| 4 | `feat/ar-interactive-effects` | 本章所在的 commit | 142–173 | `YANXI_EDIT_LOG.md` v58 章、`README.md` v58 段落、`main.py` 兩行 Yanxi 註解文字更正、組員區塊兩行空白行的行尾空白還原 |

- 匯入、Yanxi 新功能、整合各自是獨立的 commit，沒有 squash。
- 沒有合併到 `main`，沒有修改 `main`，沒有 force push。本次的 commit 都只在本機，尚未 push。
- 若整合有問題，可用 `git reset --hard checkpoint/pre-youzi-integration` 回到整合前（會丟棄 `b85e36f` 之後的 commit，執行前請先確認）。組員原始版本永遠保存在 `feat/youzi-version-import`。

## v58-1. 互動權限開關：需求與設計

| 項目 | 決定 | 原因 |
|---|---|---|
| 開關位置 | 主播操作列，「自拍鏡像」開關右邊（`#viewerInteractionSwitch`，`role="switch"`）。只有主播看得到 | 與自拍鏡像同屬主播的直播設定 |
| 控制範圍 | 只控制觀眾能不能使用灌酒、捏捏頭、臉部塗鴉、Emoji 攻擊。禮物（`action_notice`）、聊天、PK、自拍鏡像都不受影響 | 需求規定禮物獨立 |
| 預設值 | 開啟 | 需求規定 |
| 保存範圍 | 每個房間各自一份（`RoomState.allow_viewer_interactions`）。主播最後一次的選擇存在伺服器記憶體 `host_interaction_prefs`，同一主播開新房間時沿用 | 主播重新開台不必再關一次。伺服器重新啟動後恢復預設開啟，沒有改資料庫 |
| 誰能切換 | 只有通過登入驗證、而且是本房主播的連線（`sender == auth_username == room_meta.host_username`，房間必須仍在直播）。其他人送的 `interaction_permission` 一律回覆 `auth_required`（scope `interactive`）並忽略 | 伺服器端把關，不信任前端 |
| 關閉時進行中的互動 | 伺服器對每個觀眾連線代送 `cancel` end 給主播，之後的 update／end 一律丟棄；主播端停止所有進行中的 session、移除飛行中的 Emoji；已完成的塗鴉與污漬保留到主播按 🧽 清除；觀眾的工具列立即關閉 | 不讓關閉後還有特效繼續畫在主播臉上 |
| 關閉後的觀眾事件 | 伺服器拒絕所有 `interactive_effect`。`start` 會回覆 `interactive_status`（`interactions_disabled`，每條連線最多 2 秒一次）＋「主播目前已關閉互動特效」 | 觀眾端即使漏收廣播也會被伺服器擋下並同步狀態 |
| 斷線、重新連線、直播結束 | `role_assignment` 帶 `allow_viewer_interactions`；連線結束時從 `INTERACTIVE_ROOM_STATES` 移除；房間最後一條連線離開時整個房間的紀錄一併移除 | 重新整理或換分頁後狀態正確，記憶體不殘留 |

通訊協定：

- 主播 → 伺服器：`{type: "interaction_permission", allowed: true|false}`。`allowed` 不是布林值時忽略。
- 伺服器 → 全房：`{type: "interaction_permission", allowed, host_username, sender}`。
- 加入房間：`role_assignment.allow_viewer_interactions`。
- 主播端送出後 4 秒內沒收到廣播，開關回到原狀態並提示「互動權限尚未變更，請確認連線後再試一次。」

## v58-2. 組員 ZIP 匯入紀錄

| 項目 | 內容 |
|---|---|
| 檔案 | `livecast-v58-柚子version.zip`（2,176,352 bytes） |
| SHA-256 | `169fdc0d90d1e2dd3ac0faf3334b5ee390abd75d6421f9689a293abae0218392` |
| 內容 | 根目錄 `livecast-v58/`，33 個項目、29 個檔案（含 `livecast.db`） |
| 解壓位置 | 本機暫存資料夾中獨立的空目錄（不在專案內），以唯讀方式比對 |
| 匯入時間 | 2026-12-03 22:36（+08:00） |
| 匯入分支 | `feat/youzi-version-import`，從 `main`（`33171ff`）建立 |
| 匯入 commit | `66e16f1`：`import: teammate youzi version from livecast-v58-柚子version.zip (unmodified)` |
| 與 `main` 的差異 | `main.py`、`index.html` 兩個檔案（跨房 PK 功能） |
| 只有換行字元不同 | `requirements.txt`、`static/account-security.js`、`static/gift-effects.css`、`static/gift-effects.js`、`static/product-v37.css`：Git 正規化後內容相同，沒有產生變更 |
| 與 `main` 逐位元組相同 | `lobby.html`、`static/i18n.js`、`static/independent-media-v43.js`、`static/gift-effects-v2.*`、`static/themes.*`、`static/change-password-v38.js`、`static/lobby-settings-v39.js`、`static/lobby-settings-v54.js`、`static/ui-refinement-v46.css`、`static/art-v30/*`、`static/art-v31/*` |
| ZIP 沒有的檔案 | `README.md`、`.gitignore`、`.env.example`：保留 `main` 的版本，沒有刪除 |
| 刻意不匯入 | `livecast.db`（12,288 bytes，組員的使用者資料庫）：`.gitignore` 的 `*.db` 已排除，沒有提交，也沒有複製到專案資料夾 |

安全檢查：

- **機密資訊**：掃描 ZIP 內的 `.py`、`.js`、`.html`、`.txt`、`.json` 與 `.env*`，沒有寫死的 API 金鑰、密碼、私鑰或 token。找到的只有 `secrets` 模組的使用，以及 TURN 密鑰從環境變數讀取（與 `main` 相同）。ZIP 內沒有 `.env`、`.pem`、`.key` 檔案。
- **`.gitignore`**：`*.db`、`.env`、`.env.*` 已排除（`!.env.example` 例外），`git check-ignore` 確認 `livecast.db` 被忽略，版本庫中沒有任何 `.db` 檔。
- **資料庫結構**：以唯讀模式（`mode=ro`）開啟兩個資料庫比對。兩邊都只有一個 `users` 資料表，`CREATE TABLE` 語句完全相同；ZIP 有 5 筆、專案有 23 筆。整合不需要修改資料庫，也沒有讀取或複製任何帳號資料。

## v58-3. 功能比較（組員 ZIP 版本 vs 本開發分支整合前）

基準相同：組員 ZIP 是 `main`（`33171ff`）＋跨房 PK；本分支是 `main`＋v57～v57.5 AR 互動特效＋v58 互動權限。`git merge-base` 三個分支都是 `33171ff`。

| 項目 | 組員 ZIP 版本 | 本分支（整合前，`f163a7f`） | 整合結果 |
|---|---|---|---|
| 後端 API（REST） | 與 `main` 相同，沒有新增或修改路由 | 與 `main` 相同 | 不變 |
| 帳號驗證 | 程式邏輯與 `main` 相同（只有換行字元不同：密碼相關函式的 `\r\r\n` 在 ZIP 中變成「該行＋一個空行」） | 與 `main` 相同；AR 互動與互動權限要求登入驗證 | 不變；PK 發起、結束沿用組員的主播身分檢查 |
| WebSocket | 新增 `pk_invite`、`pk_respond`、`pk_end`（白名單也加了 `pk_start`）、伺服器送出的 `pk_start`、`pk_result`、`pk_declined`、`error`，以及 `send_personal_message()` | 新增 `interactive_effect`、`interactive_notice`、`interactive_status`、`interaction_permission` | 兩者並存。整合修正：丟棄客戶端送的 `pk_start`，移除客戶端封包中的 `pk` 欄位 |
| WebRTC | 與 `main` 相同 | 主播送出合成畫布（`localOutputCanvas` 的 `captureStream`）、影格驅動排程 | 沿用本分支，PK 沒有修改 WebRTC |
| 直播間介面 | PK 面板（畫面上方）、發起 PK 輸入列與邀請提示條（放在操作列內） | AR 互動選單、觀眾工具列、自拍鏡像與互動權限開關 | 全部保留。PK 發起列與邀請提示條移到聊天室上方（見 #155） |
| 禮物效果 | 禮物畫面不變；PK 中依 `GIFT_SCORE_MAP` 計分，禮物通知同時廣播到雙方房間 | 與 `main` 相同 | 採用組員的 PK 計分；不受互動權限開關影響 |
| AR 互動特效 | 無（等於 `main`） | 灌酒、捏捏頭、臉部塗鴉、Emoji 攻擊 | 沿用本分支 |
| 自拍鏡像 | `independent-media-v43.js` 與 `main` 相同，仍是 CSS `scaleX(-1)`（見 v58-4） | 畫布鏡像預覽＋開關（v57.4、v57.5） | 沿用本分支 |
| 直播權限控制 | 只有主播能發起／結束 PK（伺服器檢查）。沒有觀眾互動權限 | 允許觀眾使用特效互動開關（伺服器端把關） | 兩者並存，互不影響 |
| 大廳及帳號設定 | `lobby.html`、`lobby-settings-*`、`change-password-v38.js` 與 `main` 相同 | 與 `main` 相同 | 不變 |

## v58-4. ZIP 中 `independent-media-v43.js` 的 CSS `scaleX(-1)`

- ZIP 的 `static/independent-media-v43.js` 與 `main` 逐位元組相同。第 7 行的 `#localOutputCanvas,.stream-card:not(.screen-share-card) > video{transform:scaleX(-1)}` 是 `main` 原有的程式（最早出現在 `3a599ad` 專案初始匯入），**不是組員新增的程式碼**，ZIP 裡也沒有 `new add by youzi` 標記。
- 這條規則同時鏡像主播的輸出畫布與每個觀眾畫面上的主播影片。結果是畫在畫布上的文字（`SPLAT!`、名稱標籤）在主播與觀眾畫面都左右顛倒，觀眾看到的主播也是鏡像。
- 本分支在 v57.4 已改為「自拍預覽畫布與 WebRTC 輸出畫布分開」，v57.5 再加上開關（原 CSS 以註解保留）。所以整合時沿用本分支的版本，這個檔案不需要從 ZIP 移植任何內容，也沒有修改。

## v58-5. 整合方式

- 先建立還原點 `checkpoint/pre-youzi-integration`，再在開發分支上手動移植，沒有用 `git merge` 或直接覆蓋。原因：
  - `main` 的 `main.py` 有 20 行 `\r\r\n`，Git 把它當成二進位檔保存。ZIP 的 `main.py` 是一般的 `\r\n`，直接合併會讓整個檔案都變成衝突，`git blame` 也會把所有行都算成同一個 commit。
  - 本分支在 `main.py`、`index.html` 的同一區域（封包白名單、`role_assignment`）已有 v57、v58 的修改，需要逐段對齊。
- 移植方式：
  - `main.py`：組員的 9 段程式碼依原位置逐段貼入，每段前面加一行 `edit by yanxi - 整合（v58）` 說明來源。
  - `index.html`：用腳本從匯入 commit 的檔案中，依組員自己的標記切出 8 段，逐位元組插入對應位置（換行字元轉成本檔的 CRLF）。
  - 每次用編輯器修改 `main.py` 後，都把 20 行 `\r\r\n` 還原成原本的位元組，確認 `git diff` 只包含實際修改的行。
- 移植後以腳本逐行比對：組員新增的每一行都還在（見 v58-8）。

## v58-6. 修改總覽

| # | 修改檔案 | 修改類型 | 位置（目前行號） | 摘要 |
|---|---|---|---|---|
| 120 | `main.py` | 新增 | 64–65 | `RoomState.allow_viewer_interactions`（預設 `True`，每個房間一份） |
| 121 | `main.py` | 新增 | 479–480 | 建立房間時沿用該主播上一次的選擇（`host_interaction_prefs`） |
| 122 | `main.py` | 新增 | 586–587 | `InteractiveConnectionState.sender`：關閉互動時代此觀眾送 cancel end |
| 123 | `main.py` | 新增 | 590–608 | `INTERACTIVE_ROOM_STATES`、`host_interaction_prefs`、提示文字常數、`set_viewer_interaction_permission()` |
| 124 | `main.py` | 新增 | 741–743、827 | 連線開始時登記互動狀態；取得使用者名稱後更新 `ix_state.sender` |
| 125 | `main.py` | **修改**（原碼保留為註解） | 763–771、780–781 | 封包白名單加入 `interaction_permission` |
| 126 | `main.py` | 新增 | 852–861 | 互動關閉時拒絕觀眾所有 `interactive_effect`，`start` 回覆 `interactions_disabled`（2 秒節流） |
| 127 | `main.py` | 新增 | 927–941 | `interaction_permission` 處理：只接受本房已驗證主播，其他人回 `auth_required` |
| 128 | `main.py` | **修改**（原碼保留為註解） | 1082–1085 | `role_assignment` 帶入 `allow_viewer_interactions` |
| 129 | `main.py` | 新增 | 1378–1383 | 連線結束時取消登記；房間最後一條連線離開時移除整個房間的紀錄 |
| 130 | `static/interactive-effects.js` | 新增 | 1215–1216 | `handleRemoteEvent`：互動關閉時主播端只接受結束事件 |
| 131 | `static/interactive-effects.js` | 新增 | 1828–1829 | `Viewer.select`：互動關閉時不可選擇特效 |
| 132 | `static/interactive-effects.js` | 新增 | 1911–1912 | `Viewer.onDown`：權限剛關閉時不送出 start |
| 133 | `static/interactive-effects.js` | 新增 | 2000 | `Viewer.clearDoodles`：互動關閉時不可清除塗鴉 |
| 134 | `static/interactive-effects.js` | 新增 | 2397–2492 | `PERM_TEXT`、`Perm`（開關建立、顯示、送出、套用）、`stopViewerInteractions()` |
| 135 | `static/interactive-effects.js` | 新增 | 2515 | 初始化時建立開關與觀眾端提示 |
| 136 | `static/interactive-effects.js` | **修改**（原碼保留為註解）＋新增 | 2535–2542 | `onRoleAssigned` 一併更新開關；新增 `onInteractionPermission`、`viewerInteractionsAllowed`、`setViewerInteractionsAllowed` |
| 137 | `static/interactive-effects.css` | 新增 | 123–184 | 開關樣式、觀眾端停用提示、手機直向精簡操作列（≤440px）、橫向隱藏文字 |
| 138 | `index.html` | **修改**（原碼保留為註解） | 951–953 | `interactive-effects.css` 快取版本號 `57-…` → `58-1` |
| 139 | `index.html` | **修改**（原碼保留為註解） | 1142–1144 | `interactive-effects.js` 快取版本號 `57-11` → `58-1` |
| 140 | `index.html` | 新增 | 2040–2041 | 加入房間時套用伺服器目前的互動權限 |
| 141 | `index.html` | 新增 | 2209–2210 | `interactions_disabled` 狀態：同步本機狀態並顯示提示 |
| 142 | `index.html` | 新增 | 2214–2218 | 處理 `interaction_permission` 廣播 |
| 143 | `static/i18n.js` | 新增 | 868–879 | 互動權限 9 句的英、德、馬來文翻譯（另立陣列） |
| 144 | `main.py` | 組員移植（youzi） | 23–29 | `import time`、`Dict`／`Optional`、`Field` |
| 145 | `main.py` | 組員移植（youzi） | 67–226 | `GIFT_SCORE_MAP`、`CrossRoomPKSession`、PK 狀態表與工具函式（`find_host_room` … `finish_pk_on_stream_end`） |
| 146 | `main.py` | 整合修正（yanxi，新增） | 136–137 | `finalize_pk_session` 結算後移除 PK 紀錄 |
| 147 | `main.py` | 組員移植（youzi） | 339–344 | `ConnectionManager.send_personal_message()` |
| 148 | `main.py` | 整合修正（yanxi，新增） | 453 | `prune_abandoned_rooms` 清除被放棄房間時結算 PK |
| 149 | `main.py` | 整合修正（yanxi，新增） | 503–505 | `cleanup_room_connection` 主播離線（關分頁、斷線）時結算 PK |
| 150 | `main.py` | 組員移植（youzi） | 776–779 | 封包白名單加入 `pk_invite`、`pk_respond`、`pk_end`、`pk_start` |
| 151 | `main.py` | 整合修正（yanxi，新增） | 784–790 | 丟棄客戶端送來的 `pk_start`；移除所有客戶端封包的 `pk` 欄位 |
| 152 | `main.py` | 組員移植（youzi） | 1009–1044 | PK 中的禮物計分與雙房廣播 |
| 153 | `main.py` | 組員移植（youzi） | 1066–1074 | 加入房間時恢復進行中的 PK |
| 154 | `main.py` | **修改**（yanxi，原碼保留為註解）＋組員移植 | 1086–1094 | `role_assignment`：補逗號接上組員的 `"pk"` 欄位；組員重複的 `"host_username"` 行保留為註解 |
| 155 | `main.py` | 組員移植（youzi） | 1112–1115 | 主播按「結束直播」時結算 PK |
| 156 | `main.py` | 組員移植（youzi） | 1199–1363 | `pk_invite`、`pk_respond`、`pk_end` 處理 |
| 157 | `main.py` | **修改**（yanxi，組員原碼保留為註解） | 1292–1297 | `pk_respond`：PK 時長只採用發起方邀請時的設定 |
| 158 | `main.py` | 整合修正（yanxi，新增） | 1347–1348 | `pk_end` 手動結束後移除 PK 紀錄 |
| 159 | `index.html` | **修改**（原碼保留為註解） | 10–12 | `i18n.js` 快取版本號 `57-2` → `58-1`（也補上 `f163a7f` 漏改的版本號） |
| 160 | `index.html` | 組員移植（youzi） | 856–926 | PK 樣式 |
| 161 | `index.html` | 新增（yanxi） | 927–945 | PK 與目前版面的相容樣式（聊天室中的發起列、AR 瞄準時面板半透明、手機精簡面板） |
| 162 | `index.html` | 組員移植（youzi） | 997–1022 | `#pkPanel`（PK 狀態、倒數、計分板、結算結果） |
| 163 | `index.html` | 組員移植（youzi，位置調整）＋新增說明（yanxi） | 1033–1047、1103 | `#pkInviteBar`、`#pkIncomingModal` 原樣移到聊天室上方；原位置留一行說明 |
| 164 | `index.html` | 組員移植（youzi） | 1580–1894 | PK 前端程式（狀態、計時、計分板、邀請、結算） |
| 165 | `index.html` | **修改**（yanxi，組員原碼保留為註解） | 1685–1689 | `renderPkScoreboard`：PK 結束後不再顯示「結束 PK」 |
| 166 | `index.html` | 新增（yanxi） | 1895–1901 | `appendSystemNotice()`：讓組員的拒絕提示顯示在聊天室與畫面 |
| 167 | `index.html` | 組員移植（youzi） | 1957–1960 | `socket.onmessage` 開頭的 PK 封包攔截 |
| 168 | `index.html` | 組員移植（youzi） | 2044–2055 | `role_assignment` 時恢復 PK 面板 |
| 169 | `index.html` | 組員移植（youzi） | 2063–2068 | 其他封包後更新發起列與計分板 |
| 170 | `index.html` | 新增（yanxi） | 2219–2224 | 顯示伺服器的 `error` 封包（PK 發起／結束失敗原因） |
| 171 | `index.html` | 組員移植（youzi） | 4035–4080 | 「發起 PK」與「結束 PK」按鈕事件 |
| 172 | `static/i18n.js` | 新增（yanxi） | 880–898 | PK 介面與錯誤訊息 16 句的英、德、馬來文翻譯（另立陣列） |
| 173 | `static/i18n.js` | 新增（yanxi） | 934–941 | PK 邀請、拒絕、結算三類動態提示的翻譯模板 |
| 174 | `README.md` | 新增 | 119–131、148、164 | v58 互動權限與跨房 PK 段落、`feat/youzi-version-import` 分支說明、「組員的程式碼」標記規範 |
| 175 | `YANXI_EDIT_LOG.md`、`main.py` | 新增；Yanxi 註解文字更正 | v58 章 | 本章；`main.py` 兩行 Yanxi 自己的說明註解改寫（見 #175 明細）；重新計算前面各章的「位置（目前行號）」欄 |

## v58-7. 各項修改明細

### 第一部分：互動權限開關（`f163a7f`）

#### #120～#129 `main.py`
- #120：`RoomState` 新增 `allow_viewer_interactions: bool = True`。
- #121：`create_room` 建立 `RoomState` 後，`new_room.allow_viewer_interactions = host_interaction_prefs.get(host_username, True)`。
- #122、#124：`InteractiveConnectionState` 新增 `self.sender = ""`。`websocket_endpoint` 建立 `ix_state` 後登記到 `INTERACTIVE_ROOM_STATES[room_id][websocket]`；`set_user()` 之後 `ix_state.sender = sender`。
- #123：`set_viewer_interaction_permission(room_id, room_meta, allowed)`：
  1. 更新房間設定與 `host_interaction_prefs`；
  2. 關閉時，對房內每條連線呼叫既有的 `expire_interactive_sessions(..., force=True)`，代送 cancel end 給主播；
  3. 廣播 `interaction_permission`。
- #125：v57 的白名單（已是註解保留的修改版）再保留一份為註解，新白名單加入 `"interaction_permission"`。
- #126：`interactive_effect` 經 `sanitize_interactive_packet` 驗證後，若房間已關閉互動，直接 `continue`（不轉送、不計入頻率）。`start` 時回覆 `interactive_status`，同一條連線 2 秒最多一次。
- #127：`interaction_permission` 需要房間仍在直播，且 `sender == auth_username == room_meta.host_username`。不符合時回覆 `auth_required`（scope `interactive`）＋「只有主播可以變更觀眾互動特效權限。」。`allowed` 不是布林值時忽略。
- #128：`role_assignment` 原本最後一行 `"host_username": ...` 沒有逗號，原文保留為註解，補上逗號並加入 `"allow_viewer_interactions"`。
- #129：`finally` 區塊移除此連線的登記，房間沒有連線時刪除整個房間的紀錄。

#### #130～#136 `static/interactive-effects.js`
- #134 `Perm`：
  - `build()` 建立主播開關（✨ 圖示、文字、軌道與圓點），插在 🧽 清除按鈕前面；建立觀眾端提示 `.lc-ix-perm-notice`。
  - `render()` 依角色顯示開關，並在操作列加上或移除 `has-ix-perm-switch`（#137 的手機排版用）。
  - `request(allowed)` 送出封包，4 秒內沒收到廣播就恢復原狀並提示。
  - `apply(allowed, source)` 套用伺服器狀態；關閉時呼叫 `stopViewerInteractions()`。
- `stopViewerInteractions()`：主播端結束所有進行中的 session、移除飛行中的 Emoji；觀眾端關閉工具列。
- #130～#133：四個入口的防護（主播端收到事件、觀眾選特效、按下、清除塗鴉）。
- #136：`onRoleAssigned` 原文保留為註解，新版本多呼叫 `Perm.render()`。

#### #137 `static/interactive-effects.css`
- 開關沿用 `action-btn` 外觀，開啟時軌道為房間主色。觀眾端停用時，選單顯示提示，四個 AR 按鈕變成停用。
- 手機直向 ≤768px：開關改為 30px 寬的直排。
- 手機直向 ≤440px，操作列有開關時：間距 3px、螢幕分享按鈕 32px、濾鏡選單 104px（≤380px：100px；≤340px：86px）。
- 主播開麥克風、出現「語音字幕」按鈕時，濾鏡選單改為只有圖示的 46px（≤340px：42px）。
- 修正了 v57.5 記錄的已知問題：「離開」按鈕在麥克風開啟時被擠出畫面。現在 13 種尺寸 × 4 種語言 × 字幕按鈕開／關都放得下。
- 橫向（高度 ≤500px）時隱藏開關文字。

#### #138～#143 `index.html`、`i18n.js`
- #140～#142 只呼叫 `window.LiveCastInteractive?.…`。引擎不存在時不會出錯。
- #143 翻譯：開關名稱、開／關說明、觀眾提示「主播目前已關閉互動特效」、重新開放提示、主播端開／關提示、逾時提示、拒絕訊息。

### 第二部分：組員 PK 整合（`b85e36f`）

#### #144～#158 `main.py`
- 組員的 9 段（#144、#145、#147、#150、#152、#153、#154 內的一段、#155、#156）逐行原樣貼入，`#new add by youzi` … `#new add by youzi end` 不變。
- #146、#158：組員的 `finalize_pk_session` 與 `pk_end` 只把 `active` 設為 `False`，沒有從 `active_pk_sessions` 移除，每場 PK 都會留在記憶體。只有 `finish_pk_on_stream_end` 會移除。現在兩處都補上 `active_pk_sessions.pop(...)`。
- #148、#149：組員版本只在主播按「結束直播」（`close_room`）時結算。主播關閉分頁、斷線、或房間被 `prune_abandoned_rooms` 清除時也會結束直播，但 PK 會繼續到倒數結束，對方房間的計分板停在原處。現在這兩處同樣呼叫 `finish_pk_on_stream_end(room_id, reason="host_disconnected")`。
- #151：
  - `pk_start`：組員把它放進白名單，但沒有對應的處理分支，會落到最後的整房廣播。任何觀眾都能送出偽造的 `pk_start`，讓全房顯示假的 PK 面板。現在客戶端送來的 `pk_start` 直接丟棄（伺服器自己送的 `pk_start` 不受影響）。
  - `pk` 欄位：組員前端收到任何帶 `pk` 的封包都會顯示計分板。聊天、背景音樂等封包會整包轉送，觀眾可以藉此偽造比分。現在所有客戶端封包一進來就移除 `pk` 欄位。
- #154：本分支 v58 已在 `"host_username"` 後補逗號並加入 `"allow_viewer_interactions"`（#128）。組員版本在同一處把 `"host_username"` 重寫成加逗號的版本，再加 `"pk"`。整合時：
  - `allow_viewer_interactions` 那行補逗號（原文保留為註解）；
  - 組員重寫的 `"host_username"` 與現有那行完全相同，重複的鍵沒有意義，所以在組員的標記區塊內保留為註解；
  - 組員的 `"pk": active_pk_payload` 原樣保留。
- #157：
  - 組員原文：`duration_sec = int((invite or {}).get("duration_sec") or packet.get("duration_sec") or invite.get("duration") or 180)`，保留為註解。
  - 問題：邀請資料只有 `duration` 欄位，所以實際採用的是被邀請方 `pk_respond` 封包裡的 `duration_sec`。接受方可以任意把 PK 改成 10 秒到 1 小時。
  - 新程式：`duration_sec = int(invite.get("duration") or 180)`，只用發起方邀請時已驗證過的時長。

#### #159～#171 `index.html`
- 組員的 8 段（#160、#162、#163、#164、#167、#168、#169、#171）逐位元組原樣插入，標記不變。#163 的內容與標記也不變，只是位置不同。
- #163 位置調整：組員把發起列與邀請提示條放在操作列內（`#filterStatus` 後面）。操作列在手機直向已經沒有空間（見 #137），再加一個輸入框與按鈕會把「離開」按鈕擠出畫面。所以原樣移到聊天室上方（`#userListBar` 之後），兩處都留下 Yanxi 的說明註解。
- #161 相容樣式：
  1. 發起列與邀請提示條在聊天室中的配色、輸入框與按鈕樣式。
  2. 觀眾正在使用 AR 互動工具時（畫面上有 `.lc-ix-capture`），PK 面板 `opacity: .4`、`pointer-events: none`，不擋住瞄準臉部。
  3. 手機（≤768px）的 PK 面板改為精簡版，靠左並避開右上角的螢幕分享按鈕。
  組員的樣式本身沒有修改。
- #165：
  - 組員的 `showPkResult()` 先隱藏「結束 PK」，再用結算資料呼叫 `renderPkScoreboard()`。後者只依身分顯示按鈕，所以 PK 結束後主播又看到「結束 PK」。實測發現。
  - 原文保留為註解，新程式只在 `pkInfo.active !== false` 時顯示。
- #166：
  - 組員的 `showPkDeclinedNotice()` 會更新 `#pkDeclinedNotice`，並在 `appendSystemNotice` 存在時呼叫它，但專案裡兩者都沒有。所以邀請被拒絕時，發起方看不到任何提示。
  - Yanxi 新增 `appendSystemNotice(message)`（聊天室系統訊息＋畫面提示），組員的函式不用修改。
- #170：組員後端在 PK 發起或結束失敗時回傳 `{type: "error", message}`（例如「找不到該主播或對方目前不在直播間中」）。原前端沒有處理，按下「發起 PK」後畫面毫無反應。現在以 `appendSystemNotice` 顯示。
- 沒有移植：組員把一行 `// ============` 的縮排從 0 格改成 8 格（只有空白不同）。

#### #172、#173 `static/i18n.js`
- 中文原文都出自組員的程式碼或後端訊息，Yanxi 只加英、德、馬來文翻譯。
- 模板涵蓋：「收到來自「…」的跨房 PK 邀請」、「主播「…」拒絕了 PK 邀請」、勝負結算、平手結算、斷線提前結束。

#### #174 `README.md`
- 在「自拍鏡像開關（v57.5）」之後新增兩段：互動權限（v58）、跨房 PK（組員 youzi 開發，v58 整合）。
- 分支規範新增 `feat/youzi-version-import`。
- 程式碼修改紀錄規範新增第 6 條「組員的程式碼」。

#### #175 `YANXI_EDIT_LOG.md` 與 `main.py` 註解文字
- 新增本章，並依目前檔案重新計算前面各章的「位置（目前行號）」欄（v58 讓 `main.py`、`index.html`、`i18n.js`、`README.md` 的行號往後移）。
- v58 有幾處插在舊項目的範圍中間，所以部分舊項目的範圍內含 v58 的程式：#15 含 #141、#142、#170；#19 含 #122、#123；#24 含 #126。#24 的結尾改為 #127 之前，不再延伸到 `webrtc_` 分支。
- v57 的 #22 原本指向白名單修改。那段修改後的程式在 v58 再次被保留為註解（#125），所以 #22 的位置改列 v57 的兩段（原始註解與修改後版本）加上目前白名單中仍標記 `interactive_effect` 的那一行。
- `main.py` 組員 PK 區塊中 2 行空白行（`pk_invite`、`pk_respond` 結尾 `continue` 前）：組員原檔是 20 個空白，`b85e36f` 移植時被編輯器去掉。現在還原為組員原本的位元組（只有空白，沒有程式內容的變化），組員新增的程式行因此全部與原檔逐字相同或保留為註解。
- `main.py` 兩行 Yanxi 自己在整合時寫的說明註解，因內容不準確而直接改寫（只動註解文字，不是程式碼，也不是組員的內容）：
  - `pk_invite` 段落說明原本寫「Yanxi 只在 pk_end 補上一行整合修正」，實際上 `pk_respond` 也有修正（#157），改為同時列出兩處。
  - `prune_abandoned_rooms` 那行原本寫「同上」，但說明其實在檔案下方的 `cleanup_room_connection`，改為直接寫出函式名稱。

## v58-8. 標記與作者歸屬

1. **組員標記是否保留**：是。
   - `main.py`：組員 ZIP 有 9 組 `#new add by youzi` … `#new add by youzi end`，整合後仍是 9 組。
   - `index.html`：組員有 8 組，整合後仍是 8 組。
   - 以腳本把組員新增的每一行（組員版本相對於 `main` 的 `+` 行）與整合後的檔案逐行比對：
     - `index.html`：490 行中，489 行逐字相同；1 行（#165）被 Yanxi 修改，原文保留為註解。
     - `main.py`：398 行中，396 行逐字相同；2 行保留為註解（#154 重複的 `"host_username"`、#157 的時長）。
     - 比對時發現 `b85e36f` 有 2 行組員的空白行少了行尾的 20 個空白（PK 處理中 `continue` 前的空行，是 Yanxi 移植時編輯器造成的）。已在本章所在的 commit 還原成與組員原檔逐位元組相同，見 #175。
2. **Yanxi 的標記在哪裡**：
   - 第一部分：`edit by yanxi - 新增（v58 互動權限）`，以及 `原始程式碼（v58 互動權限修改前，保留備查）`＋`修改後的程式碼（v58 互動權限）`（#120～#143）。
   - 第二部分：
     - 每段組員程式碼前一行的 `edit by yanxi - 整合（v58）：以下…由組員 youzi 版本原樣移植`（只說明來源，不是認領）；
     - `edit by yanxi - 整合修正（v58）`、`edit by yanxi - 新增（v58 整合）`；
     - 修改組員程式碼時的 `edit by yanxi - 原始程式碼（組員 youzi，整合修正前保留備查）`＋`修改後的程式碼（v58 整合修正）`（#157、#165）。
3. **是否變更或移除任何標記**：沒有。組員的標記都在原處，沒有改寫成 `edit by yanxi`。`index.html` 的 `#pkInviteBar`／`#pkIncomingModal` 區塊（#163）連同標記整段搬移，標記內容不變。
4. **無法確認作者的內容**：見 v58-9。
5. **commit 如何區分**：
   - `66e16f1` 只有組員的檔案，Git 作者設為 youzi；
   - `f163a7f` 只有 Yanxi 的互動權限；
   - `b85e36f` 是整合：組員程式碼原樣，加上 Yanxi 標記過的修正；
   - 本章所在的 commit 只有文件與兩行 Yanxi 註解文字。
   - 沒有 squash，`git log`／`git blame` 可以分辨。

## v58-9. 無法確認作者、未移植的內容

| 內容 | 位置 | 判斷 | 處理 |
|---|---|---|---|
| ZIP 中與 `main` 相同、沒有標記的檔案 | v58-2「與 `main` 逐位元組相同」及「只有換行字元不同」所列的檔案 | 團隊的共同基準（`main`），不是組員這次的修改；個別作者無法從 ZIP 判斷 | 不移植（本分支已有相同內容），不標記任何作者 |
| `main.py` 的 20 行 `\r\r\n` 變成「該行＋一個空行」 | 密碼相關函式（`invalidate_user_sessions`、`verify_current_password` 等） | 只有換行字元與空行不同、沒有標記，很可能是編輯器自動轉換，無法確認 | 不移植，保留本分支的位元組 |
| `main.py` 刪除 `main` 原本的 `"host_username": ... else ""`（沒有逗號）那一行 | `role_assignment` | 組員在 PK 標記區塊內重寫了同一行，但原行的刪除本身沒有標記，也沒有保留為註解 | 本分支在 v58 第一部分已將原行保留為註解並補逗號（#128），不需要再刪除任何行 |
| `index.html` 一行 `// ====` 的縮排 | AR 濾鏡渲染引擎標題 | 只有空白不同、沒有標記 | 不移植 |

## v58-10. 測試結果

測試環境：

- Windows 11、Chrome 158。
- 伺服器跑在暫存資料夾中的專案副本（`127.0.0.1:8001`）。資料庫是以唯讀方式備份出來的副本，專案的 `livecast.db` 沒有被寫入。
- 三個獨立的 Chrome 程序（各自的使用者設定檔與帳號），透過真實 WebSocket 與 WebRTC 連線：
  - 主播 h；
  - 帳號 a（權限測試時是觀眾，PK 測試時是另一個房間的主播）；
  - 觀眾 b。

| 測試 | 結果 | 說明 |
|---|---|---|
| 互動權限：後端 | 55／55（整合前、整合後各跑一次） | 預設開啟、開／關、進行中 session 代送 cancel end、偽造封包（觀眾、訪客、他房主播、`allowed` 非布林、偽造 sender）、兩個房間互不影響、禮物與聊天不受影響、主播換分頁後狀態保留、新房間沿用上次的關閉、註冊／登入／重複帳號／401 |
| 互動權限：三個瀏覽器實測 | 整合前 30／30；整合後第一次 28／30、第二次 30／30 | 四種特效以 CDP 真實滑鼠輸入，並量測觀眾 A 實際收到的 WebRTC 影格中的特效像素。關閉後 62ms 內觀眾 A 的工具關閉；觀眾 B 開著的選單即時更新；偽造封包；關閉時送禮；英、德、馬來文；重新開啟；自拍鏡像開關不受影響。整合後第一次的 2 項失敗都是「臉部塗鴉在觀眾畫面中」：那次的未互動基準雜訊是 1.77%（第二次為 0.0%），塗鴉 1.32% 沒有超過「基準＋0.5%」。主播端兩次都有收到並合成塗鴉（session 數 1），第二次全部通過，判斷為量測雜訊，不是功能退步 |
| 互動權限：主播重新進房 | 通過 | 主播在關閉狀態離開，開新房間後主播與觀眾都是關閉；測試後已改回開啟 |
| 跨房 PK：兩個房間、三個瀏覽器 | 32／32 | 主播與觀眾的介面顯示、邀請不存在的主播（顯示錯誤）、觀眾送 `pk_invite` 被拒、邀請只送到對方主播、拒絕（發起方看到提示）、接受、接受方偽造 3600 秒（仍為 180 秒）、雙方名稱與 0:0、「結束 PK」只有主播看得到、倒數、R1 送熱氣球三個畫面都 +100、禮物通知傳到對方房間、偽造 `pk_start` 與帶 `pk` 的聊天不影響比分、觀眾送 `pk_end` 被拒、PK 中再次邀請被拒、觀眾重新整理後恢復面板與分數、對方主播手動結束（三個畫面顯示勝者）、結束後送禮不改分數、8 秒後面板收起且主播的發起列恢復、10 秒 PK 時間到（平手、`reason=time_up`）、對方主播離開（`reason=host_disconnected`，本房觀眾也看到） |
| PK 第一次執行 | 31／32 → 修正後 32／32 | 第一次發現 #165（PK 結束後主播又看到「結束 PK」），修正後整套重跑 |
| PK 多國語言 | 通過 | 中、英、德、馬來文：狀態、按鈕、輸入框提示、結算文字、拒絕提示 |
| PK 版面 | 通過（模擬） | 桌面、375×812、320×640、844×390：PK 面板在畫面內，手機版避開螢幕分享按鈕。觀眾選擇臉部塗鴉時，面板 `opacity 0.4`、`pointer-events none`。各尺寸操作列都沒有溢出 |
| 手機操作列 | 104／104 | 13 種尺寸（320～1366）× 4 種語言 × 字幕按鈕開／關，「離開」按鈕都在畫面內 |
| 主播視窗被完全遮住（occlusion test2） | 通過 | 主播視窗被觀眾 A 的視窗完全蓋住（覆蓋率 1.0）：觀眾 A 以真實滑鼠灌酒，主播端持續以 24fps 合成（session 1），觀眾 A 收到的畫面特效約 2.3% |
| 主控台錯誤 | 通過 | 以訪客身分開啟直播間：沒有錯誤；PK 程式與 `appendSystemNotice` 正常載入 |
| 組員程式碼逐行比對 | 通過 | 見 v58-8 第 1 點 |

## v58-11. 未驗證項目與風險

- **未驗證**：
  - 手機實機（iOS Safari、Android Chrome）、Firefox、Safari；
  - 真實攝影機與真人；
  - 兩台不同電腦之間的 PK（時鐘差）；
  - 正式部署環境（TURN、多個 worker）。
- **PK 倒數使用伺服器的 `ends_at`（Unix 秒）**：前端用本機時鐘計算剩餘時間。客戶端時鐘與伺服器差很多時，倒數會不準（結算仍以伺服器為準）。本次測試都在同一台電腦上。
- **伺服器狀態都在記憶體**：PK、互動權限偏好在伺服器重新啟動後都會消失。也不支援多個 worker。
- **禮物沒有頻率限制**：組員的 PK 計分直接使用禮物次數，觀眾快速連送會快速加分。這是既有行為（禮物原本就沒有限速），本次沒有修改。
- **PK 面板位置**：PK 面板在畫面上方（組員設計），結算結果會蓋住上方約 8 秒。觀眾使用 AR 工具時面板半透明，但主播臉部若在畫面最上方，仍可能被部分遮住。
- **組員保留的未使用程式**：`sendCustomPkInvite()`、`startPkCountdownFromPk()` 沒有被呼叫。前者引用不存在的元素與 `ws` 變數，呼叫時會出錯。依「不可刪除程式碼」原則原樣保留。
- **`socket.onmessage` 開頭的 `JSON.parse`**：組員的程式在 `try` 外面再解析一次。伺服器只送 JSON，目前沒有影響；若收到非 JSON 訊息，會在主控台出現未捕捉的例外。依「盡量不改組員程式」原則保留。

> 測試輸出（截圖、比對數據、測試腳本）保存在本機暫存資料夾，未納入版控。
