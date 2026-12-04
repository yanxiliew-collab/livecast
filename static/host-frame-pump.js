/* edit by yanxi - 新增（v57.3 遮擋修復）：主播端「影格驅動」合成排程（LiveCastFramePump）
 *
 * 問題：主播視窗被另一個全螢幕視窗完全蓋住時，Chrome（Windows Native Window Occlusion）會把頁面設為 hidden：
 *   - requestAnimationFrame 完全停止（實測 0 FPS），主執行緒計時器降到約 1 秒一次；
 *   - 既有 drawCameraFrame 只靠 requestAnimationFrame 驅動，所以 localOutputCanvas 停止更新，
 *     既有設計因此在 hidden 時改送原始攝影機畫面，AR 特效與濾鏡全部消失。
 * 實測（Chrome 158，被遮住的主播視窗）：攝影機 MediaStreamTrackProcessor 仍穩定 24 FPS、<video> 影格與攝影機同步、
 *   Face Mesh 推論 24 次/秒、captureStream(0)+requestFrame() 輸出 23.9 FPS（captureStream(24) 只有 17.8 FPS）。
 *
 * 做法（不建立新的攝影機串流、不建立第二個繪製迴圈）：
 *   1) 以攝影機軌道的複本建立 MediaStreamTrackProcessor，每收到一個攝影機影格就觸發一次既有 drawCameraFrame
 *      （取代 requestAnimationFrame；支援時 rAF 不再驅動合成）。影格本身只用來計時與記錄時間戳記，立即 close() 釋放。
 *   2) 背壓：maxBufferSize = 1，主執行緒忙碌時瀏覽器只保留最新一格（舊影格自動丟棄，不會無限累積）；
 *      依目標 24 FPS 以相位累加器挑選影格（30 FPS 攝影機 → 穩定 24 FPS 合成）。
 *   3) 輸出仍是同一個 localOutputCanvas：改用 captureStream(0)，每合成一格呼叫 requestFrame()，
 *      讓 WebRTC 拿到的影格與合成影格一一對應（被遮住時也一樣）。
 *   4) 看門狗：合成中斷超過 1.5 秒（例如瀏覽器連攝影機影格都暫停）時通知既有流程改送原始攝影機並結束互動，
 *      恢復合成後自動切回合成畫面；狀態寫入開發模式診斷。
 *   不支援 MediaStreamTrackProcessor 的瀏覽器（Firefox、Safari 一般頁面）維持原本行為：requestAnimationFrame + captureStream(24)，
 *   頁面隱藏時仍改送原始攝影機（平台限制，見 README）。
 *   網址加 ?ixpump=0 可停用本模組（A/B 測試用）。
 */
(() => {
    'use strict';
    const TARGET_FPS = 24, STALL_MS = 1500, START_GRACE_MS = 4000, HORIZON_MS = 3000;
    const now = () => performance.now();
    const disabled = (() => { try { return new URLSearchParams(location.search).get('ixpump') === '0'; } catch (_) { return false; } })();
    const prune = arr => { const t = now() - HORIZON_MS; while (arr.length && arr[0] < t) arr.shift(); };
    const perSec = arr => { prune(arr); return +(arr.length / (HORIZON_MS / 1000)).toFixed(1); };

    const Pump = {
        epoch: 0, active: false, onDemandOutput: false, outputTrack: null,
        startedAt: 0, lastComposedAt: 0, lastFrameAt: 0, lastFrameTs: null, stalled: false,
        acc: 0, prevAt: 0, prevTs: null, frameIntervalUs: 0,
        inTimes: [], composeTimes: [], outTimes: [], dropped: 0, skippedForRate: 0, stalls: 0, errors: 0,
        listeners: { stall: [], recover: [] }, track: null, reader: null, watchdog: 0,

        supported() {
            return !disabled && typeof MediaStreamTrackProcessor === 'function' && typeof VideoFrame === 'function'
                && typeof HTMLCanvasElement !== 'undefined' && typeof HTMLCanvasElement.prototype.captureStream === 'function'
                && typeof CanvasCaptureMediaStreamTrack !== 'undefined' && 'requestFrame' in CanvasCaptureMediaStreamTrack.prototype;
        },
        on(event, fn) { if (this.listeners[event]) this.listeners[event].push(fn); },
        emit(event) { for (const fn of this.listeners[event] || []) { try { fn(); } catch (error) { console.error('[LiveCastFramePump]', error); } } },

        // 合成輸出：支援影格驅動時用 captureStream(0) + requestFrame()（每個合成影格送出一格）；否則維持原本 captureStream(24)
        createOutputStream(canvas) {
            this.onDemandOutput = this.supported();
            const stream = canvas.captureStream(this.onDemandOutput ? 0 : 24);
            this.outputTrack = stream.getVideoTracks()[0] || null;
            return stream;
        },

        // 以攝影機影格驅動 onFrame(now, meta)；回傳 false 代表不支援（呼叫端改用 requestAnimationFrame）
        start(cameraTrack, onFrame) {
            this.stop();
            if (!this.supported() || !cameraTrack || cameraTrack.readyState !== 'live') return false;
            let reader, track;
            try {
                track = cameraTrack.clone(); // 只為了讀取影格時間；停止複本不影響原攝影機
                reader = new MediaStreamTrackProcessor({ track, maxBufferSize: 1 }).readable.getReader();
            } catch (error) {
                try { track && track.stop(); } catch (_) {}
                console.warn('[LiveCastFramePump] MediaStreamTrackProcessor unavailable, using requestAnimationFrame', error);
                return false;
            }
            const epoch = ++this.epoch;
            Object.assign(this, { track, reader, active: true, startedAt: now(), lastComposedAt: 0, lastFrameAt: 0, lastCheckAt: 0, stalled: false, acc: 0, prevAt: 0, prevTs: null, frameIntervalUs: 0 });
            (async () => {
                try {
                    while (epoch === this.epoch) {
                        const { value: frame, done } = await reader.read();
                        if (done || epoch !== this.epoch) { if (frame) frame.close(); break; }
                        const t = now(), ts = frame.timestamp;
                        frame.close(); // 影格內容由既有 <video>（實測與此影格同步）提供；這裡只用時間資訊
                        this.noteInput(t, ts);
                        if (!this.admit(t)) { this.skippedForRate++; continue; }
                        try { onFrame(t, { cameraTimestampUs: ts, receivedAt: t }); }
                        catch (error) { if (++this.errors < 4) console.error('[LiveCastFramePump] frame handler error', error); }
                    }
                } catch (error) {
                    if (epoch === this.epoch) console.warn('[LiveCastFramePump] camera frame reader stopped', error);
                }
                if (epoch === this.epoch) { this.active = false; }
            })();
            clearInterval(this.watchdog);
            this.watchdog = setInterval(() => this.checkStall(), 500);
            return true;
        },
        stop() {
            this.epoch++;
            this.active = false; this.stalled = false;
            clearInterval(this.watchdog); this.watchdog = 0;
            try { this.reader && this.reader.cancel(); } catch (_) {}
            try { this.track && this.track.stop(); } catch (_) {}
            this.reader = null; this.track = null;
        },
        noteInput(t, ts) {
            this.inTimes.push(t); prune(this.inTimes); this.lastFrameAt = t;
            if (this.prevTs != null && ts > this.prevTs) {
                const d = ts - this.prevTs;
                this.frameIntervalUs = this.frameIntervalUs ? this.frameIntervalUs * 0.9 + Math.min(d, 200000) * 0.1 : d;
                if (this.frameIntervalUs && d > this.frameIntervalUs * 1.6) this.dropped += Math.round(d / this.frameIntervalUs) - 1; // 攝影機影格被略過（主執行緒忙碌時瀏覽器只保留最新一格）
            }
            this.prevTs = ts; this.lastFrameTs = ts;
        },
        // 相位累加器：輸入 30 FPS 時穩定挑出 24 FPS；輸入 ≤24 FPS 時每格都合成
        admit(t) {
            const period = 1000 / TARGET_FPS;
            this.acc = Math.min(this.acc + (this.prevAt ? t - this.prevAt : period), period * 2);
            this.prevAt = t;
            if (this.acc < period - 7) return false;
            this.acc -= period; if (this.acc < 0) this.acc = 0;
            return true;
        },
        // drawCameraFrame 合成完一格後呼叫：請 captureStream 送出這一格
        composed(t) {
            this.lastComposedAt = t; this.composeTimes.push(t); prune(this.composeTimes);
            if (this.onDemandOutput && this.outputTrack && this.outputTrack.readyState === 'live') {
                try { this.outputTrack.requestFrame(); this.outTimes.push(t); prune(this.outTimes); } catch (_) {}
            }
            if (this.stalled) { this.stalled = false; this.emit('recover'); }
        },
        // 合成是否仍在運作（背景／被遮住時，決定送合成畫面還是原始攝影機）
        //   以看門狗判定的狀態為準（主執行緒剛結束長時間佔用時，不會因為「上一格很久以前」就誤判）。
        isCompositing() { return this.active && !this.stalled; },
        checkStall() {
            if (!this.active) return;
            const t = now(), tickGap = this.lastCheckAt ? t - this.lastCheckAt : 0;
            this.lastCheckAt = t;
            // 主執行緒剛被長時間佔用（例如第一次載入臉部／人體模型）時，看門狗自己也被延後；
            // 這不是瀏覽器暫停影格，下一個攝影機影格就會恢復合成，因此本輪不判定中斷（實測：模型載入約 4 秒的停頓曾被誤判）。
            if (tickGap > 1600) return;
            const stalled = this.lastComposedAt ? t - this.lastComposedAt >= STALL_MS : t - this.startedAt >= START_GRACE_MS;
            if (stalled && !this.stalled) { this.stalled = true; this.stalls++; this.emit('stall'); }
        },
        stats() {
            const t = now();
            return {
                supported: this.supported(), disabledByUrl: disabled, mode: this.active ? 'frame-driven (MediaStreamTrackProcessor)' : 'requestAnimationFrame',
                active: this.active, compositing: this.isCompositing(), stalled: this.stalled, stalls: this.stalls,
                outputMode: this.onDemandOutput ? 'captureStream(0)+requestFrame' : 'captureStream(24)',
                cameraInputFPS: perSec(this.inTimes), composeFPS: perSec(this.composeTimes), outputFrameFPS: this.onDemandOutput ? perSec(this.outTimes) : null,
                droppedCameraFrames: this.dropped, skippedForRate: this.skippedForRate,
                lastCameraFrameAgeMs: this.lastFrameAt ? Math.round(t - this.lastFrameAt) : null, lastCameraTimestampUs: this.lastFrameTs,
                lastComposeAgeMs: this.lastComposedAt ? Math.round(t - this.lastComposedAt) : null
            };
        }
    };
    window.LiveCastFramePump = Pump;
})();
