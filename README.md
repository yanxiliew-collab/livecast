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
└── static/                  # 前端靜態資源（JS / CSS / 禮物 WebP 動畫圖檔）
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

| 頁面 / 用途 | 現行載入檔案（請修改這些） |
| :--- | :--- |
| **共用（大廳 + 直播間）** | `static/i18n.js`、`static/themes.js`、`static/themes.css`、`static/ui-refinement-v46.css` |
| **直播間（`index.html`）** | `static/gift-effects-v2.js`、`static/gift-effects-v2.css`、`static/independent-media-v43.js`、`static/art-v30/*`、`static/art-v31/*` |
| **直播大廳（`lobby.html`）** | `static/change-password-v38.js`、`static/lobby-settings-v54.js` |
| **直播間 AR 互動特效（v57，edit by yanxi 新增）** | `static/interactive-effects.js`、`static/interactive-effects.css` |

<!-- edit by yanxi - 新增：AR 互動特效模組說明 -->
> **AR 互動特效（v57）**：灌酒／捏捏頭／臉部塗鴉／Emoji 攻擊。觀眾端事件經 WebSocket `interactive_effect` 送到伺服器驗證後只轉給主播，主播端在既有 `drawCameraFrame`（`independent-media-v43.js`）內合成到 `localOutputCanvas`，再經 WebRTC 送給所有觀眾。修改紀錄見 `YANXI_EDIT_LOG.md`。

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
3. **避免 Merge Conflict**：`index.html` 與 `lobby.html` 檔案較大，同時開發前請先與組員協調各自修改的區塊或優先將新邏輯抽離至 `static/` 獨立 JS/CSS 檔案。
