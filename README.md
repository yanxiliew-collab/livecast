# LiveCast

即時直播互動平台（FastAPI + WebSocket + WebRTC），支援多房直播、連麥（Co-host）、即時彈幕、多主題切換與動態禮物特效。

---

## 專案結構

```text
livecast/
├── main.py                  # FastAPI 後端、SQLite 帳號驗證與 WebSocket 訊令伺服器
├── index.html               # 直播間主頁面
├── lobby.html               # 直播大廳頁面
├── requirements.txt         # Python 套件依賴
├── .gitignore               # Git 忽略清單（排除 venv、livecast.db 與 .env）
├── .env.example             # 選用環境變數範本（TURN 伺服器設定）
├── README.md                # 專案說明與團隊協作規範
├── YANXI_EDIT_LOG.md        # 程式碼修改紀錄（edit by yanxi 新增：修改前後內容、原因與影響範圍）
└── static/                  # 前端靜態資源（JS / CSS / 禮物 WebP 動畫圖檔）
    ├── interactive-effects.js   # AR 互動特效引擎：灌酒／捏捏頭／臉部塗鴉／Emoji 攻擊（edit by yanxi 新增）
    ├── interactive-effects.css  # AR 互動特效選單、工具列與按住回饋樣式（edit by yanxi 新增）
    ├── host-frame-pump.js   # 主播端影格驅動合成排程：主播視窗被遮住時仍持續合成 AR 特效（edit by yanxi 新增，v57.3）
    ├── art-v30/             # 禮物動畫 WebP 圖檔（v30）
    └── art-v31/             # 禮物動畫 WebP 圖檔（v31）
```

---

## 本機開發與啟動方式

### 1. 建立並啟動虛擬環境

**Windows（命令提示字元 `cmd`）：**
```bat
python -m venv venv
venv\Scripts\activate.bat
```
*(若電腦同時裝有 MSYS2 或多個 Python 版本，請指定原生 Python 完整路徑，例如：`"C:\Users\<使用者名稱>\AppData\Local\Programs\Python\Python312\python.exe" -m venv venv`)*

**Windows（PowerShell）：**
```powershell
python -m venv venv
.\venv\Scripts\Activate.ps1
```

**macOS / Linux：**
```bash
python3 -m venv venv
source venv/bin/activate
```

### 2. 安裝依賴套件
```bash
pip install -r requirements.txt
```

### 3. 啟動開發伺服器
```bash
uvicorn main:app --reload --port 8000
```
啟動後開啟瀏覽器前往 `http://127.0.0.1:8000` 即可註冊帳號並測試（首次啟動會自動建立本機 `livecast.db`，該檔案已加入 `.gitignore`，不會影響遠端 Repo）。

> **雙人互動測試技巧**：開啟一般視窗建立直播間後，按 `Ctrl + Shift + N`（macOS 為 `Cmd + Shift + N`）開啟無痕視窗並登入第二個帳號，即可在同台電腦測試觀眾進房、彈幕與禮物特效。

---

## 前端 `static/` 現行檔案對照表

`static/` 目錄中保留了部分歷史迭代檔案，開發前請確認只修改目前頁面實際載入的現行版本：

<!-- edit by yanxi - 修改：「直播間（index.html）」列加入 static/interactive-effects.js、static/interactive-effects.css（已確認 index.html 以 <script>／<link> 實際載入）；原始列內容保留於表格下方註解 -->

| 頁面 / 用途 | 現行載入檔案（請修改這些） |
| :--- | :--- |
| **共用（大廳 + 直播間）** | `static/i18n.js`、`static/themes.js`、`static/themes.css`、`static/ui-refinement-v46.css` |
| **直播間（`index.html`）** | `static/gift-effects-v2.js`、`static/gift-effects-v2.css`、`static/independent-media-v43.js`、`static/interactive-effects.js`、`static/interactive-effects.css`、`static/host-frame-pump.js`、`static/art-v30/*`、`static/art-v31/*` <!-- edit by yanxi - 修改：加入 interactive-effects.js／.css；v57.3 再加入 host-frame-pump.js --> |
| **直播大廳（`lobby.html`）** | `static/change-password-v38.js`、`static/lobby-settings-v54.js` |

<!-- edit by yanxi - 原始內容（修改前，保留備查）：
| **直播間（`index.html`）** | `static/gift-effects-v2.js`、`static/gift-effects-v2.css`、`static/independent-media-v43.js`、`static/art-v30/*`、`static/art-v31/*` |
-->

<!-- edit by yanxi - v57.3 修改前的「直播間」列（保留備查）：
| **直播間（`index.html`）** | `static/gift-effects-v2.js`、`static/gift-effects-v2.css`、`static/independent-media-v43.js`、`static/interactive-effects.js`、`static/interactive-effects.css`、`static/art-v30/*`、`static/art-v31/*` |
-->

<!-- edit by yanxi - 新增：AR 互動特效模組說明 -->
> **AR 互動特效（v57）**：灌酒／捏捏頭／臉部塗鴉／Emoji 攻擊。觀眾端事件經 WebSocket `interactive_effect` 送到伺服器驗證後只轉給主播，主播端在既有 `drawCameraFrame`（`independent-media-v43.js`）內合成到 `localOutputCanvas`，再經 WebRTC 送給所有觀眾。修改紀錄見 `YANXI_EDIT_LOG.md`。

<!-- edit by yanxi - 新增（v57.2 同步修復）：AR 特效同步架構與開發模式診斷 -->
> **AR 特效同步（v57.2）**：正式特效畫面只由主播端合成，主播預覽就是同一個 `localOutputCanvas`，觀眾端不自行繪製任何特效。觀眾送出的座標會附上 `viewLagMs`（自己畫面落後主播輸出的時間），主播端用約 2 秒的臉部 landmarks 歷史，對齊到「觀眾按下時看到的那一格」再判斷嘴巴／臉／身體，結果附著在主播影像上，所有觀眾看到同一個結果。開發時可在直播間網址加上 `&ixdebug=1`（同步診斷面板）或 `&ixdebug=2`（另外在畫面左下角加入影格編號，用來比對各端是否看到同一格）；一般使用不會顯示。

<!-- edit by yanxi - 新增（v57.3 遮擋修復）：主播視窗被遮住時的合成架構、診斷與平台限制 -->
> **主播視窗被遮住／在背景（v57.3）**：Chrome 在 Windows 上會把「被另一個視窗完全蓋住」的視窗視為 hidden（Native Window Occlusion）：`requestAnimationFrame` 停止、主執行緒計時器降到約 1 秒一次。舊版合成只靠 `requestAnimationFrame`，所以主播視窗一被蓋住就改送原始攝影機，AR 特效消失。現在由 `static/host-frame-pump.js`（`LiveCastFramePump`）用 `MediaStreamTrackProcessor` 讀取**同一支攝影機軌道的複本**，每收到一個攝影機影格就觸發一次既有 `drawCameraFrame`（節流到 24 FPS），輸出仍是同一個 `localOutputCanvas`，改用 `captureStream(0)` 並在每次合成後呼叫 `requestFrame()`。支援時 `requestAnimationFrame` 不再驅動合成，所以沒有第二個繪製迴圈，也沒有第二條攝影機串流。合成中斷超過 1.5 秒時（例如瀏覽器連攝影機影格都暫停），才沿用原本的原始攝影機備援並結束進行中的互動；恢復合成後自動切回合成畫面。
>
> - **實測**（Chrome 158，Windows 11，兩個全螢幕 Chrome 視窗前後重疊，主播視窗被完全蓋住、`visibilityState = hidden`、rAF 0 FPS）：攝影機輸入 24、合成 24、輸出 24、WebRTC 編碼 24 FPS（960×540），臉部推論約 12 次／秒、人體分割約 8 次／秒；灌酒、捏捏頭、臉部塗鴉、Emoji 都出現在觀眾畫面；連續被蓋住 36 秒也一樣。
> - **開發診斷**：網址加 `&ixdebug=1` 後，面板多出 `[background]`／`[host pipeline]`／`[host output]` 三行（rAF、計時器間隔、各階段 FPS、編碼影格數、目前送出合成畫面或原始攝影機）。被遮住時看不到面板，可在主控台執行 `LiveCastInteractive.backgroundDiagnostics()`。網址加 `&ixpump=0` 可停用影格驅動（回到舊行為，A/B 測試用）。
> - **平台限制**：需要 `MediaStreamTrackProcessor` 與 `CanvasCaptureMediaStreamTrack.requestFrame()`（Chrome／Edge 桌面版）。Firefox、Safari 一般網頁不支援，仍是舊行為（視窗被遮住或分頁在背景時送原始攝影機、不含特效）。iOS／Android 瀏覽器切到背景時會暫停攝影機或整個頁面，網頁無法繼續直播。Chrome 若對分頁做更嚴格的節流（例如長時間背景且沒有媒體活動），或系統把整個瀏覽器暫停，網頁本身無法保證 24 FPS。
> - **第一次使用特效時的停頓**：第一次載入人體分割模型（GPU）會佔用主執行緒約 6.5～7.5 秒（沒有著色器快取時實測，與視窗是否被遮住無關）。這段期間合成會暫停、送出影格變少；之後恢復正常。
> - **需要保證背景直播時的替代方案**：主播用 Document Picture-in-Picture 小視窗保持可見；包成 Electron 等桌面應用程式（`backgroundThrottling: false`）；專用直播電腦以 `--disable-backgrounding-occluded-windows` 啟動 Chrome；或改成伺服器端合成。

<!-- edit by yanxi - 新增（v57.4 方向修正）：自拍預覽與 WebRTC 輸出方向分開 -->
> **畫面方向（v57.4）**：舊版用 CSS `transform: scaleX(-1)` 同時鏡像主播的合成畫布與觀眾端的主播影片，畫在畫布上的特效文字（`SPLAT!` 等）、送出者名稱標籤與 Emoji 因此在主播與觀眾畫面上都左右顛倒，觀眾看到的主播也是鏡像。現在不再用 CSS 鏡像任何畫面，自拍預覽與輸出方向分開管理：
>
> - **WebRTC 輸出／觀眾**：`localOutputCanvas` 是真實方向，文字、名稱標籤、Emoji、捏捏頭手掌都是正常方向；觀眾看到的主播是真實左右。
> - **主播自拍預覽**：主播看到的是另一個 `localPreviewCanvas`（`localOutputCanvas` 改為隱藏，只負責輸出）。每次合成時，先把攝影機、濾鏡與附著在臉上的特效（污漬、塗鴉、酒液、酒瓶、泡泡）水平翻轉複製到預覽，再把文字／名稱標籤／Emoji／手掌補畫上去：只鏡像位置與角度，圖案本身不翻轉。這取代 v57.2 所說「主播預覽就是同一個 `localOutputCanvas`」；送給觀眾的仍然只有 `localOutputCanvas` 一個來源。
> - **臉部塗鴉**：塗鴉畫在臉上，自拍預覽像照鏡子一樣跟著臉鏡像；觀眾看到的是實際畫的方向。
> - **網址參數**：`&ixmirror=0` 關閉自拍鏡像，主播直接看到與觀眾相同的畫面。主播視窗被遮住時不繪製預覽（不影響 v57.3 的背景合成）。
> - **測試**（v57.4）：主播自拍預覽、觀眾 A 實際收到的 WebRTC 影格與輸出畫布同格比對；四種 AR 特效、名稱標籤、禮物、`ixmirror=0`、`ixpump=0`、主播視窗被完全蓋住皆通過。詳見 `YANXI_EDIT_LOG.md` v57.4 章。

<!-- edit by yanxi - 新增（v57.5 自拍鏡像開關）：主播可自行選擇預覽是否鏡像，觀眾畫面不受影響 -->
> **自拍鏡像開關（v57.5）**：直播間操作列的濾鏡選單旁新增「自拍鏡像」開關（主播／連麥者開啟攝影機時顯示），只控制主播自己看到的 `localPreviewCanvas`。開啟時攝影機與附著在臉上的特效跟著鏡像，文字、名稱標籤、Emoji 只鏡像位置、不翻轉圖案；關閉時預覽與 WebRTC 輸出逐像素相同。觀眾畫面、`localOutputCanvas`、`captureStream`、錄影、禮物與互動事件同步都不受影響；切換不重建攝影機或 PeerConnection，下一格立即生效。
>
> - **預設與保存**：預設開啟。設定存在瀏覽器 `localStorage`，鍵名 `livecast_selfieMirrorEnabled:<帳號>`（依帳號分開；未登入時為 `guest`），讀取失敗時視為開啟，不影響開播。專案的伺服器端帳號設定目前只有主題（`users.theme`），沒有通用的個人化設定 API，因此沒有修改資料庫或 `main.py`。
> - **網址參數**：`&ixmirror=0` 改為「這次載入先關閉、不寫入設定」，主播仍可用開關重新開啟（取代上方 v57.4 的說明）。
> - **手機直向**：開關改為與其他圖示按鈕同寬的直排（圖示在上、小開關在下）；寬度 ≤420px 時濾鏡選單縮為 120px（≤340px 為 100px），讓「離開」按鈕維持原位置。
> - **測試**（v57.5）：主播與觀眾為不同帳號、不同 Chrome 程序，以真實點擊切換：預設開啟、關閉／開啟立即生效、觀眾畫面兩種狀態都是真實方向、四種 AR 特效與禮物、重新整理後保留、同一瀏覽器不同帳號互不影響、切換時 WebRTC 連線與影像軌不變；手機以瀏覽器模擬測試（非實機）。詳見 `YANXI_EDIT_LOG.md` v57.5 章。

<!-- edit by yanxi - 新增（v58 互動權限）：主播可允許或禁止觀眾使用四種 AR 互動特效 -->
> **允許觀眾使用特效互動（v58）**：主播操作列新增「允許觀眾使用特效互動」開關（預設開啟），只控制觀眾能不能使用灌酒、捏捏頭、臉部塗鴉、Emoji 攻擊。禮物、聊天、自拍鏡像不受影響。
>
> - **伺服器端把關**：只有通過登入驗證的本房主播能切換（`interaction_permission` 封包）；設定以房間為單位，變更後廣播給全房。關閉時伺服器立刻結束觀眾進行中的互動，之後拒絕所有觀眾的 `interactive_effect`，觀眾端顯示「主播目前已關閉互動特效」。
> - **重新連線與新房間**：（重新）加入房間時由 `role_assignment` 帶入目前設定；主播最後一次的選擇記在伺服器記憶體，下次開新房間沿用（伺服器重新啟動後恢復預設開啟）。
> - **測試**（v58）：後端 55 項、三個瀏覽器實測 30 項（真實滑鼠輸入、偽造封包、雙房獨立、禮物不受影響、中英德馬四種語言）、手機寬度 320～1366 共 104 種組合的操作列排版。詳見 `YANXI_EDIT_LOG.md` v58 章。

<!-- edit by yanxi - 新增（v58 整合）：組員 youzi 的跨房 PK 功能已整合到本分支 -->
> **跨房 PK（組員 youzi 開發，v58 整合）**：兩位主播可以互相發起 PK，倒數期間雙方房間的禮物分數即時累計，時間到或主播結束後顯示勝負。程式由組員 youzi（柚子）撰寫，原樣匯入於 `feat/youzi-version-import`（commit `66e16f1`），再移植到本分支（commit `b85e36f`）。檔案中的 `new add by youzi` 標記都保留，Yanxi 的整合修正另外標記 `edit by yanxi`。
>
> - **使用方式**：主播在聊天室上方輸入對方主播的帳號並按「發起 PK」；對方按「接受」或「拒絕」。預設 180 秒；PK 中只有兩位主播看得到「結束 PK」。
> - **整合時的修正**：伺服器只接受由自己產生的 PK 資料（客戶端送的 `pk_start` 與 `pk` 欄位一律丟棄）、主播斷線或房間被清除時結算 PK、PK 時長只採用發起方的設定；發起列從操作列移到聊天室上方（手機操作列放不下）、顯示拒絕與錯誤訊息、觀眾使用 AR 互動工具時 PK 面板半透明且不攔截點擊。
> - **測試**（v58）：兩個房間、三個瀏覽器實測 32 項（邀請、拒絕、接受、計分、倒數、手動結束、時間到、主播斷線、觀眾重新整理、偽造封包）。詳見 `YANXI_EDIT_LOG.md` v58 章。

**以下為舊版保留檔案（未被 `index.html` 或 `lobby.html` 載入，請勿修改）：**
- `static/gift-effects.js`、`static/gift-effects.css`（已由 `gift-effects-v2.*` 取代）
- `static/lobby-settings-v39.js`（已由 `lobby-settings-v54.js` 取代）
- `static/account-security.js`、`static/product-v37.css`（未啟用舊檔）

---

## 團隊協作規範（Git Branch 流程）

1. **`main` 分支為穩定基準線**：請勿直接 push 未測試的程式碼到 `main`，建議在 GitHub 開啟 Branch Protection（合併前需透過 Pull Request）。
2. **功能開發請開立獨立分支**：
   - `feat/gift`：新增或調整禮物特效（修改 `static/gift-effects-v2.*`、`index.html`）
   - `feat/ui`：前端介面與主題調整（修改 `lobby.html`、`static/themes.*`、`static/ui-refinement-v46.css`）
   - `feat/backend`：後端 API 與 WebSocket 訊令邏輯（修改 `main.py`）
   - `feat/ar-interactive-effects`：AR 互動特效開發分支，負責灌酒、捏捏頭、臉部塗鴉及 Emoji 攻擊（修改 `static/interactive-effects.*`、`static/independent-media-v43.js`、`static/i18n.js`、`index.html`、`main.py`）<!-- edit by yanxi - 新增 -->
   - `feat/youzi-version-import`：組員 youzi（柚子）ZIP 版本的原樣匯入分支，只保存組員原始成果，不在此分支修改；整合在 `feat/ar-interactive-effects` 進行<!-- edit by yanxi - 新增（v58 整合） -->
3. **避免 Merge Conflict**：`index.html` 與 `lobby.html` 檔案較大，同時開發前請先與組員協調各自修改的區塊或優先將新邏輯抽離至 `static/` 獨立 JS/CSS 檔案。
4. **先在獨立分支測試，經 Pull Request 審查後才能合併**：新功能必須先在自己的功能分支完成開發與測試，再建立指向 `main` 的 Pull Request（可先開 Draft PR），經審查通過後才能合併到 `main`；不可直接在 `main` 上開發，也不可合併未經審查的分支。<!-- edit by yanxi - 新增 -->

---

<!-- edit by yanxi - 新增：程式碼修改紀錄規範 -->
## 程式碼修改紀錄規範（edit by yanxi）

本專案以「保留原始程式碼的可追溯性」為最高原則，所有開發請遵守：

1. **標記**：所有本次新增、修改的程式碼都必須標示 `edit by yanxi`（新增：`edit by yanxi - 新增：功能名稱`；修改：`edit by yanxi - 原始程式碼（修改前，保留備查）` 加上 `edit by yanxi - 修改後的程式碼`）。
2. **修改舊程式碼**：必須保留原始版本作為註解，並清楚標示修改後的版本。
3. **停用或移除舊功能**：不可以直接刪除原始程式碼，必須將其註解化（標示 `edit by yanxi - 原功能停用／刪除`）並說明停用原因，確認舊程式碼不會再執行。
4. **不支援註解的檔案**：JSON 等不支援註解的檔案，不可為了標記而破壞格式，必須在 `YANXI_EDIT_LOG.md` 保留修改前後內容。
5. **修改紀錄**：每次開發都必須更新 `YANXI_EDIT_LOG.md`，每一項修改都要記錄：修改檔案、修改類型（新增／修改／停用）、原始內容、新內容、修改原因及影響範圍。
6. **組員的程式碼**：從組員版本移植的程式碼保留原作者標記（例如 `new add by youzi` … `new add by youzi end`），不可改標為 `edit by yanxi`。整合時需要修改組員程式碼的地方，原作者標記不動，原文保留為註解，只有修改後的那幾行標記 `edit by yanxi`。無法確認作者的程式碼不要猜測，記錄在 `YANXI_EDIT_LOG.md`。<!-- edit by yanxi - 新增（v58 整合） -->

註解格式請依檔案類型選擇，避免語法錯誤或巢狀註解：

| 檔案類型 | 註解格式 |
| :--- | :--- |
| JavaScript | `//` 或 `/* */` |
| CSS | `/* */` |
| HTML／Markdown | `<!-- -->` |
| Python | `#` |
| SQL | `--` |
