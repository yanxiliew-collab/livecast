# LiveCast

即時直播互動平台（FastAPI + WebSocket + WebRTC），支援多房直播、連麥（Co-host）、即時彈幕與動態禮物特效。

## 專案結構

```text
livecast/
├── main.py                  # FastAPI 後端與 WebSocket 訊令伺服器
├── index.html               # 直播間主頁面
├── lobby.html               # 直播大廳頁面
├── requirements.txt         # Python 套件依賴
├── setup-livecast-turn.sh   # TURN 伺服器安裝與設定腳本（部署參考用）
├── DEPLOY_TURN_v12.txt      # TURN 部署紀錄
└── static/                  # 前端靜態資源（JS / CSS / 禮物 WebP 動畫圖檔）
```

## 本機開發與啟動方式

1. **建立並啟動虛擬環境**
   ```bash
   python3 -m venv venv
   source venv/bin/activate        # macOS / Linux
   # venv\Scripts\activate       # Windows
   ```

2. **安裝依賴套件**
   ```bash
   pip install -r requirements.txt
   ```

3. **啟動開發伺服器（建議每人本機測試使用不同 Port，避免衝突）**
   ```bash
   uvicorn main:app --reload --port 8000
   ```
   啟動後開啟瀏覽器前往 `http://127.0.0.1:8000` 即可測試（首次啟動會自動建立本機 `livecast.db`）。

## 團隊協作規範（Git Branch 流程）

* `main`：保持可穩定運行的版本（Final Demo 基準線），請勿直接 push 未測試程式碼。
* 開發新功能請從 `main` 開立獨立分支：
  * `feat/gift`：新增禮物特效（修改 `static/gift-effects-v2.*`、`index.html` 等）
  * `feat/ui`：前端介面調整（修改 `lobby.html`、`static/themes.*` 等）
  * `test/stress`：多裝置壓力測試腳本
* 功能確認無誤後，發起 Pull Request 合併回 `main`。

## 正式機（VM）注意事項

* 更新正式機前務必先備份 `~/livecast`。
* **嚴禁修改** `/etc/nginx/` 與 `coturn` 設定檔，也**不要執行 `reboot`**，以免破壞 HTTPS 憑證與跨網段 WebRTC 連線。
