/* ==========================================================================
 * static/interactive-effects.js
 * edit by yanxi - 新增：LiveCast v57 互動式 AR 特效引擎
 *
 * 四種互動特效：灌酒 pour／捏捏頭 headpat／臉部塗鴉 doodle／Emoji 砸主播 emoji
 *
 * 資料流（多人直播同步）：
 *   觀眾 Pointer Events → 正規化座標（主播畫布座標系）→ WebSocket `interactive_effect`
 *   → main.py 驗證（白名單／座標／封包大小／登入／頻率／session）→ 只轉送給主播
 *   → 主播端 composeHostFrame() 在既有 drawCameraFrame 內合成到 localOutputCanvas
 *   → localOutputCanvas.captureStream(24) → WebRTC → 所有觀眾看到同一個畫面
 *
 * 設計原則：
 *   - 不建立攝影機串流、不建立 Video、不建立第二個攝影機繪製 requestAnimationFrame 迴圈。
 *   - Face Mesh 沿用 index.html 既有實例；本模組只提供「是否需要追蹤」與節流間隔。
 *   - Pose Landmarker（人體 landmarks + 人物分割遮罩）只有在灌酒／Emoji 攻擊需要時才載入與推論，
 *     推論用獨立的 setTimeout 排程，與畫面繪製分開。
 *   - 頭部變形只在頭部橢圓內（WebGL mesh warp，無 WebGL 時退回 Canvas 2D 三角形 mesh）。
 *   - Emoji 撞擊只晃動人物圖層（人物分割遮罩 + 背景補洞），絕不位移整個 video 或整個畫面。
 * ========================================================================== */
(() => {
    'use strict';
    if (window.LiveCastInteractive) return;

    // ------------------------------------------------------------------
    // edit by yanxi - 新增：互動特效常數與白名單（需與 main.py 伺服器端白名單一致）
    // ------------------------------------------------------------------
    const EFFECT_TYPES = ['pour', 'headpat', 'doodle', 'emoji'];
    const PHASES = ['start', 'update', 'end'];
    const DOODLE_COLORS = { red: '#ef4444', blue: '#2563eb', black: '#111827', pink: '#ec4899' };
    const EMOJIS = { tomato: '🍅', egg: '🥚', poop: '💩', clown: '🤡', fish: '🐟', banana: '🍌', ice: '🧊', heart: '💖' };
    const EMOJI_NAMES = { tomato: '番茄', egg: '雞蛋', poop: '大便', clown: '小丑', fish: '魚', banana: '香蕉', ice: '冰塊', heart: '愛心' };
    const EFFECT_LABELS = { pour: '灌酒', headpat: '捏捏頭', doodle: '臉部塗鴉', emoji: 'Emoji 攻擊' };
    const EFFECT_ICONS = { pour: '🍾', headpat: '🖐️', doodle: '✍️', emoji: '🍅' };
    const EFFECT_HINTS = {
        pour: '按住主播畫面倒酒，拖曳可改變落點',
        headpat: '按住主播頭部，手掌會摸摸頭',
        doodle: '在主播臉上按住拖曳即可畫畫',
        emoji: '選擇 Emoji，點擊主播畫面丟出去'
    };
    const EFFECT_ACTIVE_HINTS = {
        pour: '倒酒中…放開即停止',
        headpat: '摸頭中…放開手掌就會離開',
        doodle: '繪製中…',
        emoji: '瞄準中…放開即丟出'
    };
    const SESSION_ID_RE = /^[A-Za-z0-9_-]{6,40}$/;
    const CFG = {
        sendIntervalMs: 66,        // 按住期間 update 上限約 15 Hz
        doodleBatchMs: 50,         // 塗鴉點批次上限約 20 Hz
        doodleMaxBatch: 16,        // 每個封包最多 16 個點（伺服器同步限制）
        heartbeatMs: 250,          // 按住不動時的心跳 update，避免主播端逾時
        maxSessionMs: 20000,       // 觀眾端單次按住上限
        hostIdleTimeoutMs: 1500,   // 主播端：超過此時間沒收到封包，視為已放開（漏收 end 的保護）
        hostMaxSessionMs: 22000,   // 主播端：單一 session 硬上限
        faceHoldMs: 1200,          // 臉部短暫遺失時保留上一個追蹤狀態的時間
        doodleLifetimeMs: 90000,   // 塗鴉預設保留 90 秒
        doodleMaxStrokes: 120,
        doodleMaxPoints: 600,
        maxPour: 3, maxHeadpat: 3, maxDoodle: 6, maxEmojiAim: 6, maxProjectiles: 12,
        maxParticles: 480, maxDecals: 40,
        faceDemandMs: 8000,        // 收到互動後維持 Face Mesh 追蹤的時間（讓下一次互動立即可用）
        bodyDemandMs: 9000         // 收到灌酒／Emoji 後維持人體追蹤的時間
    };
    const IS_MOBILE = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '')
        || !!(navigator.userAgentData && navigator.userAgentData.mobile)
        || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent || ''));
    const TAU = Math.PI * 2;
    // edit by yanxi - 新增：MediaPipe Tasks Vision（Pose Landmarker）版本固定，避免 CDN 版本漂移
    const TASKS_VERSION = '0.10.14';
    const TASKS_BASE = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${TASKS_VERSION}`;
    const POSE_MODEL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';

    // ------------------------------------------------------------------
    // edit by yanxi - 新增：共用工具函式
    // ------------------------------------------------------------------
    const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
    const lerp = (a, b, t) => a + (b - a) * t;
    const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
    const rand = (a, b) => a + Math.random() * (b - a);
    const nowMs = () => performance.now();
    // edit by yanxi - 新增（v57.3 遮擋修復）：主播端是否由攝影機影格驅動合成（static/host-frame-pump.js）。
    //   為 true 時，即使頁面 hidden（視窗被遮住／在背景）也持續合成並送出合成畫面。
    const backgroundCompositing = () => !!(window.LiveCastFramePump && window.LiveCastFramePump.isCompositing());
    const isUnit = v => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 1;
    const round4 = v => Math.round(clamp(v, 0, 1) * 10000) / 10000;
    const easeOut = t => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
    function makeCanvas(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }
    function ensureSize(c, w, h) { w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h)); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } return c; }
    function makeSessionId() {
        const bytes = new Uint8Array(12);
        (window.crypto || {}).getRandomValues ? crypto.getRandomValues(bytes) : bytes.forEach((_, i) => { bytes[i] = Math.random() * 256; });
        return Array.from(bytes, b => 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_-'[b & 63]).join('');
    }
    function applyMatrix(m, x, y) { return m ? { x: m.a * x + m.c * y + m.e, y: m.b * x + m.d * y + m.f } : { x, y }; }
    function addRoundRect(p, x, y, w, h, r) { // p 可以是 CanvasRenderingContext2D 或 Path2D
        r = Math.min(r, w / 2, h / 2);
        p.moveTo(x + r, y); p.lineTo(x + w - r, y); p.quadraticCurveTo(x + w, y, x + w, y + r);
        p.lineTo(x + w, y + h - r); p.quadraticCurveTo(x + w, y + h, x + w - r, y + h); p.lineTo(x + r, y + h);
        p.quadraticCurveTo(x, y + h, x, y + h - r); p.lineTo(x, y + r); p.quadraticCurveTo(x, y, x + r, y); p.closePath();
    }
    function roundRectPath(ctx, x, y, w, h, r) { ctx.beginPath(); addRoundRect(ctx, x, y, w, h, r); }

    // ------------------------------------------------------------------
    // edit by yanxi - 新增：外部依賴注入（由 index.html 呼叫 LiveCastInteractive.init 提供）
    // ------------------------------------------------------------------
    const noop = () => {};
    let deps = {
        getSocket: () => null, getUserName: () => '', getRole: () => null, getHostUsername: () => '',
        isRoomReady: () => false, canInteract: () => false, getHostMedia: () => null,
        getLocalVideo: () => null, getFaceResults: () => null, ensureFaceMesh: () => false,
        isHostStreaming: () => false, toast: noop, closeGiftMenu: noop,
        giftMenu: null, videoContainer: null, actionsBar: null
    };

    // ==================================================================
    // 1. 臉部追蹤層（沿用既有 Face Mesh 結果：時間平滑、插值、短暫遺失容錯）
    // ==================================================================
    const N_LM = 468;
    // edit by yanxi - 新增：臉部幾何（頭頂、頭部橢圓、嘴巴、臉頰、頭部座標系）
    function faceGeom(L, w, h) {
        const px = i => L[i * 3] * w, py = i => L[i * 3 + 1] * h;
        const topX = px(10), topY = py(10), chinX = px(152), chinY = py(152);
        const faceW = Math.hypot(px(454) - px(234), py(454) - py(234)) || 1;
        let ux = topX - chinX, uy = topY - chinY;
        const faceH = Math.hypot(ux, uy) || 1; ux /= faceH; uy /= faceH;
        const rx = -uy, ry = ux; // 頭部「右」方向 = 上方向旋轉 +90°（螢幕座標）
        const skullX = topX + ux * faceH * 0.36, skullY = topY + uy * faceH * 0.36;
        return {
            faceW, faceH, up: { x: ux, y: uy }, right: { x: rx, y: ry }, angle: Math.atan2(ry, rx),
            top: { x: topX, y: topY }, chin: { x: chinX, y: chinY }, skull: { x: skullX, y: skullY },
            center: { x: (skullX + chinX) / 2, y: (skullY + chinY) / 2 },
            headRx: faceW * 0.6, headRy: Math.hypot(skullX - chinX, skullY - chinY) / 2,
            mouth: { x: (px(13) + px(14)) / 2, y: (py(13) + py(14)) / 2 },
            mouthW: Math.hypot(px(291) - px(61), py(291) - py(61)),
            mouthL: { x: px(61), y: py(61) }, mouthR: { x: px(291), y: py(291) },
            cheekL: { x: px(50), y: py(50) }, cheekR: { x: px(280), y: py(280) }
        };
    }
    function headLocal(x, y, g) {
        const ox = x - g.center.x, oy = y - g.center.y;
        const lx = (ox * g.right.x + oy * g.right.y) / g.headRx;
        const ly = -(ox * g.up.x + oy * g.up.y) / g.headRy;
        return { lx, ly, rho: Math.sqrt(lx * lx + ly * ly) };
    }
    function headPoint(g, lx, ly) {
        return { x: g.center.x + g.right.x * lx * g.headRx - g.up.x * ly * g.headRy, y: g.center.y + g.right.y * lx * g.headRx - g.up.y * ly * g.headRy };
    }

    // edit by yanxi - 新增：Face 追蹤狀態（EMA 平滑 + 每幀插值 + 遺失保留）
    const Face = {
        seen: null, target: null, display: null, lastSeen: -1e9, geom: null, conf: 0,
        sentAt: 0, latency: 70,
        ingest(now) {
            const res = deps.getFaceResults();
            if (!res || res === this.seen) return;
            this.seen = res;
            if (this.sentAt) { this.latency = lerp(this.latency, clamp(now - this.sentAt, 10, 600), 0.25); this.sentAt = 0; }
            const lms = res.multiFaceLandmarks && res.multiFaceLandmarks[0];
            if (!lms || lms.length < N_LM) return; // 沒臉：保留上一個狀態，交給信心度衰減
            if (!this.target) {
                this.target = new Float32Array(N_LM * 3);
                for (let i = 0; i < N_LM; i++) { const p = lms[i]; this.target[i * 3] = p.x; this.target[i * 3 + 1] = p.y; this.target[i * 3 + 2] = p.z || 0; }
                this.display = Float32Array.from(this.target); this.lastSeen = now; return;
            }
            const t = this.target;
            const fw = Math.hypot(t[454 * 3] - t[234 * 3], t[454 * 3 + 1] - t[234 * 3 + 1]) || 0.1;
            const speed = Math.hypot(lms[1].x - t[3], lms[1].y - t[4]) / fw;
            const reacquired = now - this.lastSeen > 400;
            // 動得快 → 少平滑（低延遲）；靜止 → 多平滑（低抖動）
            const a = reacquired ? 1 : clamp(0.5 + speed * 4, 0.5, 1);
            for (let i = 0; i < N_LM; i++) {
                const p = lms[i], k = i * 3;
                t[k] += (p.x - t[k]) * a; t[k + 1] += (p.y - t[k + 1]) * a; t[k + 2] += ((p.z || 0) - t[k + 2]) * a;
            }
            if (reacquired) this.display.set(t); // 臉重新出現：直接跳到新位置，不從舊位置滑過來
            this.lastSeen = now;
        },
        frame(now, w, h, dt) {
            this.ingest(now);
            if (!this.target) { this.geom = null; this.conf = 0; return; }
            const age = now - this.lastSeen;
            this.conf = age < 250 ? 1 : clamp(1 - (age - 250) / (CFG.faceHoldMs - 250), 0, 1);
            if (this.conf <= 0) { this.geom = null; return; }
            const k = dt > 0 ? 1 - Math.exp(-dt / 0.04) : 0; // 位置插值：在偵測之間平順補間
            const d = this.display, t = this.target;
            for (let i = 0; i < d.length; i++) d[i] += (t[i] - d[i]) * k;
            this.geom = faceGeom(d, w, h);
        },
        px(i, w, h) { return { x: this.display[i * 3] * w, y: this.display[i * 3 + 1] * h }; },
        reset() { this.seen = null; this.target = null; this.display = null; this.lastSeen = -1e9; this.geom = null; this.conf = 0; this.sentAt = 0; }
    };

    // edit by yanxi - 新增：Delaunay 三角化（Bowyer–Watson），用於臉部塗鴉的 barycentric 錨點
    function delaunay(xs, ys, n) {
        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        for (let i = 0; i < n; i++) { minX = Math.min(minX, xs[i]); maxX = Math.max(maxX, xs[i]); minY = Math.min(minY, ys[i]); maxY = Math.max(maxY, ys[i]); }
        const dm = Math.max(maxX - minX, maxY - minY, 1) * 20, mx = (minX + maxX) / 2, my = (minY + maxY) / 2;
        const X = new Float64Array(n + 3), Y = new Float64Array(n + 3);
        for (let i = 0; i < n; i++) { X[i] = xs[i]; Y[i] = ys[i]; }
        X[n] = mx - dm; Y[n] = my - dm; X[n + 1] = mx; Y[n + 1] = my + dm; X[n + 2] = mx + dm; Y[n + 2] = my - dm;
        const tri = (a, b, c) => {
            const ax = X[a], ay = Y[a], bx = X[b], by = Y[b], cx = X[c], cy = Y[c];
            const d = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by));
            if (Math.abs(d) < 1e-12) return { a, b, c, cx: 0, cy: 0, r2: Infinity };
            const a2 = ax * ax + ay * ay, b2 = bx * bx + by * by, c2 = cx * cx + cy * cy;
            const ux = (a2 * (by - cy) + b2 * (cy - ay) + c2 * (ay - by)) / d;
            const uy = (a2 * (cx - bx) + b2 * (ax - cx) + c2 * (bx - ax)) / d;
            return { a, b, c, cx: ux, cy: uy, r2: (ax - ux) * (ax - ux) + (ay - uy) * (ay - uy) };
        };
        let tris = [tri(n, n + 1, n + 2)];
        const edges = new Map();
        const addEdge = (u, v) => { const key = u < v ? u * 8192 + v : v * 8192 + u; const e = edges.get(key); if (e) e.dup = true; else edges.set(key, { u, v, dup: false }); };
        for (let i = 0; i < n; i++) {
            const x = X[i], y = Y[i]; const keep = []; edges.clear();
            for (const t of tris) {
                const dx = x - t.cx, dy = y - t.cy;
                if (dx * dx + dy * dy <= t.r2) { addEdge(t.a, t.b); addEdge(t.b, t.c); addEdge(t.c, t.a); } else keep.push(t);
            }
            for (const e of edges.values()) if (!e.dup) keep.push(tri(e.u, e.v, i));
            tris = keep;
        }
        const out = [];
        for (const t of tris) {
            if (t.a >= n || t.b >= n || t.c >= n) continue;
            const area = (X[t.b] - X[t.a]) * (Y[t.c] - Y[t.a]) - (X[t.c] - X[t.a]) * (Y[t.b] - Y[t.a]);
            if (Math.abs(area) > 1e-6) out.push(t.a, t.b, t.c);
        }
        return Int32Array.from(out);
    }
    function baryOf(ax, ay, bx, by, cx, cy, px, py) {
        const v0x = bx - ax, v0y = by - ay, v1x = cx - ax, v1y = cy - ay, v2x = px - ax, v2y = py - ay;
        const den = v0x * v1y - v1x * v0y;
        if (Math.abs(den) < 1e-9) return null;
        const v = (v2x * v1y - v1x * v2y) / den, u = (v0x * v2y - v2x * v0y) / den;
        return [1 - v - u, v, u, den];
    }
    const Tri = {
        idx: null, at: -1e9, w: 0, h: 0,
        get(now, w, h) {
            if (!Face.display) return null;
            if (!this.idx || now - this.at > 1500 || w !== this.w || h !== this.h) {
                const xs = new Float64Array(N_LM), ys = new Float64Array(N_LM), d = Face.display;
                for (let i = 0; i < N_LM; i++) { xs[i] = d[i * 3] * w; ys[i] = d[i * 3 + 1] * h; }
                this.idx = delaunay(xs, ys, N_LM); this.at = now; this.w = w; this.h = h;
            }
            return this.idx;
        }
    };
    // edit by yanxi - 新增：把畫面座標轉成「臉部局部座標」（三角形索引 + 重心座標）
    // edit by yanxi - 原始程式碼（修改前，保留備查）
    // function faceAnchor(x, y, w, h, now) {
    //     const g = Face.geom, d = Face.display;
    // edit by yanxi - 修改後的程式碼（v57.2 同步修復）：可傳入歷史影格的 landmarks（D），
    //   以「觀眾當時看到的那一格」計算重心座標；之後一律用目前 landmarks 還原（resolveFaceAnchor）
    function faceAnchor(x, y, w, h, now, D) {
        const d = D || Face.display, g = D ? faceGeom(D, w, h) : Face.geom;
        if (!g || !d || headLocal(x, y, g).rho > 1.12) return null;
        const tri = Tri.get(now, w, h);
        if (tri) {
            for (let t = 0; t < tri.length; t += 3) {
                const i = tri[t], j = tri[t + 1], k = tri[t + 2];
                const b = baryOf(d[i * 3] * w, d[i * 3 + 1] * h, d[j * 3] * w, d[j * 3 + 1] * h, d[k * 3] * w, d[k * 3 + 1] * h, x, y);
                if (b && b[0] >= -1e-4 && b[1] >= -1e-4 && b[2] >= -1e-4) return { i, j, k, a: b[0], b: b[1], c: b[2], s: Math.sign(b[3]) };
            }
        }
        // mesh 外（額頭以上、頭髮、耳側）：用大型穩定三角形外插，避免小三角形外插抖動
        // edit by yanxi - 原始程式碼（修改前，保留備查）
        // const l = Face.px(234, w, h), r = Face.px(454, w, h);
        // edit by yanxi - 修改後的程式碼（v57.2）：改用同一組 landmarks（d），歷史影格時才正確
        const P = n => ({ x: d[n * 3] * w, y: d[n * 3 + 1] * h });
        const l = P(234), r = P(454);
        const above = ((r.x - l.x) * (y - l.y) - (r.y - l.y) * (x - l.x)) * ((r.x - l.x) * (g.top.y - l.y) - (r.y - l.y) * (g.top.x - l.x)) > 0;
        const [i, j, k] = above ? [10, 234, 454] : [152, 234, 454];
        // edit by yanxi - 原始程式碼（修改前，保留備查）
        // const P = n => Face.px(n, w, h); const A = P(i), B = P(j), C = P(k);
        // edit by yanxi - 修改後的程式碼（v57.2）：P 已在上方以 d 定義
        const A = P(i), B = P(j), C = P(k);
        const b = baryOf(A.x, A.y, B.x, B.y, C.x, C.y, x, y);
        return b ? { i, j, k, a: b[0], b: b[1], c: b[2], s: 0 } : null;
    }
    function resolveFaceAnchor(f, w, h) {
        const d = Face.display; if (!d) return null;
        const x = (f.a * d[f.i * 3] + f.b * d[f.j * 3] + f.c * d[f.k * 3]) * w;
        const y = (f.a * d[f.i * 3 + 1] + f.b * d[f.j * 3 + 1] + f.c * d[f.k * 3 + 1]) * h;
        let visible = true;
        if (f.s) { // 背面剔除：三角形翻面（轉頭到背面）時隱藏
            const ax = d[f.i * 3] * w, ay = d[f.i * 3 + 1] * h;
            const area = (d[f.j * 3] * w - ax) * (d[f.k * 3 + 1] * h - ay) - (d[f.k * 3] * w - ax) * (d[f.j * 3 + 1] * h - ay);
            visible = Math.sign(area) === f.s;
        }
        return { x, y, visible };
    }

    // ==================================================================
    // 2. 人體追蹤層（MediaPipe Pose Landmarker：人體 landmarks + 人物分割遮罩）
    //    只在需要時載入／推論；推論與畫面繪製分開排程；裝置效能不足時自動降頻。
    // ==================================================================
    // edit by yanxi - 新增：背景補洞板（人物晃動時露出的背景用此補上）
    const Plate = {
        canvas: null, ctx: null, bg: null, bgCtx: null, pyr: [], valid: false, updatedAt: -1e9,
        setup() {
            if (this.canvas) return;
            this.canvas = makeCanvas(4, 4); this.ctx = this.canvas.getContext('2d');
            this.bg = makeCanvas(4, 4); this.bgCtx = this.bg.getContext('2d');
        },
        update(src, w, h, dilatedMask, now) {
            if (!src || !w || !h || !dilatedMask) return;
            this.setup();
            if (this.canvas.width !== Math.round(w) || this.canvas.height !== Math.round(h)) { ensureSize(this.canvas, w, h); this.valid = false; }
            if (now - this.updatedAt > 5000) this.valid = false; // 太久沒更新的背景不可信，重新建立
            ensureSize(this.bg, w, h);
            const b = this.bgCtx;
            b.globalCompositeOperation = 'copy'; b.drawImage(src, 0, 0, w, h);
            b.globalCompositeOperation = 'destination-out'; b.drawImage(dilatedMask, 0, 0, w, h); // 挖掉人物（含邊緣）
            b.globalCompositeOperation = 'source-over';
            if (!this.valid) { this.inpaint(w, h); this.valid = true; }
            else this.ctx.drawImage(this.bg, 0, 0); // 只用最新看得到的背景覆蓋
            this.updatedAt = now;
        },
        // push-pull 金字塔補洞：從粗到細覆蓋，被人物擋住、從未看過的背景以周圍顏色平滑填補
        inpaint(w, h) {
            const levels = []; let src = this.bg, lw = this.bg.width, lh = this.bg.height, i = 0;
            while (lw > 2 && i < 10) {
                lw = Math.max(1, Math.floor(lw / 2)); lh = Math.max(1, Math.floor(lh / 2));
                if (!this.pyr[i]) { const c = makeCanvas(lw, lh); this.pyr[i] = { c, x: c.getContext('2d') }; }
                const lv = this.pyr[i]; ensureSize(lv.c, lw, lh); lv.x.clearRect(0, 0, lw, lh); lv.x.drawImage(src, 0, 0, lw, lh);
                levels.push(lv.c); src = lv.c; i++;
            }
            const c = this.ctx; c.clearRect(0, 0, w, h);
            for (let l = levels.length - 1; l >= 0; l--) { const reps = l === levels.length - 1 ? 8 : 3; for (let r = 0; r < reps; r++) c.drawImage(levels[l], 0, 0, w, h); }
            c.drawImage(this.bg, 0, 0);
        },
        reset() { this.valid = false; this.updatedAt = -1e9; }
    };

    // edit by yanxi - 新增：效能降級用的「估計人物遮罩」（Pose 無法載入時，以臉部幾何推估頭＋頸＋軀幹）
    function estTorsoPoly(g, h) {
        const cx = g.chin.x, cy = g.chin.y, fw = g.faceW, fh = g.faceH;
        return [
            [cx - fw * 0.3, cy - fh * 0.05], [cx - fw * 0.34, cy + fh * 0.38], [cx - fw * 1.25, cy + fh * 0.62],
            [cx - fw * 1.45, cy + fh * 0.98], [cx - fw * 1.55, h + 20], [cx + fw * 1.55, h + 20],
            [cx + fw * 1.45, cy + fh * 0.98], [cx + fw * 1.25, cy + fh * 0.62], [cx + fw * 0.34, cy + fh * 0.38], [cx + fw * 0.3, cy - fh * 0.05]
        ];
    }
    function pointInPoly(x, y, poly) {
        let inside = false;
        for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
            const xi = poly[i][0], yi = poly[i][1], xj = poly[j][0], yj = poly[j][1];
            if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) inside = !inside;
        }
        return inside;
    }
    function estimatedPersonAt(x, y, g, h) { return headLocal(x, y, g).rho <= 1.05 || pointInPoly(x, y, estTorsoPoly(g, h)); }
    const Est = {
        tiny: null, tctx: null, canvas: null, ctx: null, dil: null, dctx: null, builtAt: -1,
        build(g, w, h, now) {
            if (this.builtAt === now) return;
            if (!this.canvas) {
                this.tiny = makeCanvas(64, 36); this.tctx = this.tiny.getContext('2d');
                this.canvas = makeCanvas(160, 90); this.ctx = this.canvas.getContext('2d');
                this.dil = makeCanvas(160, 90); this.dctx = this.dil.getContext('2d');
            }
            const tw = 64, th = Math.max(8, Math.round(64 * h / w)), sw = 160, sh = Math.max(16, Math.round(160 * h / w));
            ensureSize(this.tiny, tw, th); ensureSize(this.canvas, sw, sh); ensureSize(this.dil, sw, sh);
            const t = this.tctx, s = tw / w;
            t.clearRect(0, 0, tw, th); t.fillStyle = '#fff'; t.save(); t.scale(s, s);
            t.beginPath(); t.ellipse(g.center.x, g.center.y, g.headRx * 1.05, g.headRy * 1.06, g.angle, 0, TAU); t.fill();
            t.beginPath(); estTorsoPoly(g, h).forEach(([px, py], i) => i ? t.lineTo(px, py) : t.moveTo(px, py)); t.closePath(); t.fill(); t.restore();
            const c = this.ctx; c.clearRect(0, 0, sw, sh); c.drawImage(this.tiny, 0, 0, sw, sh); // 放大＝羽化邊緣
            const d = this.dctx; d.clearRect(0, 0, sw, sh);
            for (const [ox, oy] of [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3], [2, 2], [-2, 2], [2, -2], [-2, -2]]) d.drawImage(this.canvas, ox, oy);
            this.builtAt = now;
        }
    };

    const Body = {
        state: 'idle', landmarker: null, demandUntil: 0, timer: 0, lastTs: 0, avgCost: 30, interval: 100, errors: 0, failReason: '',
        infer: null, ictx: null, mask: null, mctx: null, mimg: null, maskData: null, maskW: 0, maskH: 0, maskAt: -1e9,
        dil: null, dctx: null, pose: null, poseAt: -1e9,
        wanted(now) { return now < this.demandUntil && deps.getRole() === 'host' && deps.isHostStreaming(); },
        demand(now, ms) {
            this.demandUntil = Math.max(this.demandUntil, now + ms);
            if (this.state === 'idle') this.load();
            if (!this.timer && this.state !== 'failed') this.timer = setTimeout(() => this.tick(), 30);
        },
        // edit by yanxi - 新增：動態載入 MediaPipe Tasks Vision Pose Landmarker（GPU 失敗自動改用 CPU）
        async load() {
            this.state = 'loading';
            try {
                const vision = await import(`${TASKS_BASE}/vision_bundle.mjs`);
                const fileset = await vision.FilesetResolver.forVisionTasks(`${TASKS_BASE}/wasm`);
                const opts = delegate => ({
                    baseOptions: { modelAssetPath: POSE_MODEL, delegate }, runningMode: 'VIDEO', numPoses: 1,
                    outputSegmentationMasks: true, minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5
                });
                // edit by yanxi - 原始程式碼（修改前，保留備查）
                // try { this.landmarker = await vision.PoseLandmarker.createFromOptions(fileset, opts('GPU')); }
                // catch (gpuError) { console.warn('[LiveCastInteractive] Pose GPU delegate unavailable, using CPU', gpuError); this.landmarker = await vision.PoseLandmarker.createFromOptions(fileset, opts('CPU')); }
                // edit by yanxi - 修改後的程式碼（v57.2 同步修復）：既有 Face Mesh（舊版 solutions）會定義全域 Emscripten `Module`，
                //   若 Face Mesh 先啟動（例如主播先開帽子濾鏡、觀眾先用臉部塗鴉），Tasks Vision 的 WASM 載入器會誤用它而中止，
                //   人體分割就會失效。做法：先正常預先下載 WASM 與模型；實際建立模型的短暫期間暫停 Face Mesh 推論並隱藏該全域，完成後還原。
                await Promise.all([`${TASKS_BASE}/wasm/vision_wasm_internal.js`, `${TASKS_BASE}/wasm/vision_wasm_internal.wasm`, POSE_MODEL]
                    .map(url => fetch(url, { cache: 'force-cache', mode: 'cors' }).then(r => r.arrayBuffer()).catch(() => null)));
                const restore = await isolateLegacyModule();
                try {
                    try { this.landmarker = await vision.PoseLandmarker.createFromOptions(fileset, opts('GPU')); }
                    catch (gpuError) { console.warn('[LiveCastInteractive] Pose GPU delegate unavailable, using CPU', gpuError); this.landmarker = await vision.PoseLandmarker.createFromOptions(fileset, opts('CPU')); }
                } finally { restore(); }
                this.state = 'ready';
            } catch (error) {
                this.state = 'failed'; this.failReason = String(error && error.message || error);
                console.warn('[LiveCastInteractive] Pose Landmarker unavailable; falling back to face-based person estimate.', error);
            }
        },
        tick() {
            this.timer = 0;
            const now = nowMs();
            if (!this.wanted(now) || this.state === 'failed') return; // 不需要特效時，不執行額外模型
            // edit by yanxi - 新增（v57.3 遮擋修復）：記錄本次執行時間，供合成影格驅動的 kick() 判斷是否該推論
            this.lastRunAt = now;
            const video = deps.getLocalVideo();
            // edit by yanxi - 原始程式碼（v57.3 修改前，保留備查）：頁面 hidden（含視窗被遮住）就不推論人體分割
            // if (this.state === 'ready' && video && video.readyState >= 2 && video.videoWidth && !document.hidden) {
            // edit by yanxi - 修改後的程式碼（v57.3 遮擋修復）：主播影格驅動合成仍在運作時（被遮住／背景），人體分割照常推論
            if (this.state === 'ready' && video && video.readyState >= 2 && video.videoWidth && (!document.hidden || backgroundCompositing())) {
                if (!this.infer) {
                    this.infer = makeCanvas(256, 144); this.ictx = this.infer.getContext('2d');
                    this.mask = makeCanvas(256, 144); this.mctx = this.mask.getContext('2d');
                    this.dil = makeCanvas(256, 144); this.dctx = this.dil.getContext('2d');
                }
                const iw = 256, ih = Math.max(32, Math.round(256 * video.videoHeight / video.videoWidth));
                ensureSize(this.infer, iw, ih); this.ictx.drawImage(video, 0, 0, iw, ih);
                const t0 = nowMs();
                try {
                    const ts = Math.max(this.lastTs + 1, Math.round(t0)); this.lastTs = ts;
                    const result = this.landmarker.detectForVideo(this.infer, ts);
                    this.onResult(result, iw, ih, nowMs(), video);
                    if (result && result.segmentationMasks) result.segmentationMasks.forEach(m => { try { m.close(); } catch (_) {} });
                    this.errors = 0;
                } catch (error) {
                    if (++this.errors > 5) { this.state = 'failed'; this.failReason = String(error && error.message || error); console.warn('[LiveCastInteractive] Pose inference disabled', error); }
                }
                this.avgCost = lerp(this.avgCost, nowMs() - t0, 0.2);
                // 推論頻率依實測成本自動調整；手機最低 ~7 Hz
                this.interval = clamp(this.avgCost * 4, IS_MOBILE ? 140 : 90, 260);
            }
            this.timer = setTimeout(() => this.tick(), this.interval);
        },
        // edit by yanxi - 新增（v57.3 遮擋修復）：由主播合成影格推動人體分割推論。
        //   頁面 hidden 時瀏覽器把 setTimeout 降到約 1 秒一次，人體分割遮罩會過期；合成影格驅動時改由每一格檢查是否到了推論間隔。
        //   只在已排程（timer 存在）且到期時提前執行，不會與 setTimeout 重複推論。
        kick(now) {
            if (!this.timer || this.state !== 'ready' || !backgroundCompositing()) return;
            if (now - (this.lastRunAt || 0) < this.interval) return;
            clearTimeout(this.timer); this.tick();
        },
        onResult(result, iw, ih, now, video) {
            const lms = result && result.landmarks && result.landmarks[0];
            if (lms && lms.length >= 33) {
                if (!this.pose || now - this.poseAt > 800) this.pose = lms.map(p => ({ x: p.x, y: p.y, v: p.visibility == null ? 1 : p.visibility }));
                else lms.forEach((p, i) => { const q = this.pose[i]; q.x += (p.x - q.x) * 0.6; q.y += (p.y - q.y) * 0.6; q.v = p.visibility == null ? 1 : p.visibility; });
                this.poseAt = now;
            }
            const m = result && result.segmentationMasks && result.segmentationMasks[0];
            if (!m) return;
            const arr = m.getAsFloat32Array();
            const mw = m.width || iw, mh = m.height || ih;
            if (!arr || arr.length < mw * mh) return;
            ensureSize(this.mask, mw, mh); ensureSize(this.dil, mw, mh);
            if (!this.mimg || this.mimg.width !== mw || this.mimg.height !== mh) this.mimg = this.mctx.createImageData(mw, mh);
            if (!this.maskData || this.maskData.length !== mw * mh) this.maskData = new Float32Array(mw * mh);
            this.maskData.set(arr.subarray ? arr.subarray(0, mw * mh) : arr.slice(0, mw * mh));
            const px = this.mimg.data;
            for (let i = 0, n = mw * mh; i < n; i++) { const a = arr[i]; px[i * 4] = 255; px[i * 4 + 1] = 255; px[i * 4 + 2] = 255; px[i * 4 + 3] = a > 0.12 ? Math.min(255, a * 300) : 0; }
            this.mctx.putImageData(this.mimg, 0, 0);
            const d = this.dctx; d.clearRect(0, 0, mw, mh);
            for (const [ox, oy] of [[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2], [2, 2], [-2, 2], [2, -2], [-2, -2]]) d.drawImage(this.mask, ox, oy);
            this.maskW = mw; this.maskH = mh; this.maskAt = now;
            if (Host.w && video) Plate.update(video, Host.w, Host.h, this.dil, now);
        },
        maskFresh(now) { return !!this.maskData && now - this.maskAt < 600; },
        // 人物遮罩：優先使用分割模型；否則以臉部幾何估計（降級）；都沒有就回傳 null（不晃動）
        personMask(now, w, h, g) {
            if (this.maskFresh(now)) return { canvas: this.mask, dilated: this.dil, source: 'segmentation' };
            if (g && Face.conf > 0.3) { Est.build(g, w, h, now); return { canvas: Est.canvas, dilated: Est.dil, source: 'estimate' }; }
            return null;
        },
        isPerson(x, y, w, h, now, g) {
            if (this.maskFresh(now)) {
                const mx = clamp(Math.floor(x / w * this.maskW), 0, this.maskW - 1), my = clamp(Math.floor(y / h * this.maskH), 0, this.maskH - 1);
                return this.maskData[my * this.maskW + mx] > 0.45;
            }
            if (g && Face.conf > 0.3) return estimatedPersonAt(x, y, g, h);
            return null; // 不知道人在哪裡 → 不猜
        },
        torso(now, w, h) {
            const P = this.pose;
            if (!P || now - this.poseAt > 700 || P[11].v < 0.5 || P[12].v < 0.5) return null;
            const lx = P[11].x * w, ly = P[11].y * h, rx = P[12].x * w, ry = P[12].y * h;
            const width = Math.hypot(lx - rx, ly - ry); if (width < 8) return null;
            const ex = (lx - rx) / width, ey = (ly - ry) / width;
            let hipX = (lx + rx) / 2;
            if (P[23].v > 0.4 && P[24].v > 0.4) hipX = (P[23].x + P[24].x) / 2 * w;
            return { ox: (lx + rx) / 2, oy: (ly + ry) / 2, ex, ey, nx: -ey, ny: ex, width, hipX };
        },
        reset() { clearTimeout(this.timer); this.timer = 0; this.demandUntil = 0; this.maskAt = -1e9; this.maskData = null; this.pose = null; this.poseAt = -1e9; }
    };

    // ==================================================================
    // 3. 錨點：讓污漬、酒漬、泡泡跟著臉（重心座標）或身體（肩膀座標系）移動
    // ==================================================================
    function refScale(w) { return Face.geom ? Face.geom.faceW : w * 0.18; }
    function makeAnchor(x, y, now, w, h) {
        const g = Face.geom, a = { last: { x, y }, ref: refScale(w) };
        if (g && Face.conf > 0.3 && headLocal(x, y, g).rho < 1.05) {
            const fa = faceAnchor(x, y, w, h, now);
            if (fa) { a.kind = 'face'; a.face = fa; return a; }
        }
        if (Body.isPerson(x, y, w, h, now, g)) {
            a.kind = 'body';
            const t = Body.torso(now, w, h);
            if (t) a.torso = { u: ((x - t.ox) * t.ex + (y - t.oy) * t.ey) / t.width, v: ((x - t.ox) * t.nx + (y - t.oy) * t.ny) / t.width, s: t.width };
            if (g) a.chin = { u: (x - g.chin.x) / g.faceW, v: (y - g.chin.y) / g.faceW, s: g.faceW };
            return a;
        }
        a.kind = 'screen'; a.sx = x / w; a.sy = y / h; return a;
    }
    function resolveAnchor(a, now, w, h) {
        let p = null, scale = 1, visible = true;
        if (a.kind === 'face') {
            if (Face.geom) { const r = resolveFaceAnchor(a.face, w, h); if (r) { p = r; visible = r.visible; scale = Face.geom.faceW / a.ref; } }
        } else if (a.kind === 'body') {
            const t = a.torso && Body.torso(now, w, h);
            if (t) { p = { x: t.ox + (t.ex * a.torso.u + t.nx * a.torso.v) * t.width, y: t.oy + (t.ey * a.torso.u + t.ny * a.torso.v) * t.width }; scale = t.width / a.torso.s; }
            else if (a.chin && Face.geom) { const g = Face.geom; p = { x: g.chin.x + a.chin.u * g.faceW, y: g.chin.y + a.chin.v * g.faceW }; scale = g.faceW / a.chin.s; }
        } else if (a.kind === 'screen') p = { x: a.sx * w, y: a.sy * h };
        if (p) { a.last = { x: p.x, y: p.y }; a.lastScale = scale; } else { p = a.last; scale = a.lastScale || 1; }
        return { x: p.x, y: p.y, scale: clamp(scale, 0.3, 3), visible };
    }

    // ==================================================================
    // 4. 頭部局部形變（捏捏頭）：只作用在頭部橢圓內，權重在橢圓外與下巴以下為 0
    // ==================================================================
    // edit by yanxi - 新增：squash & stretch 彈簧（欠阻尼 → 放開時果凍回彈）
    const Squash = {
        s: 0, v: 0, target: 0, contact: 0,
        get active() { return Math.abs(this.s) > 0.004 || Math.abs(this.v) > 0.03 || this.target > 0; },
        step(dt) {
            let t = dt;
            while (t > 1e-6) { const st = Math.min(t, 1 / 120); const a = -240 * (this.s - this.target) - 9 * this.v; this.v += a * st; this.s += this.v * st; t -= st; }
            if (!this.target && Math.abs(this.s) < 0.004 && Math.abs(this.v) < 0.03) { this.s = 0; this.v = 0; }
        },
        build(g, w, h) {
            if (!g || !this.active || Face.conf < 0.2) return null;
            const s = clamp(this.s, -0.7, 1.0) * Face.conf;
            const p = {
                cx: g.center.x, cy: g.center.y, rx: g.headRx, ry: g.headRy,
                ux: g.right.x, uy: g.right.y, dx: -g.up.x, dy: -g.up.y,
                sx: 1 + 0.09 * s, sy: 1 - 0.14 * s, dent: 0.08 * Math.max(0, s), cxl: this.contact, chin: g.chin
            };
            const R = 1.62, Rx = g.headRx * R, Ry = g.headRy * R, c = Math.cos(g.angle), sn = Math.sin(g.angle);
            const hx = Math.sqrt(Rx * Rx * c * c + Ry * Ry * sn * sn), hy = Math.sqrt(Rx * Rx * sn * sn + Ry * Ry * c * c);
            const bx = Math.max(0, Math.floor(p.cx - hx)), by = Math.max(0, Math.floor(p.cy - hy));
            const bx2 = Math.min(w, Math.ceil(p.cx + hx)), by2 = Math.min(h, Math.ceil(p.cy + hy));
            p.bx = bx; p.by = by; p.bw = bx2 - bx; p.bh = by2 - by;
            return p.bw > 6 && p.bh > 6 ? p : null;
        },
        reset() { this.s = 0; this.v = 0; this.target = 0; this.contact = 0; }
    };
    // 前向映射：原始像素位置 → 形變後位置（同一個函式用於影像 mesh、塗鴉、手掌，確保完全貼合）
    function warpPoint(p, x, y, out) {
        out = out || {};
        if (!p) { out.x = x; out.y = y; return out; }
        const ox = x - p.cx, oy = y - p.cy;
        const lx = (ox * p.ux + oy * p.uy) / p.rx, ly = (ox * p.dx + oy * p.dy) / p.ry;
        const rho = Math.sqrt(lx * lx + ly * ly);
        let wgt = 1 - smoothstep(0.95, 1.6, rho);   // 頭部外權重衰減到 0
        wgt *= 1 - smoothstep(1.0, 1.24, ly);       // 下巴以下（脖子、身體）完全不變形
        if (wgt <= 0) { out.x = x; out.y = y; return out; }
        const nlx = lx * p.sx;                       // 臉頰橫向擠壓鼓起
        let nly = 1 + (ly - 1) * p.sy;               // 以下巴為錨點垂直壓扁
        const gx = (lx - p.cxl) / 0.5, gy = (ly + 1) / 0.65;
        nly += p.dent * Math.exp(-(gx * gx + gy * gy)); // 手掌接觸點的凹陷
        const dlx = (nlx - lx) * wgt, dly = (nly - ly) * wgt;
        out.x = x + p.ux * dlx * p.rx + p.dx * dly * p.ry;
        out.y = y + p.uy * dlx * p.rx + p.dy * dly * p.ry;
        return out;
    }
    // 給既有 AR 濾鏡（帽子／貓耳）用的近似仿射：讓配件跟著頭一起被壓扁
    function squashAffine(ctx, p) {
        const ux = p.ux, uy = p.uy, dx = p.dx, dy = p.dy, sx = p.sx, sy = p.sy;
        const a = ux * sx * ux + dx * sy * dx, c = ux * sx * uy + dx * sy * dy, b = uy * sx * ux + dy * sy * dx, d = uy * sx * uy + dy * sy * dy;
        const e = p.chin.x - (a * p.chin.x + c * p.chin.y), f = p.chin.y - (b * p.chin.x + d * p.chin.y);
        ctx.transform(a, b, c, d, e, f);
    }

    // edit by yanxi - 新增：局部影像形變（WebGL mesh warp；無 WebGL 時退回 Canvas 2D 三角形 mesh）
    const Warp = {
        ok: null, gl: null, canvas: null, N: 24, pos: null, posBuf: null, tex: null, idxCount: 0,
        scratch: null, sctx: null, tmp: { x: 0, y: 0 },
        init() {
            if (this.ok !== null) return this.ok;
            this.scratch = makeCanvas(4, 4); this.sctx = this.scratch.getContext('2d');
            try {
                const c = makeCanvas(4, 4);
                const gl = c.getContext('webgl', { alpha: true, premultipliedAlpha: false, preserveDrawingBuffer: true, antialias: false, depth: false, stencil: false });
                if (!gl) throw new Error('WebGL unavailable');
                const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
                const prog = gl.createProgram();
                gl.attachShader(prog, sh(gl.VERTEX_SHADER, 'attribute vec2 aPos;attribute vec2 aUv;varying vec2 vUv;void main(){vUv=aUv;gl_Position=vec4(aPos,0.0,1.0);}'));
                gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, 'precision mediump float;varying vec2 vUv;uniform sampler2D uTex;void main(){gl_FragColor=texture2D(uTex,vUv);}'));
                gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
                gl.useProgram(prog);
                const N = this.N, V = (N + 1) * (N + 1);
                const uv = new Float32Array(V * 2); this.pos = new Float32Array(V * 2);
                for (let j = 0, k = 0; j <= N; j++) for (let i = 0; i <= N; i++, k += 2) { uv[k] = i / N; uv[k + 1] = j / N; }
                const idx = new Uint16Array(N * N * 6);
                for (let j = 0, k = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + 1, c2 = a + N + 1, d = c2 + 1; idx.set([a, b, c2, b, d, c2], k); k += 6; }
                this.idxCount = idx.length;
                const uvBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf); gl.bufferData(gl.ARRAY_BUFFER, uv, gl.STATIC_DRAW);
                const aUv = gl.getAttribLocation(prog, 'aUv'); gl.enableVertexAttribArray(aUv); gl.vertexAttribPointer(aUv, 2, gl.FLOAT, false, 0, 0);
                this.posBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.posBuf); gl.bufferData(gl.ARRAY_BUFFER, this.pos, gl.DYNAMIC_DRAW);
                const aPos = gl.getAttribLocation(prog, 'aPos'); gl.enableVertexAttribArray(aPos); gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
                const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
                this.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.tex);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
                gl.uniform1i(gl.getUniformLocation(prog, 'uTex'), 0);
                c.addEventListener('webglcontextlost', e => { e.preventDefault(); this.ok = false; });
                this.gl = gl; this.canvas = c; this.ok = true;
            } catch (error) {
                console.warn('[LiveCastInteractive] WebGL warp unavailable, using Canvas 2D mesh', error);
                this.ok = false;
            }
            return this.ok;
        },
        // person = { mask, dilated, w, h }：有人物分割遮罩與背景補洞板時，只形變人物像素，
        // 頭部壓扁後露出的區域用背景板補上 → 背景完全不動；沒有遮罩時退回整區 mesh warp。
        apply(ctx, src, p, person) {
            this.init();
            const { bx, by, bw, bh } = p;
            ensureSize(this.scratch, bw, bh);
            const sx = this.sctx;
            sx.globalCompositeOperation = 'copy';
            sx.drawImage(src, bx, by, bw, bh, 0, 0, bw, bh); // 只複製頭部區域，不上傳整個畫面
            if (person) {
                const kx = person.mask.width / person.w, ky = person.mask.height / person.h;
                sx.globalCompositeOperation = 'destination-in';
                sx.drawImage(person.mask, bx * kx, by * ky, bw * kx, bh * ky, 0, 0, bw, bh);
                if (!this.fill) { this.fill = makeCanvas(bw, bh); this.fctx = this.fill.getContext('2d'); }
                ensureSize(this.fill, bw, bh);
                const f = this.fctx;
                f.globalCompositeOperation = 'copy'; f.drawImage(Plate.canvas, bx, by, bw, bh, 0, 0, bw, bh);
                f.globalCompositeOperation = 'destination-in'; f.drawImage(person.dilated, bx * kx, by * ky, bw * kx, bh * ky, 0, 0, bw, bh);
                f.globalCompositeOperation = 'source-over';
                ctx.drawImage(this.fill, bx, by); // 先把原本的頭換成背景
            }
            sx.globalCompositeOperation = 'source-over';
            if (this.ok) this.applyGL(ctx, p); else this.apply2D(ctx, p, !!person);
        },
        applyGL(ctx, p) {
            const gl = this.gl, { bx, by, bw, bh } = p, N = this.N, t = this.tmp;
            ensureSize(this.canvas, bw, bh); gl.viewport(0, 0, bw, bh);
            gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.scratch);
            for (let j = 0, k = 0; j <= N; j++) for (let i = 0; i <= N; i++, k += 2) {
                warpPoint(p, bx + bw * i / N, by + bh * j / N, t);
                this.pos[k] = (t.x - bx) / bw * 2 - 1; this.pos[k + 1] = 1 - (t.y - by) / bh * 2;
            }
            gl.bindBuffer(gl.ARRAY_BUFFER, this.posBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.pos);
            gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
            gl.drawElements(gl.TRIANGLES, this.idxCount, gl.UNSIGNED_SHORT, 0);
            ctx.drawImage(this.canvas, bx, by);
        },
        apply2D(ctx, p, personOnly) {
            const { bx, by, bw, bh } = p, N = 10, src = [], dst = [], t = this.tmp;
            for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
                const x = bw * i / N, y = bh * j / N; src.push(x, y); warpPoint(p, bx + x, by + y, t); dst.push(t.x - bx, t.y - by);
            }
            ctx.save(); ctx.translate(bx, by);
            ctx.beginPath(); ctx.rect(0, 0, bw, bh); ctx.clip();
            if (!personOnly) ctx.drawImage(this.scratch, 0, 0); // 底圖，避免三角形接縫透出（人物模式下底圖已是背景板）
            for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
                const a = (j * (N + 1) + i) * 2, b = a + 2, c = a + (N + 1) * 2, d = c + 2;
                drawTri(ctx, this.scratch, dst[a], dst[a + 1], dst[b], dst[b + 1], dst[c], dst[c + 1], src[a], src[a + 1], src[b], src[b + 1], src[c], src[c + 1]);
                drawTri(ctx, this.scratch, dst[b], dst[b + 1], dst[d], dst[d + 1], dst[c], dst[c + 1], src[b], src[b + 1], src[d], src[d + 1], src[c], src[c + 1]);
            }
            ctx.restore();
        }
    };
    function drawTri(ctx, img, x0, y0, x1, y1, x2, y2, u0, v0, u1, v1, u2, v2) {
        const den = u0 * (v1 - v2) + u1 * (v2 - v0) + u2 * (v0 - v1); if (!den) return;
        const cx = (x0 + x1 + x2) / 3, cy = (y0 + y1 + y2) / 3, e = 1.03;
        ctx.save(); ctx.beginPath();
        ctx.moveTo(cx + (x0 - cx) * e, cy + (y0 - cy) * e); ctx.lineTo(cx + (x1 - cx) * e, cy + (y1 - cy) * e); ctx.lineTo(cx + (x2 - cx) * e, cy + (y2 - cy) * e);
        ctx.closePath(); ctx.clip();
        const a = (x0 * (v1 - v2) + x1 * (v2 - v0) + x2 * (v0 - v1)) / den, b = (y0 * (v1 - v2) + y1 * (v2 - v0) + y2 * (v0 - v1)) / den;
        const c = (x0 * (u2 - u1) + x1 * (u0 - u2) + x2 * (u1 - u0)) / den, d = (y0 * (u2 - u1) + y1 * (u0 - u2) + y2 * (u1 - u0)) / den;
        const ee = (x0 * (u1 * v2 - u2 * v1) + x1 * (u2 * v0 - u0 * v2) + x2 * (u0 * v1 - u1 * v0)) / den;
        const f = (y0 * (u1 * v2 - u2 * v1) + y1 * (u2 * v0 - u0 * v2) + y2 * (u0 * v1 - u1 * v0)) / den;
        ctx.transform(a, b, c, d, ee, f); ctx.drawImage(img, 0, 0); ctx.restore();
    }

    // ==================================================================
    // 5. 人物晃動（Emoji 砸主播）：只移動人物圖層，背景以補洞板填回，背景完全不動
    // ==================================================================
    // edit by yanxi - 新增：人物晃動彈簧（0.3～0.5 秒內回到原位）
    const Shake = {
        x: 0, y: 0, r: 0, q: 0, vx: 0, vy: 0, vr: 0, vq: 0, pivotX: 0,
        get active() { return Math.abs(this.x) + Math.abs(this.y) > 0.3 || Math.abs(this.r) > 0.002 || Math.abs(this.vx) + Math.abs(this.vy) > 4 || Math.abs(this.vr) > 0.03 || Math.abs(this.q) > 0.01; },
        impulse(dirX, power, w) {
            const sc = w / 960, sgn = dirX >= 0 ? 1 : -1;
            this.vx += sgn * power * 1000 * sc; this.vy += power * 170 * sc; this.vr += sgn * power * 2.4; this.vq += power * 7;
        },
        step(dt) {
            let t = dt;
            while (t > 1e-6) {
                const s = Math.min(t, 1 / 120), K = 400, C = 17;
                this.vx += (-K * this.x - C * this.vx) * s; this.x += this.vx * s;
                this.vy += (-K * this.y - C * this.vy) * s; this.y += this.vy * s;
                this.vr += (-K * this.r - C * this.vr) * s; this.r += this.vr * s;
                this.vq += (-K * this.q - C * this.vq) * s; this.q += this.vq * s;
                t -= s;
            }
            if (!this.active) { this.x = this.y = this.r = this.q = this.vx = this.vy = this.vr = this.vq = 0; }
        },
        matrix(pivotX, pivotY) {
            const m = new DOMMatrix();
            m.translateSelf(this.x + pivotX, this.y + pivotY);
            m.rotateSelf(this.r * 180 / Math.PI);
            m.scaleSelf(1 + 0.05 * this.q, 1 - 0.06 * this.q);
            m.translateSelf(-pivotX, -pivotY);
            return m;
        },
        reset() { this.x = this.y = this.r = this.q = this.vx = this.vy = this.vr = this.vq = 0; }
    };
    const Layers = { person: null, pctx: null, hole: null, hctx: null, decal: null, dctx: null };
    function layer(name, w, h) {
        if (!Layers[name]) { Layers[name] = makeCanvas(w, h); Layers[name.charAt(0) + 'ctx'] = Layers[name].getContext('2d'); }
        ensureSize(Layers[name], w, h); return Layers[name];
    }
    function applyPersonShake(ctx, canvas, video, w, h, now, g) {
        const mask = Body.personMask(now, w, h, g);
        if (!mask) return null; // 不知道人物在哪裡時不晃動，絕不退化成整個畫面晃動
        if (!Plate.valid || mask.source === 'estimate' && now - Plate.updatedAt > 400) Plate.update(video, w, h, mask.dilated, now);
        const P = layer('person', w, h), pc = Layers.pctx;
        pc.globalCompositeOperation = 'copy'; pc.drawImage(canvas, 0, 0);
        pc.globalCompositeOperation = 'destination-in'; pc.drawImage(mask.canvas, 0, 0, w, h);
        pc.globalCompositeOperation = 'source-over';
        const H = layer('hole', w, h), hc = Layers.hctx;
        hc.globalCompositeOperation = 'copy'; hc.drawImage(Plate.canvas, 0, 0);
        hc.globalCompositeOperation = 'destination-in'; hc.drawImage(mask.dilated, 0, 0, w, h);
        hc.globalCompositeOperation = 'source-over';
        ctx.drawImage(H, 0, 0); // 先用背景補洞（人物原位置換成背景）
        const t = Body.torso(now, w, h);
        const pivotX = t ? t.hipX : g ? g.chin.x : w / 2;
        const T = Shake.matrix(pivotX, h);
        ctx.save(); ctx.transform(T.a, T.b, T.c, T.d, T.e, T.f); ctx.drawImage(P, 0, 0); ctx.restore(); // 只畫被位移的人物
        return T;
    }

    // ==================================================================
    // 6. 粒子、污漬、精靈圖（共用）
    // ==================================================================
    const sprites = {};
    const emojiCache = new Map();
    function emojiSprite(key) {
        if (emojiCache.has(key)) return emojiCache.get(key);
        const c = makeCanvas(128, 128), x = c.getContext('2d');
        x.textAlign = 'center'; x.textBaseline = 'middle';
        x.font = '100px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji","Segoe UI Symbol",sans-serif';
        x.fillText(EMOJIS[key] || '❓', 64, 70);
        emojiCache.set(key, c); return c;
    }
    // edit by yanxi - 新增：香檳酒瓶（向量繪製，瓶口在 (48,0)）
    function bottleSprite() {
        if (sprites.bottle) return sprites.bottle;
        const c = makeCanvas(96, 300), x = c.getContext('2d');
        const body = new Path2D();
        body.moveTo(36, 8); body.lineTo(36, 92); body.bezierCurveTo(36, 118, 12, 122, 12, 150); body.lineTo(12, 276);
        body.quadraticCurveTo(12, 294, 30, 294); body.lineTo(66, 294); body.quadraticCurveTo(84, 294, 84, 276); body.lineTo(84, 150);
        body.bezierCurveTo(84, 122, 60, 118, 60, 92); body.lineTo(60, 8); body.closePath();
        const g = x.createLinearGradient(12, 0, 84, 0); g.addColorStop(0, '#0b3d24'); g.addColorStop(0.35, '#22915a'); g.addColorStop(0.62, '#126a3e'); g.addColorStop(1, '#072a19');
        x.fillStyle = g; x.fill(body); x.lineWidth = 3; x.strokeStyle = '#04200f'; x.stroke(body);
        const foil = x.createLinearGradient(32, 0, 64, 0); foil.addColorStop(0, '#a36f12'); foil.addColorStop(0.45, '#ffe08a'); foil.addColorStop(1, '#b8860b');
        x.fillStyle = foil; roundRectPath(x, 33, 0, 30, 74, 7); x.fill(); x.strokeStyle = '#7a5208'; x.lineWidth = 2; x.stroke();
        x.strokeStyle = 'rgba(122,82,8,.6)'; x.beginPath(); x.moveTo(36, 30); x.lineTo(60, 34); x.moveTo(36, 52); x.lineTo(60, 48); x.stroke();
        x.fillStyle = '#fbf3dc'; roundRectPath(x, 18, 170, 60, 72, 9); x.fill(); x.strokeStyle = '#c9a24a'; x.lineWidth = 2.5; x.stroke();
        x.fillStyle = '#c8102e'; x.beginPath(); x.arc(48, 192, 10, 0, TAU); x.fill();
        x.fillStyle = '#c9a24a'; x.fillRect(26, 214, 44, 4); x.fillRect(32, 224, 32, 3);
        x.fillStyle = 'rgba(255,255,255,.24)'; roundRectPath(x, 20, 150, 8, 118, 4); x.fill();
        x.fillStyle = '#3b2a0a'; x.beginPath(); x.ellipse(48, 3, 11, 3, 0, 0, TAU); x.fill();
        return (sprites.bottle = c);
    }
    // edit by yanxi - 新增：卡通 emoji 手掌（掌心向下、手指朝左、袖口在右；接觸點在 (132,146)）
    function handSprite() {
        if (sprites.hand) return sprites.hand;
        const c = makeCanvas(260, 190), x = c.getContext('2d');
        x.lineJoin = 'round'; x.lineCap = 'round';
        const skin = '#FFCC4D', line = '#A86412';
        const finger = (y, len, hgt) => { const p = new Path2D(), r = hgt / 2, x0 = 120 - len; p.moveTo(130, y - r); p.lineTo(x0 + r, y - r); p.arc(x0 + r, y, r, -Math.PI / 2, Math.PI / 2, true); p.lineTo(130, y + r); p.closePath(); return p; };
        const paint = (p, fill) => { x.fillStyle = fill; x.fill(p); x.lineWidth = 5; x.strokeStyle = line; x.stroke(p); };
        const cuff = new Path2D(); cuff.moveTo(208, 40); cuff.lineTo(246, 34); cuff.lineTo(252, 140); cuff.lineTo(212, 146); cuff.closePath();
        paint(cuff, '#93C5FD'); x.strokeStyle = '#1E40AF'; x.lineWidth = 3; x.beginPath(); x.moveTo(214, 64); x.lineTo(248, 60); x.moveTo(216, 120); x.lineTo(250, 116); x.stroke();
        [[134, 80, 24], [112, 100, 25], [88, 104, 26], [64, 92, 25]].forEach(([y, len, hgt]) => paint(finger(y, len, hgt), skin));
        const palm = new Path2D(); addRoundRect(palm, 100, 44, 118, 104, 42);
        paint(palm, skin);
        x.fillStyle = 'rgba(255,255,255,.35)'; x.beginPath(); x.ellipse(170, 70, 22, 10, -0.3, 0, TAU); x.fill();
        x.fillStyle = 'rgba(244,114,182,.45)'; x.beginPath(); x.ellipse(176, 116, 14, 8, 0, 0, TAU); x.fill();
        x.strokeStyle = '#D69E2E'; x.lineWidth = 3; x.beginPath(); x.moveTo(104, 77); x.lineTo(124, 77); x.moveTo(100, 100); x.lineTo(122, 100); x.moveTo(100, 123); x.lineTo(120, 123); x.stroke();
        const thumb = new Path2D(); thumb.moveTo(150, 128); thumb.quadraticCurveTo(140, 172, 104, 170); thumb.quadraticCurveTo(86, 168, 92, 154); thumb.quadraticCurveTo(116, 150, 126, 126); thumb.closePath();
        paint(thumb, skin);
        return (sprites.hand = c);
    }
    function sparkle(ctx, x, y, r, color, alpha, rot) {
        ctx.save(); ctx.translate(x, y); ctx.rotate(rot || 0); ctx.globalAlpha *= alpha; ctx.fillStyle = color; ctx.beginPath();
        for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, b = a + Math.PI / 4; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); ctx.lineTo(Math.cos(b) * r * 0.28, Math.sin(b) * r * 0.28); }
        ctx.closePath(); ctx.fill(); ctx.restore();
    }
    function heartPath(ctx, s) {
        ctx.beginPath(); ctx.moveTo(0, s * 0.35);
        ctx.bezierCurveTo(-s * 1.1, -s * 0.35, -s * 0.45, -s * 1.05, 0, -s * 0.45);
        ctx.bezierCurveTo(s * 0.45, -s * 1.05, s * 1.1, -s * 0.35, 0, s * 0.35); ctx.closePath();
    }
    function blobShape(n) { return Array.from({ length: n }, () => rand(0.72, 1.18)); }
    function blobPath(ctx, x, y, r, shape, rot) {
        const n = shape.length, pts = [];
        for (let i = 0; i < n; i++) { const a = rot + i / n * TAU; pts.push([x + Math.cos(a) * r * shape[i], y + Math.sin(a) * r * shape[i]]); }
        ctx.beginPath();
        const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
        const m0 = mid(pts[n - 1], pts[0]); ctx.moveTo(m0[0], m0[1]);
        for (let i = 0; i < n; i++) { const m = mid(pts[i], pts[(i + 1) % n]); ctx.quadraticCurveTo(pts[i][0], pts[i][1], m[0], m[1]); }
        ctx.closePath();
    }
    // edit by yanxi - 新增（v57.4 方向修正）：有閱讀方向的圖層（文字、名稱標籤、Emoji、手掌）延後到每格最後繪製。
    //   - WebRTC 輸出（觀眾看到的畫面）：照原本位置、原本方向繪製（等同修改前直接畫在畫布上）。
    //   - 主播自拍預覽（水平鏡像的畫面）：只把「位置」鏡像（座標矩陣左右翻轉），圖案本身在自己的原點再翻轉一次抵銷，
    //     所以文字與 Emoji 永遠是正常方向；旋轉角度也跟著鏡像（跟著鏡像後的頭部傾斜）。
    //   - 附著在臉／身上、沒有閱讀方向的圖層（污漬、酒液、酒瓶、泡泡、塗鴉、頭部變形）不經過這裡，預覽時跟著攝影機畫面一起鏡像。
    //   add() 會記下呼叫當下的座標矩陣與透明度（包含人物晃動矩陣），draw(c, unflip) 在該座標系重畫：
    //   unflip 為 true 時，draw 必須在圖案自身的原點（平移／旋轉之後）呼叫 unflipAt(c, unflip)。
    const Glyphs = {
        list: [],
        add(ctx, draw) { if (this.list.length < 400) this.list.push({ m: ctx.getTransform(), a: ctx.globalAlpha, draw }); },
        flush(ctx, mirrorWidth) {
            const F = mirrorWidth ? new DOMMatrix([-1, 0, 0, 1, mirrorWidth, 0]) : null;
            for (const it of this.list) {
                ctx.save();
                try { ctx.setTransform(F ? F.multiply(it.m) : it.m); ctx.globalAlpha = it.a; it.draw(ctx, !!F); }
                catch (error) { logOnce(error); } finally { ctx.restore(); }
            }
        },
        clear() { this.list.length = 0; }
    };
    function unflipAt(ctx, unflip) { if (unflip) ctx.scale(-1, 1); }

    function drawLabel(ctx, text, x, y, sc) {
        if (!text) return;
        text = String(text).slice(0, 16);
        // edit by yanxi - 原始程式碼（v57.4 修改前，保留備查）：直接畫在目前圖層（自拍鏡像顯示時名稱標籤左右顛倒）
        // ctx.save(); ctx.font = `600 ${Math.round(12 * sc + 2)}px system-ui,-apple-system,"Segoe UI",sans-serif`;
        // const tw = ctx.measureText(text).width, ph = 18 * sc + 4, pw = tw + 14 * sc;
        // ctx.globalAlpha = 0.9; ctx.fillStyle = 'rgba(15,23,42,.78)'; roundRectPath(ctx, x - pw / 2, y - ph / 2, pw, ph, ph / 2); ctx.fill();
        // ctx.globalAlpha = 1; ctx.fillStyle = '#f8fafc'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, x, y + 0.5);
        // ctx.restore();
        // edit by yanxi - 修改後的程式碼（v57.4 方向修正）：同樣的標籤，改由 Glyphs 繪製（以標籤中心為原點）
        Glyphs.add(ctx, (c, unflip) => {
            c.translate(x, y); unflipAt(c, unflip);
            c.font = `600 ${Math.round(12 * sc + 2)}px system-ui,-apple-system,"Segoe UI",sans-serif`;
            const tw = c.measureText(text).width, ph = 18 * sc + 4, pw = tw + 14 * sc;
            c.globalAlpha = 0.9; c.fillStyle = 'rgba(15,23,42,.78)'; roundRectPath(c, -pw / 2, -ph / 2, pw, ph, ph / 2); c.fill();
            c.globalAlpha = 1; c.fillStyle = '#f8fafc'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, 0, 0.5);
        });
    }

    // edit by yanxi - 新增：粒子系統（固定上限、就地壓縮陣列，不在每幀建立 DOM）
    const Particles = {
        list: [],
        add(p) {
            if (this.list.length >= CFG.maxParticles) this.list.splice(0, this.list.length - CFG.maxParticles + 1);
            p.age = 0; p.rot = p.rot || 0; this.list.push(p); return p;
        },
        step(now, dt, w, h, g) {
            const sc = w / 960; let n = 0;
            for (const p of this.list) {
                p.age += dt;
                if (p.age >= p.life || p.y > h + 80 * sc) continue;
                if (p.kind === 'drip') {
                    if (!p.checkAt || now - p.checkAt > 120) { p.checkAt = now; p.onBody = Body.isPerson(p.x, p.y, w, h, now, g) !== false; }
                    if (p.onBody) { p.vy = clamp(p.vy + 60 * sc * dt, 18 * sc, 85 * sc); p.vx = Math.sin(p.age * 3 + p.seed) * 10 * sc; }
                    else { p.vy += 1100 * sc * dt; }
                    if (!p.trail) p.trail = [];
                    if (!p.trailAt || p.age - p.trailAt > 0.05) { p.trailAt = p.age; p.trail.push(p.x, p.y); if (p.trail.length > 16) p.trail.splice(0, 2); }
                } else {
                    p.vx += (p.ax || 0) * dt; p.vy += (p.ay || 0) * dt;
                    if (p.drag) { const f = Math.exp(-p.drag * dt); p.vx *= f; p.vy *= f; }
                }
                p.x += p.vx * dt; p.y += p.vy * dt; p.rot += (p.vr || 0) * dt;
                this.list[n++] = p;
            }
            this.list.length = n;
        },
        draw(ctx, attached, sc) {
            ctx.save();
            try { this.drawList(ctx, attached, sc); } finally { ctx.restore(); }
        },
        drawList(ctx, attached, sc) {
            for (const p of this.list) {
                if (!!p.attached !== attached) continue;
                const t = p.age / p.life, fade = p.fadeIn ? Math.min(1, p.age / p.fadeIn) : 1;
                const alpha = (1 - smoothstep(p.fadeFrom == null ? 0.7 : p.fadeFrom, 1, t)) * fade;
                if (alpha <= 0.01) continue;
                ctx.globalAlpha = alpha;
                switch (p.kind) {
                    case 'drop': {
                        const sp = Math.hypot(p.vx, p.vy), len = p.size * (1 + Math.min(2.2, sp / (420 * sc)));
                        ctx.fillStyle = p.color; ctx.beginPath(); ctx.ellipse(p.x, p.y, len, p.size * 0.78, Math.atan2(p.vy, p.vx), 0, TAU); ctx.fill();
                        ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.arc(p.x - p.size * 0.25, p.y - p.size * 0.3, p.size * 0.28, 0, TAU); ctx.fill();
                        break;
                    }
                    case 'bubble': {
                        const pop = t > 0.85 ? 1 + (t - 0.85) * 3 : 1, r = p.size * pop, x = p.x + Math.sin(p.age * 6 + p.seed) * p.size * 0.5;
                        ctx.fillStyle = 'rgba(255,255,255,.16)'; ctx.strokeStyle = 'rgba(255,255,255,.92)'; ctx.lineWidth = Math.max(1, r * 0.16);
                        ctx.beginPath(); ctx.arc(x, p.y, r, 0, TAU); ctx.fill(); ctx.stroke();
                        ctx.fillStyle = 'rgba(255,255,255,.95)'; ctx.beginPath(); ctx.arc(x - r * 0.35, p.y - r * 0.38, r * 0.22, 0, TAU); ctx.fill();
                        ctx.strokeStyle = 'rgba(186,230,253,.8)'; ctx.lineWidth = Math.max(1, r * 0.1); ctx.beginPath(); ctx.arc(x, p.y, r * 0.72, 0.3, 1.3); ctx.stroke();
                        break;
                    }
                    case 'ring': {
                        const r = p.size * (0.4 + t * 1.6);
                        ctx.strokeStyle = p.color; ctx.lineWidth = Math.max(1, p.size * 0.18 * (1 - t));
                        ctx.beginPath(); ctx.ellipse(p.x, p.y, r, r * 0.34, 0, Math.PI, TAU); ctx.stroke();
                        break;
                    }
                    case 'drip': {
                        const tr = p.trail || [];
                        if (tr.length >= 4) {
                            ctx.strokeStyle = p.color; ctx.lineCap = 'round';
                            for (let i = 2; i < tr.length; i += 2) { ctx.lineWidth = Math.max(1, p.size * 0.55 * (i / tr.length)); ctx.beginPath(); ctx.moveTo(tr[i - 2], tr[i - 1]); ctx.lineTo(tr[i], tr[i + 1]); ctx.stroke(); }
                            ctx.beginPath(); ctx.moveTo(tr[tr.length - 2], tr[tr.length - 1]); ctx.lineTo(p.x, p.y); ctx.lineWidth = p.size * 0.6; ctx.stroke();
                        }
                        ctx.fillStyle = p.color; ctx.beginPath(); ctx.moveTo(p.x, p.y - p.size * 1.4);
                        ctx.quadraticCurveTo(p.x + p.size, p.y, p.x, p.y + p.size); ctx.quadraticCurveTo(p.x - p.size, p.y, p.x, p.y - p.size * 1.4); ctx.fill();
                        ctx.fillStyle = 'rgba(255,255,255,.65)'; ctx.beginPath(); ctx.arc(p.x - p.size * 0.3, p.y, p.size * 0.25, 0, TAU); ctx.fill();
                        break;
                    }
                    case 'star': sparkle(ctx, p.x, p.y, p.size, p.color, 1, p.rot); break;
                    case 'heart':
                        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = p.color; heartPath(ctx, p.size); ctx.fill();
                        ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.arc(-p.size * 0.35, -p.size * 0.45, p.size * 0.18, 0, TAU); ctx.fill(); ctx.restore(); break;
                    case 'shard':
                        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = p.color; ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 1.5;
                        ctx.beginPath(); ctx.moveTo(0, -p.size); ctx.lineTo(p.size * 0.7, p.size * 0.6); ctx.lineTo(-p.size * 0.5, p.size * 0.4); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore(); break;
                    case 'confetti':
                        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.scale(1, Math.cos(p.age * 9 + p.seed)); ctx.fillStyle = p.color;
                        ctx.fillRect(-p.size / 2, -p.size * 0.3, p.size, p.size * 0.6); ctx.restore(); break;
                    case 'seed':
                        ctx.fillStyle = p.color; ctx.beginPath(); ctx.ellipse(p.x, p.y, p.size, p.size * 0.6, p.rot, 0, TAU); ctx.fill(); break;
                    case 'stink': {
                        ctx.strokeStyle = p.color; ctx.lineWidth = p.size * 0.22; ctx.lineCap = 'round'; ctx.beginPath();
                        for (let i = 0; i <= 8; i++) { const yy = p.y - i * p.size * 0.35, xx = p.x + Math.sin(i * 1.3 + p.age * 7 + p.seed) * p.size * 0.35; i ? ctx.lineTo(xx, yy) : ctx.moveTo(xx, yy); }
                        ctx.stroke(); break;
                    }
                    case 'shell':
                        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = '#fffaf0'; ctx.strokeStyle = '#d6c7a8'; ctx.lineWidth = 2;
                        ctx.beginPath(); ctx.ellipse(0, 0, p.size, p.size * 1.25, 0, p.flip ? 0 : Math.PI, p.flip ? Math.PI : TAU);
                        for (let i = 0; i <= 6; i++) ctx.lineTo((p.flip ? -1 : 1) * p.size * (1 - i / 3), (i % 2 ? 1 : -1) * p.size * 0.18);
                        ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore(); break;
                    // edit by yanxi - 原始程式碼（v57.4 修改前，保留備查）：Emoji 與擬聲字直接畫在目前圖層（自拍鏡像顯示時左右顛倒）
                    // case 'emoji': {
                    //     const img = emojiSprite(p.emoji), s = p.size;
                    //     ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
                    //     if (p.squish) ctx.scale(1.45 + t * 0.3, Math.max(0.25, 0.55 - t * 0.3));
                    //     ctx.drawImage(img, -s / 2, -s / 2, s, s); ctx.restore(); break;
                    // }
                    // case 'text': {
                    //     const pop = 0.6 + easeOut(t * 4) * 0.5;
                    //     ctx.save(); ctx.translate(p.x, p.y - t * 30 * sc); ctx.rotate(p.rot); ctx.scale(pop, pop);
                    //     ctx.font = `900 ${Math.round(p.size)}px system-ui,-apple-system,"Segoe UI",sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
                    //     ctx.lineJoin = 'round'; ctx.lineWidth = p.size * 0.2; ctx.strokeStyle = p.stroke || '#7f1d1d'; ctx.strokeText(p.text, 0, 0);
                    //     ctx.fillStyle = p.color; ctx.fillText(p.text, 0, 0); ctx.restore(); break;
                    // }
                    // edit by yanxi - 修改後的程式碼（v57.4 方向修正）：同樣的繪製內容改由 Glyphs 繪製（預覽時只鏡像位置與角度，圖案不翻轉）
                    case 'emoji': {
                        const img = emojiSprite(p.emoji), s = p.size, x = p.x, y = p.y, rot = p.rot;
                        const sq = p.squish ? [1.45 + t * 0.3, Math.max(0.25, 0.55 - t * 0.3)] : null;
                        Glyphs.add(ctx, (c, unflip) => {
                            c.translate(x, y); c.rotate(rot); if (sq) c.scale(sq[0], sq[1]); unflipAt(c, unflip);
                            c.drawImage(img, -s / 2, -s / 2, s, s);
                        });
                        break;
                    }
                    case 'text': {
                        const pop = 0.6 + easeOut(t * 4) * 0.5, x = p.x, y = p.y - t * 30 * sc, rot = p.rot;
                        const text = p.text, size = p.size, color = p.color, stroke = p.stroke || '#7f1d1d';
                        Glyphs.add(ctx, (c, unflip) => {
                            c.translate(x, y); c.rotate(rot); c.scale(pop, pop); unflipAt(c, unflip);
                            c.font = `900 ${Math.round(size)}px system-ui,-apple-system,"Segoe UI",sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
                            c.lineJoin = 'round'; c.lineWidth = size * 0.2; c.strokeStyle = stroke; c.strokeText(text, 0, 0);
                            c.fillStyle = color; c.fillText(text, 0, 0);
                        });
                        break;
                    }
                    default: break;
                }
            }
            ctx.globalAlpha = 1;
        },
        reset() { this.list.length = 0; }
    };

    // edit by yanxi - 新增：附著在主播身上的污漬／酒漬（錨點跟著臉或身體移動，一段時間後淡出）
    const Decals = {
        list: [],
        add(kind, anchor, r0, life, extra) {
            if (this.list.length >= CFG.maxDecals) this.list.shift();
            const d = Object.assign({ kind, anchor, r0, life, born: nowMs(), grow: 1, rot: rand(0, TAU), shape: blobShape(12), seed: Math.random() }, extra || {});
            this.list.push(d); return d;
        },
        prune(now) { this.list = this.list.filter(d => now - d.born < d.life); },
        hasFace() { return this.list.some(d => d.anchor.kind === 'face'); },
        alpha(d, now) { const age = now - d.born; return Math.min(1, age / 140) * (1 - smoothstep(d.life - 1400, d.life, age)); },
        pos(d, now, w, h, deform) {
            const r = resolveAnchor(d.anchor, now, w, h); let x = r.x, y = r.y;
            if (d.anchor.kind === 'face' && deform) { const q = warpPoint(deform, x, y); x = q.x; y = q.y; }
            return { x, y, r: d.r0 * d.grow * r.scale, visible: r.visible };
        },
        draw(ctx, now, w, h, deform, mask) {
            const wet = this.list.filter(d => d.kind === 'wet');
            if (wet.length) {
                const lw = Math.max(2, Math.round(w / 2)), lh = Math.max(2, Math.round(h / 2));
                const L = layer('decal', lw, lh), x = Layers.dctx;
                x.clearRect(0, 0, lw, lh); x.save(); x.scale(lw / w, lh / h);
                for (const d of wet) {
                    const p = this.pos(d, now, w, h, deform), a = this.alpha(d, now); if (a <= 0) continue;
                    const gr = x.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 1.15);
                    gr.addColorStop(0, `rgba(26,38,62,${0.62 * a})`); gr.addColorStop(0.7, `rgba(30,44,70,${0.42 * a})`); gr.addColorStop(1, 'rgba(30,44,70,0)');
                    x.fillStyle = gr; blobPath(x, p.x, p.y, p.r, d.shape, d.rot); x.fill();
                }
                x.restore();
                if (mask) { x.globalCompositeOperation = 'destination-in'; x.drawImage(mask.canvas, 0, 0, lw, lh); x.globalCompositeOperation = 'source-over'; }
                ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.drawImage(L, 0, 0, w, h); ctx.restore();
                for (const d of wet) { // 濕亮反光
                    const p = this.pos(d, now, w, h, deform), a = this.alpha(d, now) * 0.5; if (a <= 0) continue;
                    ctx.fillStyle = `rgba(255,255,255,${0.32 * a})`;
                    for (let i = 0; i < 3; i++) { const ang = d.rot + i * 2.1; ctx.beginPath(); ctx.ellipse(p.x + Math.cos(ang) * p.r * 0.45, p.y + Math.sin(ang) * p.r * 0.35, p.r * 0.16, p.r * 0.05, ang, 0, TAU); ctx.fill(); }
                }
            }
            for (const d of this.list) {
                if (d.kind === 'wet') continue;
                const p = this.pos(d, now, w, h, deform), a = this.alpha(d, now);
                if (a <= 0 || !p.visible) continue;
                ctx.save(); ctx.globalAlpha = a;
                switch (d.kind) {
                    case 'sheen': {
                        const gr = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
                        gr.addColorStop(0, 'rgba(255,255,255,.34)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
                        ctx.fillStyle = gr; blobPath(ctx, p.x, p.y, p.r, d.shape, d.rot); ctx.fill();
                        ctx.fillStyle = 'rgba(255,246,214,.75)';
                        for (let i = 0; i < 4; i++) { const ang = d.rot + i * 1.7; ctx.beginPath(); ctx.arc(p.x + Math.cos(ang) * p.r * 0.5, p.y + Math.sin(ang) * p.r * 0.45, p.r * 0.07, 0, TAU); ctx.fill(); }
                        break;
                    }
                    case 'splat': case 'poop': case 'water': case 'frost': {
                        const fill = d.kind === 'splat' ? '#d62828' : d.kind === 'poop' ? '#7c4a1e' : d.kind === 'water' ? 'rgba(125,211,252,.55)' : 'rgba(224,242,254,.7)';
                        const edge = d.kind === 'splat' ? '#8d1b1b' : d.kind === 'poop' ? '#4a2a0f' : d.kind === 'water' ? 'rgba(14,116,144,.6)' : 'rgba(125,211,252,.9)';
                        blobPath(ctx, p.x, p.y, p.r, d.shape, d.rot); ctx.fillStyle = fill; ctx.fill(); ctx.lineWidth = Math.max(1.5, p.r * 0.06); ctx.strokeStyle = edge; ctx.stroke();
                        for (let i = 0; i < 5; i++) { const ang = d.rot + i * 1.25 + d.seed, dd = p.r * (1.25 + (i % 3) * 0.18); ctx.beginPath(); ctx.arc(p.x + Math.cos(ang) * dd, p.y + Math.sin(ang) * dd, p.r * (0.1 + (i % 2) * 0.06), 0, TAU); ctx.fillStyle = fill; ctx.fill(); }
                        if (d.kind === 'splat') { ctx.fillStyle = '#facc15'; for (let i = 0; i < 6; i++) { const ang = d.rot + i * 1.05; ctx.beginPath(); ctx.ellipse(p.x + Math.cos(ang) * p.r * 0.45, p.y + Math.sin(ang) * p.r * 0.4, p.r * 0.07, p.r * 0.04, ang, 0, TAU); ctx.fill(); } }
                        if (d.kind === 'frost') { ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.lineWidth = Math.max(1, p.r * 0.05); for (let i = 0; i < 6; i++) { const ang = i * Math.PI / 3 + d.rot; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + Math.cos(ang) * p.r * 0.8, p.y + Math.sin(ang) * p.r * 0.8); ctx.stroke(); } }
                        ctx.fillStyle = 'rgba(255,255,255,.38)'; ctx.beginPath(); ctx.ellipse(p.x - p.r * 0.3, p.y - p.r * 0.3, p.r * 0.22, p.r * 0.1, -0.6, 0, TAU); ctx.fill();
                        break;
                    }
                    case 'yolk': {
                        blobPath(ctx, p.x, p.y, p.r * 1.25, d.shape, d.rot); ctx.fillStyle = 'rgba(255,255,255,.72)'; ctx.fill();
                        ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 0.5, 0, TAU); ctx.fill();
                        ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.arc(p.x - p.r * 0.17, p.y - p.r * 0.18, p.r * 0.13, 0, TAU); ctx.fill();
                        break;
                    }
                    default: break;
                }
                ctx.restore();
            }
        },
        reset() { this.list.length = 0; }
    };

    // ==================================================================
    // 7. 臉部塗鴉（每個點 = 三角形索引 + 重心座標；每幀依最新 landmarks 重新定位）
    // ==================================================================
    const Doodle = {
        strokes: [],
        begin(sender, colorKey, size, w) {
            const g = Face.geom;
            const lineW = clamp(size, 2, 16) * (w / 960);
            const stroke = { sender, color: DOODLE_COLORS[colorKey] || DOODLE_COLORS.red, widthRel: lineW / (g ? g.faceW : w * 0.2), pts: [], born: nowMs(), active: true };
            this.strokes.push(stroke);
            while (this.strokes.length > CFG.doodleMaxStrokes) this.strokes.shift();
            return stroke;
        },
        // edit by yanxi - 原始程式碼（修改前，保留備查）
        // addPoint(stroke, nx, ny, now, w, h) {
        // edit by yanxi - 修改後的程式碼（v57.2 同步修復）：ft = 觀眾畫這一點時看到的主播影格時間
        addPoint(stroke, nx, ny, now, w, h, ft) {
            if (!stroke || stroke.pts.length >= CFG.doodleMaxPoints) return;
            const g = Face.geom;
            if (!(g && Face.conf > 0.5) && now - stroke.born < 3000) { // Face Mesh 首次載入中：先暫存，臉部就緒後再錨定
                if (!stroke.buffer) stroke.buffer = [];
                // edit by yanxi - 原始程式碼（修改前，保留備查）
                // if (stroke.buffer.length < CFG.doodleMaxPoints) stroke.buffer.push([nx, ny]);
                // edit by yanxi - 修改後的程式碼（v57.2）：一併保存影格時間
                if (stroke.buffer.length < CFG.doodleMaxPoints) stroke.buffer.push([nx, ny, ft]);
                return;
            }
            // edit by yanxi - 原始程式碼（修改前，保留備查）
            // const fa = g && Face.conf > 0.5 ? faceAnchor(nx * w, ny * h, w, h, now) : null;
            // edit by yanxi - 修改後的程式碼（v57.2 同步修復）：用觀眾看到那一格的 landmarks 計算重心座標（沒有歷史時退回目前影格）
            const hist = lagComp && Number.isFinite(ft) ? FaceHist.at(ft) : null;
            const fa = g && Face.conf > 0.5 ? faceAnchor(nx * w, ny * h, w, h, now, hist ? hist.d : undefined) : null;
            if (!fa) { if (stroke.pts.length && stroke.pts[stroke.pts.length - 1] !== null) stroke.pts.push(null); return; } // 只能畫在臉上；中斷筆畫
            stroke.pts.push(fa); stroke.lastAt = now;
        },
        replay(now, w, h) {
            if (!Face.geom || Face.conf <= 0.5) return;
            // edit by yanxi - 原始程式碼（修改前，保留備查）
            // for (const s of this.strokes) if (s.buffer && s.buffer.length) { const pts = s.buffer; s.buffer = null; pts.forEach(q => this.addPoint(s, q[0], q[1], now, w, h)); }
            // edit by yanxi - 修改後的程式碼（v57.2）：重播暫存點時帶入原本的影格時間
            for (const s of this.strokes) if (s.buffer && s.buffer.length) { const pts = s.buffer; s.buffer = null; pts.forEach(q => this.addPoint(s, q[0], q[1], now, w, h, q[2])); }
        },
        clearBy(sender) { this.strokes = this.strokes.filter(s => s.sender !== sender); },
        prune(now) { this.strokes = this.strokes.filter(s => now - s.born < CFG.doodleLifetimeMs && (s.active || (s.buffer && s.buffer.length && now - s.born < 3000) || s.pts.some(Boolean))); },
        draw(ctx, now, w, h, deform) {
            if (!this.strokes.length || !Face.geom) return;
            const g = Face.geom, faceAlpha = smoothstep(0, 0.6, Face.conf), tmp = {};
            ctx.lineCap = 'round'; ctx.lineJoin = 'round';
            for (const s of this.strokes) {
                const age = now - s.born;
                const alpha = faceAlpha * (1 - smoothstep(CFG.doodleLifetimeMs - 5000, CFG.doodleLifetimeMs, age));
                if (alpha <= 0.01 || !s.pts.length) continue;
                const lw = clamp(s.widthRel * g.faceW, 1, 64);
                ctx.globalAlpha = alpha; ctx.strokeStyle = s.color; ctx.fillStyle = s.color; ctx.lineWidth = lw;
                let run = [];
                const flush = () => {
                    if (!run.length) return;
                    if (run.length === 1) { ctx.beginPath(); ctx.arc(run[0].x, run[0].y, lw / 2, 0, TAU); ctx.fill(); run = []; return; }
                    ctx.beginPath(); ctx.moveTo(run[0].x, run[0].y);
                    for (let i = 1; i < run.length - 1; i++) { const mx = (run[i].x + run[i + 1].x) / 2, my = (run[i].y + run[i + 1].y) / 2; ctx.quadraticCurveTo(run[i].x, run[i].y, mx, my); }
                    const last = run[run.length - 1]; ctx.lineTo(last.x, last.y); ctx.stroke(); run = [];
                };
                for (const pt of s.pts) {
                    if (!pt) { flush(); continue; }
                    const r = resolveFaceAnchor(pt, w, h);
                    if (!r || !r.visible) { flush(); continue; }
                    warpPoint(deform, r.x, r.y, tmp); run.push({ x: tmp.x, y: tmp.y });
                }
                flush();
            }
            ctx.globalAlpha = 1;
        },
        reset() { this.strokes.length = 0; }
    };

    // ==================================================================
    // 8. 主播端：互動 session 管理（start / update / end、逾時、上限）
    // ==================================================================
    const Host = {
        sessions: new Map(), timedOut: new Map(), projectiles: [], w: 0, h: 0, lastComposeAt: -1e9, lastFrameAt: 0, t: 0, dt: 0,
        faceDemandUntil: 0, drunk: 0, drunkHoldUntil: 0, errorLogged: false, clearBtn: null, clearCheckAt: 0,
        hasState(now) {
            return this.sessions.size > 0 || this.projectiles.length > 0 || Doodle.strokes.length > 0 || Particles.list.length > 0
                || Decals.list.length > 0 || Shake.active || Squash.active || this.drunk > 0.001 || now < this.faceDemandUntil;
        },
        hasPersistent() { return this.sessions.size > 0 || this.projectiles.length > 0 || Doodle.strokes.length > 0 || Decals.list.length > 0 || this.drunk > 0.02; },
        count(effect) { let n = 0; for (const s of this.sessions.values()) if (s.effect === effect && !s.endedAt) n++; return n; }
    };

    // edit by yanxi - 新增：主播端封包二次驗證（伺服器已驗證，主播端仍防禦式檢查）
    function validatePacket(p) {
        if (!p || typeof p !== 'object' || p.type !== 'interactive_effect') return null;
        if (!EFFECT_TYPES.includes(p.effectType) || !PHASES.includes(p.phase)) return null;
        if (typeof p.sessionId !== 'string' || !SESSION_ID_RE.test(p.sessionId)) return null;
        if (typeof p.sender !== 'string' || !p.sender || p.sender.length > 64) return null;
        if (!isUnit(p.normalizedX) || !isUnit(p.normalizedY)) return null;
        const params = p.params && typeof p.params === 'object' ? p.params : {};
        const clean = { effectType: p.effectType, phase: p.phase, sessionId: p.sessionId, sender: p.sender, x: p.normalizedX, y: p.normalizedY, params: {} };
        // edit by yanxi - 新增（v57.2 同步修復）：保留序號、伺服器接收時間與觀眾畫面延遲（排序／過期判斷／影格對齊用）
        clean.seq = Number.isInteger(p.seq) && p.seq >= 0 ? p.seq : 0;
        clean.serverReceivedAt = Number.isFinite(p.serverReceivedAt) ? p.serverReceivedAt : Number.isFinite(p.receivedAt) ? p.receivedAt : NaN;
        clean.viewLagMs = Number.isFinite(p.viewLagMs) ? clamp(p.viewLagMs, 0, 5000) : 0;
        if (params.cancel === true) clean.params.cancel = true;
        if (p.effectType === 'doodle') {
            if (params.action === 'clear') { clean.params.action = 'clear'; return clean; }
            if (p.phase === 'start') {
                if (!(params.color in DOODLE_COLORS)) return null;
                const size = Number(params.size); if (!Number.isFinite(size) || size < 2 || size > 16) return null;
                clean.params.color = params.color; clean.params.size = size;
            }
            if (p.phase === 'update') {
                if (!Array.isArray(params.points) || params.points.length > CFG.doodleMaxBatch) return null;
                const pts = [];
                for (const q of params.points) { if (!Array.isArray(q) || q.length !== 2 || !isUnit(q[0]) || !isUnit(q[1])) return null; pts.push([q[0], q[1]]); }
                clean.params.points = pts;
            }
        }
        if (p.effectType === 'emoji' && p.phase === 'start') {
            if (!(params.emoji in EMOJIS)) return null;
            clean.params.emoji = params.emoji;
        }
        return clean;
    }

    function handleRemoteEvent(raw) {
        if (deps.getRole() !== 'host' || !deps.isHostStreaming()) return;
        const p = validatePacket(raw); if (!p) return;
        // edit by yanxi - 新增（v58 互動權限）：主播已關閉觀眾互動時只接受結束事件（伺服器已先拒絕；這裡是第二道防線）
        if (!Perm.allowed && p.phase !== 'end') return;
        const now = nowMs(), w = Host.w, h = Host.h;
        Host.faceDemandUntil = Math.max(Host.faceDemandUntil, now + CFG.faceDemandMs);
        deps.ensureFaceMesh();
        if (!w || !h) return;
        if (p.effectType === 'doodle' && p.params.action === 'clear') { Doodle.clearBy(p.sender); return; }
        const key = p.sender + '\u0000' + p.sessionId;
        let s = Host.sessions.get(key);
        // edit by yanxi - 新增（v57.2 同步修復）：封包排序／重複／過期／重播保護（end 永遠優先，不受序號與過期限制）
        Diag.received++;
        const ft = frameTimeFor(p, now);
        Diag.onPacket(key, p, now, ft);
        if (p.phase !== 'end' && Clock.age(p.serverReceivedAt) > SYNC.staleMs) { Diag.drop('stale', key); return; }
        if (p.phase === 'start' && Host.finished.has(key)) { Diag.drop('replay', key); return; }
        if (p.phase === 'update' && s && p.seq <= (s.lastSeq || 0)) { Diag.drop('outOfOrder', key); return; }
        if (p.phase === 'start') {
            // edit by yanxi - 原始程式碼（修改前，保留備查）
            // if (s) return;
            // edit by yanxi - 修改後的程式碼（v57.2 同步修復）：重複的 start 計入同步診斷後丟棄
            if (s) { Diag.drop('duplicate', key); return; }
            const caps = { pour: CFG.maxPour, headpat: CFG.maxHeadpat, doodle: CFG.maxDoodle, emoji: CFG.maxEmojiAim };
            // edit by yanxi - 原始程式碼（修改前，保留備查）
            // if (Host.count(p.effectType) >= caps[p.effectType]) return; // 同時執行數量上限
            // edit by yanxi - 修改後的程式碼（v57.2 同步修復）：超過同時數量上限時計入同步診斷
            if (Host.count(p.effectType) >= caps[p.effectType]) { Diag.drop('capacity', key); return; } // 同時執行數量上限
            s = { key, effect: p.effectType, sender: p.sender, id: p.sessionId, x: p.x, y: p.y, startedAt: now, lastPacket: now, endedAt: 0 };
            // edit by yanxi - 新增（v57.2 同步修復）：序號與「觀眾看到的影格」對齊後的目標錨點
            s.lastSeq = p.seq; s.ft = ft; s.aim = makeAim(p.x, p.y, ft, w, h, now); s.aimFrom = { x: p.x, y: p.y }; Diag.executed++;
            if (p.effectType === 'pour') {
                Body.demand(now, CFG.bodyDemandMs);
                Object.assign(s, { px: p.x * w, py: p.y * h, side: p.x < 0.5 ? 1 : -1, tilt: 0, grow: 0, detach: 0, mode: 'miss', lx: p.x * w, ly: p.y * h, nx: NaN, ny: NaN, acc: { bubble: 0, drop: 0, drip: 0, crown: 0 }, decal: null, decalAt: 0 });
            } else if (p.effectType === 'headpat') {
                Body.demand(now, CFG.bodyDemandMs); // 人物分割：讓頭部形變時背景完全不動
                Object.assign(s, { enter: 0, patT: rand(0, 0.2), press: 0, lx: 0, wasDown: false });
            } else if (p.effectType === 'doodle') {
                s.stroke = Doodle.begin(p.sender, p.params.color, p.params.size, w);
                // edit by yanxi - 原始程式碼（修改前，保留備查）
                // Doodle.addPoint(s.stroke, p.x, p.y, now, w, h);
                // edit by yanxi - 修改後的程式碼（v57.2）：以觀眾看到的影格錨定筆跡
                Doodle.addPoint(s.stroke, p.x, p.y, now, w, h, ft);
            } else if (p.effectType === 'emoji') {
                Body.demand(now, CFG.bodyDemandMs);
                s.emoji = p.params.emoji;
            }
            Host.sessions.set(key, s);
            return;
        }
        if (!s || s.endedAt) { // 只因逾時而結束、但觀眾其實仍在按住（網路延遲）→ 恢復同一個 session
            const t = Host.timedOut.get(key);
            if (t && t.s.effect === p.effectType && now - t.at < 10000) {
                Host.timedOut.delete(key); s = t.s; s.endedAt = 0; s.startedAt = Math.max(s.startedAt, now - 5000);
                if (s.effect === 'pour') { s.detach = 0; s.grow = 0; }
                if (s.effect === 'doodle' && s.stroke) { s.stroke.active = true; if (!Doodle.strokes.includes(s.stroke)) Doodle.strokes.push(s.stroke); }
                Host.sessions.set(key, s);
            }
        }
        if (!s || s.effect !== p.effectType || s.endedAt) return;
        s.lastPacket = now; s.x = p.x; s.y = p.y;
        // edit by yanxi - 新增（v57.2 同步修復）：更新序號與目標錨點（end 的放開位置也以觀眾看到的影格換算）
        s.lastSeq = Math.max(s.lastSeq || 0, p.seq); s.ft = ft;
        // 觀眾手指沒移動（只是按住）→ 保留原本錨定在臉／身體上的目標，跟著主播移動；手指拖曳超過約 1.5% 畫面才重新瞄準
        if (s.effect !== 'doodle' && (!s.aim || !s.aimFrom || Math.hypot(p.x - s.aimFrom.x, p.y - s.aimFrom.y) > 0.015)) { s.aim = makeAim(p.x, p.y, ft, w, h, now); s.aimFrom = { x: p.x, y: p.y }; }
        if (s.effect !== 'doodle') Body.demand(now, CFG.bodyDemandMs);
        if (p.phase === 'update') {
            // edit by yanxi - 原始程式碼（修改前，保留備查）
            // if (s.effect === 'doodle' && p.params.points) for (const q of p.params.points) Doodle.addPoint(s.stroke, q[0], q[1], now, w, h);
            // edit by yanxi - 修改後的程式碼（v57.2）：以觀眾看到的影格錨定筆跡
            if (s.effect === 'doodle' && p.params.points) for (const q of p.params.points) Doodle.addPoint(s.stroke, q[0], q[1], now, w, h, ft);
            return;
        }
        endSession(s, now, !!p.params.cancel);
    }

    function endSession(s, now, cancel, timedOut) {
        if (s.endedAt) return;
        s.endedAt = now;
        if (timedOut) Host.timedOut.set(s.key, { s, at: now });
        // edit by yanxi - 新增（v57.2 同步修復）：記錄已結束的 session，重新連線或重送的舊 start 不會再執行一次
        Host.finished.set(s.key, now); Diag.onEnd(s.key, now, cancel, timedOut);
        if (s.effect === 'doodle') { if (s.stroke) s.stroke.active = false; Host.sessions.delete(s.key); }
        else if (s.effect === 'emoji') { if (!cancel) launchProjectile(s, now); Host.sessions.delete(s.key); }
        // 灌酒／捏捏頭：保留 session 播放離場動畫，結束後自動移除
    }

    function stepSessions(now, dt, g, w, h) {
        for (const s of Array.from(Host.sessions.values())) {
            if (!s.endedAt && now - s.lastPacket > CFG.hostIdleTimeoutMs) endSession(s, now, true, true); // 漏收 end／網路中斷保護
            if (!s.endedAt && now - s.startedAt > CFG.hostMaxSessionMs) endSession(s, now, true);       // 單次互動硬上限
            if (!Host.sessions.has(s.key)) continue;
            if (s.effect === 'pour' && !stepPour(s, now, dt, g, w, h)) Host.sessions.delete(s.key);
            if (s.effect === 'headpat' && !stepHeadpat(s, now, dt, g, w, h)) Host.sessions.delete(s.key);
        }
        let target = 0, contact = 0, wsum = 0;
        for (const s of Host.sessions.values()) {
            if (s.effect !== 'headpat' || s.enter < 0.85) continue;
            const v = (0.3 + 0.55 * s.press) * smoothstep(0.85, 1, s.enter);
            target = Math.max(target, v); contact += s.lx * v; wsum += v;
        }
        Squash.target = g ? target : 0;
        if (wsum > 0) Squash.contact = contact / wsum;
        for (const [key, t] of Host.timedOut) if (now - t.at > 10000) Host.timedOut.delete(key);
        if (now > Host.drunkHoldUntil) Host.drunk = Math.max(0, Host.drunk - dt * 0.12);
    }

    // ---------------- 灌酒 ----------------
    // edit by yanxi - 新增：灌酒落點判斷（嘴巴 landmarks / 臉 / 人物遮罩），不是隨機決定
    function stepPour(s, now, dt, g, w, h) {
        const k = 1 - Math.exp(-dt / 0.07), flowing = !s.endedAt;
        // edit by yanxi - 原始程式碼（修改前，保留備查）
        // s.px += (s.x * w - s.px) * k; s.py += (s.y * h - s.py) * k;
        // edit by yanxi - 修改後的程式碼（v57.2 同步修復）：目標改用「觀眾看到的影格」換算後的錨點，跟著主播目前的臉／身體
        const tp = aimPoint(s, w, h); s.px += (tp.x - s.px) * k; s.py += (tp.y - s.py) * k;
        // 放開後：酒柱先從瓶口斷開、尾端落下（detach），之後酒瓶才回正離場
        s.tilt = clamp(s.tilt + (flowing ? 4.2 : s.detach < 1 && s.grow > 0 ? 0 : -3.2) * dt, 0, 1);
        if (flowing) s.grow = clamp(s.grow + (s.tilt > 0.82 ? 6 : 0) * dt, 0, 1); else s.detach = clamp(s.detach + 4.5 * dt, 0, 1);
        if (flowing) {
            // edit by yanxi - 原始程式碼（修改前，保留備查）：用「主播目前的臉」判斷觀眾的點，主播移動時會判錯（例如瞄準嘴巴卻潑到背景）
            // let mode = 'miss', lx = s.px, ly = s.py;
            // if (g && Face.conf > 0.35) {
            //     const md = Math.hypot(s.px - g.mouth.x, s.py - g.mouth.y), R = Math.max(g.mouthW * 0.9, g.faceW * 0.2);
            //     if (md < (s.mode === 'mouth' ? R * 1.3 : R)) { mode = 'mouth'; lx = g.mouth.x; ly = g.mouth.y; } // 對準嘴巴 → 酒液準確流進嘴巴
            //     else if (headLocal(s.px, s.py, g).rho < 0.95) mode = 'face';
            // }
            // if (mode === 'miss' && Body.isPerson(s.px, s.py, w, h, now, g)) mode = 'body';
            // edit by yanxi - 修改後的程式碼（v57.2 同步修復）：嘴巴／臉／身體分類由主播端依「觀眾按下時看到的影格」決定（makeAim），
            //   落點再對應到目前影格；所有觀眾看到的都是這一個主播端結果
            let mode = 'miss', lx = s.px, ly = s.py;
            const kind = s.aim ? s.aim.kind : 'screen'; // edit by yanxi（v57.2）：分類來源 = makeAim 的結果
            if (kind === 'mouth' && g && Face.conf > 0.35) { mode = 'mouth'; lx = g.mouth.x; ly = g.mouth.y; } // 對準嘴巴 → 酒液準確流進嘴巴
            else if (kind === 'face' || kind === 'mouth') mode = 'face';
            else if (kind === 'head' || kind === 'body') mode = 'body';
            else if (Body.isPerson(s.px, s.py, w, h, now, g)) mode = 'body';
            s.mode = mode; s.lx = lx; s.ly = ly;
            if (s.tilt > 0.85 && s.grow > 0.95) pourEffects(s, now, dt, g, w, h);
        }
        return !(s.endedAt && s.detach >= 1 && s.tilt <= 0.01);
    }
    function pourEffects(s, now, dt, g, w, h) {
        const sc = w / 960, A = s.acc;
        const spawn = (key, rate, fn) => { A[key] += dt * rate; while (A[key] >= 1) { A[key] -= 1; fn(); } };
        if (s.mode === 'mouth' && g) {
            Host.drunk = Math.min(1, Host.drunk + dt * 0.28); Host.drunkHoldUntil = now + 1500;
            spawn('bubble', 16, () => Particles.add({ kind: 'bubble', attached: true, x: g.mouth.x + rand(-0.5, 0.5) * g.mouthW, y: g.mouth.y + rand(-0.1, 0.25) * g.mouthW, vx: rand(-25, 25) * sc, vy: rand(-115, -55) * sc, ay: -25 * sc, life: rand(0.7, 1.5), size: g.faceW * rand(0.035, 0.075), seed: rand(0, 6), fadeFrom: 0.9 }));
            spawn('drip', 2.2, () => { const c = Math.random() < 0.5 ? g.mouthL : g.mouthR; Particles.add({ kind: 'drip', attached: true, x: c.x, y: c.y + 2, vx: 0, vy: 25 * sc, life: rand(1.2, 2), size: 3.2 * sc + g.faceW * 0.012, color: 'rgba(255,196,64,.9)', seed: rand(0, 6) }); });
            return;
        }
        const body = s.mode !== 'miss';
        spawn('drop', s.mode === 'body' ? 44 : s.mode === 'face' ? 32 : 26, () => Particles.add({ kind: 'drop', attached: body, x: s.lx + rand(-6, 6) * sc, y: s.ly, vx: rand(-260, 260) * sc, vy: rand(-300, -60) * sc, ay: 950 * sc, drag: 0.6, life: rand(0.45, 0.9), size: rand(2.2, 5.2) * sc, color: Math.random() < 0.8 ? 'rgba(255,200,72,.92)' : 'rgba(255,244,214,.95)' }));
        spawn('crown', 5, () => Particles.add({ kind: 'ring', attached: body, x: s.lx, y: s.ly, vx: 0, vy: 0, life: 0.4, size: rand(22, 34) * sc, color: 'rgba(255,226,150,.9)' }));
        if (!body) return;
        spawn('drip', s.mode === 'body' ? 5 : 3, () => Particles.add({ kind: 'drip', attached: true, x: s.lx + rand(-14, 14) * sc, y: s.ly + rand(0, 8) * sc, vx: 0, vy: 30 * sc, life: rand(1.6, 2.8), size: rand(3, 5) * sc, color: 'rgba(255,196,64,.88)', seed: rand(0, 6) }));
        const far = !s.decal || Math.hypot(s.decalX - s.lx, s.decalY - s.ly) > 0.06 * w || now - s.decalAt > 1400;
        if (far) {
            s.decal = Decals.add(s.mode === 'face' ? 'sheen' : 'wet', makeAnchor(s.lx, s.ly, now, w, h), (s.mode === 'face' ? 0.045 : 0.05) * w, s.mode === 'face' ? 5000 : 8000);
            s.decalX = s.lx; s.decalY = s.ly; s.decalAt = now;
        } else { s.decal.grow = Math.min(1.9, s.decal.grow + dt * 0.6); s.decal.born = Math.max(s.decal.born, now - 200); }
    }
    function drawPour(ctx, s, now, g, deform, T, w, h) {
        const sc = w / 960, dt = Host.dt;
        let L = { x: s.lx, y: s.ly };
        if ((s.mode === 'mouth' || s.mode === 'face') && deform) L = warpPoint(deform, L.x, L.y);
        if (s.mode !== 'miss' && T) L = applyMatrix(T, L.x, L.y);
        const tnx = clamp(L.x + s.side * 0.13 * w, 0.05 * w, 0.95 * w), tny = clamp(Math.min(L.y - 0.17 * h, L.y * 0.55), 0.02 * h, 0.6 * h);
        if (!Number.isFinite(s.nx)) { s.nx = tnx; s.ny = tny; }
        const k = 1 - Math.exp(-dt / 0.1); s.nx += (tnx - s.nx) * k; s.ny += (tny - s.ny) * k;
        const enter = easeOut(Math.min(1, s.tilt * 1.4));
        const N = { x: s.nx, y: lerp(-0.45 * h, s.ny, enter) };
        const phi = -s.side * (118 * Math.PI / 180) * easeOut(s.tilt);
        const nd = { x: Math.sin(phi), y: -Math.cos(phi) };
        // 酒液：從瓶口到落點的連續弧線（Bezier），帶流動條紋
        if ((s.tilt > 0.8 || s.endedAt) && s.grow > 0.01 && s.detach < 1) {
            const dist = Math.hypot(L.x - N.x, L.y - N.y), C = { x: N.x + nd.x * dist * 0.32, y: N.y + nd.y * dist * 0.32 + dist * 0.05 };
            const bz = u => ({ x: (1 - u) * (1 - u) * N.x + 2 * (1 - u) * u * C.x + u * u * L.x, y: (1 - u) * (1 - u) * N.y + 2 * (1 - u) * u * C.y + u * u * L.y });
            const u0 = s.detach, u1 = s.grow, steps = 20, left = [], right = [], mid = [];
            for (let i = 0; i <= steps; i++) {
                const u = lerp(u0, u1, i / steps), p = bz(u), q = bz(Math.min(1, u + 0.01)), o = bz(Math.max(0, u - 0.01));
                let tx = q.x - o.x, ty = q.y - o.y; const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
                const th = lerp(15, 9, u) * sc * (0.88 + 0.12 * Math.sin(Host.t * 28 + u * 14)) * 0.5;
                left.push([p.x - ty * th, p.y + tx * th]); right.push([p.x + ty * th, p.y - tx * th]); mid.push(p);
            }
            ctx.save();
            const gr = ctx.createLinearGradient(N.x, N.y, L.x, L.y); gr.addColorStop(0, 'rgba(255,228,140,.95)'); gr.addColorStop(1, 'rgba(245,170,20,.92)');
            ctx.fillStyle = gr; ctx.beginPath(); left.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); for (let i = right.length - 1; i >= 0; i--) ctx.lineTo(right[i][0], right[i][1]); ctx.closePath(); ctx.fill();
            ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 2.4 * sc; ctx.lineCap = 'round'; ctx.beginPath(); left.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke();
            ctx.setLineDash([16 * sc, 26 * sc]); ctx.lineDashOffset = -Host.t * 520 * sc; ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 3 * sc;
            ctx.beginPath(); mid.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.stroke(); ctx.setLineDash([]);
            if (s.mode === 'mouth' && !s.endedAt) { ctx.strokeStyle = 'rgba(255,226,150,.9)'; ctx.lineWidth = 2 * sc; ctx.beginPath(); ctx.ellipse(L.x, L.y, (10 + 4 * Math.sin(Host.t * 20)) * sc, 4 * sc, 0, 0, TAU); ctx.stroke(); }
            ctx.restore();
        }
        // 酒瓶（傾斜角度依按住狀態動畫）
        const img = bottleSprite(), bs = clamp(0.3 * h / 300, 0.35, 1.6);
        ctx.save(); ctx.translate(N.x, N.y); ctx.rotate(phi); ctx.drawImage(img, -48 * bs, 0, 96 * bs, 300 * bs); ctx.restore();
        const base = { x: N.x - nd.x * 260 * bs, y: N.y - nd.y * 260 * bs };
        drawLabel(ctx, `🍾 ${s.sender}`, clamp(base.x, 50 * sc, w - 50 * sc), clamp(base.y - 18 * sc, 14 * sc, h - 14 * sc), sc);
    }
    function drawDrunk(ctx, now, g, deform, w, h) {
        if (Host.drunk <= 0.01 || !g) return;
        const d = Host.drunk * Face.conf, sc = w / 960;
        for (const c of [g.cheekL, g.cheekR]) {
            const p = warpPoint(deform, c.x, c.y), r = g.faceW * 0.17;
            const gr = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
            gr.addColorStop(0, `rgba(244,63,94,${0.42 * d})`); gr.addColorStop(1, 'rgba(244,63,94,0)');
            ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, TAU); ctx.fill();
        }
        const top = warpPoint(deform, g.skull.x, g.skull.y);
        for (let i = 0; i < 4; i++) { // 醉酒暈眩：繞頭旋轉的星星（頭部座標系中的橢圓軌道）
            const a = Host.t * 2.4 + i * Math.PI / 2, depth = Math.sin(a);
            const ox = Math.cos(a) * g.headRx * 0.95, oy = g.headRy * 0.1 + depth * g.headRy * 0.14;
            const x = top.x + g.right.x * ox + g.up.x * oy, y = top.y + g.right.y * ox + g.up.y * oy;
            sparkle(ctx, x, y, g.faceW * (0.05 + 0.02 * depth), i % 2 ? '#fde047' : '#ffffff', d * (0.65 + 0.35 * depth), a);
        }
        // edit by yanxi - 原始程式碼（v57.4 修改前，保留備查）：「Hic!」直接畫在目前圖層（自拍鏡像顯示時左右顛倒）
        // if (d > 0.5) { ctx.save(); ctx.globalAlpha = (d - 0.5) * 2; ctx.font = `700 ${Math.round(g.faceW * 0.16)}px system-ui,sans-serif`; ctx.fillStyle = '#fde047'; ctx.strokeStyle = '#7c2d12'; ctx.lineWidth = 3 * sc; ctx.textAlign = 'center'; const hx = top.x + g.right.x * g.headRx * 1.05, hy = top.y + g.right.y * g.headRx * 1.05 + Math.sin(Host.t * 3) * 6 * sc; ctx.strokeText('Hic!', hx, hy); ctx.fillText('Hic!', hx, hy); ctx.restore(); }
        // edit by yanxi - 修改後的程式碼（v57.4 方向修正）：同樣的文字改由 Glyphs 繪製（以文字基準點為原點）
        if (d > 0.5) {
            const alpha = (d - 0.5) * 2, fs = Math.round(g.faceW * 0.16), hx = top.x + g.right.x * g.headRx * 1.05, hy = top.y + g.right.y * g.headRx * 1.05 + Math.sin(Host.t * 3) * 6 * sc;
            Glyphs.add(ctx, (c, unflip) => {
                c.translate(hx, hy); unflipAt(c, unflip);
                c.globalAlpha = alpha; c.font = `700 ${fs}px system-ui,sans-serif`; c.fillStyle = '#fde047'; c.strokeStyle = '#7c2d12'; c.lineWidth = 3 * sc; c.textAlign = 'center';
                c.strokeText('Hic!', 0, 0); c.fillText('Hic!', 0, 0);
            });
        }
    }

    // ---------------- 捏捏頭 ----------------
    // edit by yanxi - 新增：摸頭手掌（從上方伸入 → 按住拍動 → 放開離開）
    function stepHeadpat(s, now, dt, g, w, h) {
        const active = !s.endedAt && !!g && Face.conf > 0.25; // 臉部低信心時效果暫停（手掌退開）
        s.enter = clamp(s.enter + (active ? 3.6 : -3.0) * dt, 0, 1);
        if (active) {
            s.patT += dt;
            s.press = 0.5 - 0.5 * Math.cos(TAU * 2.4 * s.patT); // 持續輕拍 ~2.4 Hz
            // edit by yanxi - 原始程式碼（修改前，保留備查）
            // const lp = headLocal(s.x * w, s.y * h, g);
            // s.lx += (clamp(lp.lx, -0.38, 0.38) - s.lx) * (1 - Math.exp(-dt / 0.15));
            // edit by yanxi - 修改後的程式碼（v57.2 同步修復）：手掌在頭頂的左右位置，以觀眾看到的影格計算
            const lpx = s.aim && Number.isFinite(s.aim.headLx) ? s.aim.headLx : clamp(headLocal(s.x * w, s.y * h, g).lx, -0.38, 0.38);
            s.lx += (lpx - s.lx) * (1 - Math.exp(-dt / 0.15));
            const down = s.press > 0.88;
            if (down && !s.wasDown && s.enter > 0.9) {
                const tp = headPoint(g, s.lx, -1), sc = w / 960;
                for (let i = 0; i < 2; i++) Particles.add({ kind: Math.random() < 0.6 ? 'heart' : 'star', attached: true, x: tp.x + rand(-0.5, 0.5) * g.headRx, y: tp.y - rand(0, 0.2) * g.headRy, vx: rand(-40, 40) * sc, vy: rand(-90, -50) * sc, life: rand(0.6, 1), size: rand(7, 11) * sc, color: Math.random() < 0.5 ? '#fb7185' : '#fde047', vr: rand(-2, 2) });
            }
            s.wasDown = down;
        } else s.press *= Math.exp(-dt / 0.1);
        return !(s.endedAt && s.enter <= 0);
    }
    function drawHands(ctx, now, g, deform, w, h) {
        if (!g) return;
        const img = handSprite(), sc = w / 960;
        for (const s of Host.sessions.values()) {
            if (s.effect !== 'headpat' || s.enter <= 0.001) continue;
            const hp = headPoint(g, s.lx, -1), contact = warpPoint(deform, hp.x, hp.y); // 頭頂（已套用形變，手掌貼合被壓扁的頭）
            const scale = (g.headRx * 2 * 1.0) / 190;
            const lift = (1 - s.press) * 0.2 * g.headRy + (1 - easeOut(s.enter)) * (contact.y + 0.4 * h + 170 * scale);
            const hx = contact.x - g.up.x * lift, hy = contact.y - g.up.y * lift;
            // edit by yanxi - 原始程式碼（v57.4 修改前，保留備查）：手掌直接畫在目前圖層（自拍鏡像顯示時手掌左右顛倒）
            // ctx.save(); ctx.translate(hx, hy); ctx.rotate(g.angle); ctx.scale(scale, scale);
            // const ax = 230 - 132, ay = 90 - 146; // 手臂：從袖口往右上方伸出畫面
            // ctx.lineCap = 'round'; ctx.strokeStyle = '#1E40AF'; ctx.lineWidth = 104; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(ax + 0.55 * 2400, ay - 2400); ctx.stroke();
            // ctx.strokeStyle = '#93C5FD'; ctx.lineWidth = 94; ctx.stroke();
            // ctx.drawImage(img, -132, -146);
            // ctx.restore();
            // edit by yanxi - 修改後的程式碼（v57.4 方向修正）：同樣的手掌與手臂改由 Glyphs 繪製（以手掌接觸頭頂的點為原點；
            //   預覽時位置與頭部傾斜角度跟著鏡像，手掌圖案不翻轉）
            const angle = g.angle;
            Glyphs.add(ctx, (c, unflip) => {
                c.translate(hx, hy); c.rotate(angle); c.scale(scale, scale); unflipAt(c, unflip);
                const ax = 230 - 132, ay = 90 - 146; // 手臂：從袖口往右上方伸出畫面
                c.lineCap = 'round'; c.strokeStyle = '#1E40AF'; c.lineWidth = 104; c.beginPath(); c.moveTo(ax, ay); c.lineTo(ax + 0.55 * 2400, ay - 2400); c.stroke();
                c.strokeStyle = '#93C5FD'; c.lineWidth = 94; c.stroke();
                c.drawImage(img, -132, -146);
            });
            drawLabel(ctx, `🖐️ ${s.sender}`, clamp(hx + g.right.x * g.headRx * 1.2, 50 * sc, w - 50 * sc), clamp(hy - g.headRy * 0.35, 14 * sc, h - 14 * sc), sc);
        }
    }

    // ---------------- Emoji 攻擊 ----------------
    // edit by yanxi - 新增：Emoji 投擲（從鏡頭方向飛入場景、追蹤目標錨點、命中判斷、撞擊反應）
    function launchProjectile(s, now) {
        const w = Host.w, h = Host.h; if (!w) return;
        if (Host.projectiles.length >= CFG.maxProjectiles) Host.projectiles.shift();
        // edit by yanxi - 原始程式碼（修改前，保留備查）
        // const tx = s.x * w, ty = s.y * h;
        // edit by yanxi - 修改後的程式碼（v57.2 同步修復）：放開位置以觀眾看到的影格換算到目前影格，命中判斷仍在撞擊當下由主播端決定
        const ap = aimPoint(s, w, h), tx = ap.x, ty = ap.y;
        const power = 0.45 + 0.55 * clamp((now - s.startedAt) / 900, 0, 1); // 按越久丟越用力
        const fx = clamp(tx + rand(-0.3, 0.3) * w, -0.05 * w, 1.05 * w);
        Host.projectiles.push({ emoji: s.emoji, sender: s.sender, anchor: makeAnchor(tx, ty, now, w, h), fx, fy: h * 1.15, t0: now, dur: lerp(560, 420, power), power, spin: rand(-1, 1) * 7, size: 0.085 * w });
        Body.demand(now, CFG.bodyDemandMs);
    }
    function projectileTarget(pr, now, w, h, deform, T) {
        const r = resolveAnchor(pr.anchor, now, w, h);
        let p = { x: r.x, y: r.y };
        if (pr.anchor.kind === 'face' && deform) p = warpPoint(deform, p.x, p.y);
        const world = pr.anchor.kind === 'screen' ? p : applyMatrix(T, p.x, p.y);
        return { raw: { x: r.x, y: r.y }, world };
    }
    function stepProjectiles(now, w, h, g, deform) {
        const keep = [];
        for (const pr of Host.projectiles) {
            const u = (now - pr.t0) / pr.dur;
            if (u < 1) { keep.push(pr); continue; }
            const tg = projectileTarget(pr, now, w, h, deform, null);
            const hit = Body.isPerson(tg.raw.x, tg.raw.y, w, h, now, g) === true; // 命中判斷依撞擊當下的實際人物位置（分割遮罩／估計），不知道就不算命中
            impact(pr, tg.raw, hit, now, w, h);
        }
        Host.projectiles = keep;
    }
    function drawProjectiles(ctx, now, w, h, deform, T) {
        for (const pr of Host.projectiles) {
            const u = clamp((now - pr.t0) / pr.dur, 0, 1), tg = projectileTarget(pr, now, w, h, deform, T).world;
            const cx = (pr.fx + tg.x) / 2, cy = Math.min(pr.fy, tg.y) - 0.22 * h;
            const e = 1 - (1 - u) * (1 - u);
            const x = (1 - e) * (1 - e) * pr.fx + 2 * (1 - e) * e * cx + e * e * tg.x, y = (1 - e) * (1 - e) * pr.fy + 2 * (1 - e) * e * cy + e * e * tg.y;
            const s = pr.size * lerp(2.4, 1, Math.pow(u, 0.8)); // 從鏡頭（觀眾）方向往場景飛：由大變小
            // edit by yanxi - 原始程式碼（v57.4 修改前，保留備查）：飛行中的 Emoji 直接畫在目前圖層（自拍鏡像顯示時左右顛倒）
            // ctx.save(); ctx.translate(x, y); ctx.rotate(pr.spin * u);
            // ctx.globalAlpha = 0.25; ctx.fillStyle = '#000'; ctx.beginPath(); ctx.ellipse(0, s * 0.55, s * 0.36, s * 0.1, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
            // ctx.drawImage(emojiSprite(pr.emoji), -s / 2, -s / 2, s, s); ctx.restore();
            // edit by yanxi - 修改後的程式碼（v57.4 方向修正）：同樣的影子與 Emoji 改由 Glyphs 繪製（以 Emoji 中心為原點）
            const rot = pr.spin * u, img = emojiSprite(pr.emoji);
            Glyphs.add(ctx, (c, unflip) => {
                c.translate(x, y); c.rotate(rot); unflipAt(c, unflip);
                c.globalAlpha = 0.25; c.fillStyle = '#000'; c.beginPath(); c.ellipse(0, s * 0.55, s * 0.36, s * 0.1, 0, 0, TAU); c.fill(); c.globalAlpha = 1;
                c.drawImage(img, -s / 2, -s / 2, s, s);
            });
        }
    }
    function impact(pr, at, hit, now, w, h) {
        const sc = w / 960, x = at.x, y = at.y, P = pr.power;
        const burst = (n, mk) => { for (let i = 0; i < n; i++) Particles.add(mk(i)); };
        const dropMk = (color, speed, attached) => () => ({ kind: 'drop', attached, x, y, vx: rand(-1, 1) * speed * sc, vy: rand(-1.1, 0.3) * speed * sc, ay: 900 * sc, drag: 0.8, life: rand(0.4, 0.8), size: rand(2.5, 6) * sc, color });
        if (!hit) { // 沒打中：Emoji 彈開掉落，不晃動
            Particles.add({ kind: 'emoji', emoji: pr.emoji, x, y, vx: rand(-260, 260) * sc, vy: rand(-320, -180) * sc, ay: 1200 * sc, vr: rand(-9, 9), life: 1.1, size: pr.size, fadeFrom: 0.6 });
            burst(6, () => ({ kind: 'star', x, y, vx: rand(-120, 120) * sc, vy: rand(-160, -20) * sc, ay: 300 * sc, life: 0.5, size: 6 * sc, color: '#e2e8f0' }));
            return;
        }
        const dirX = (at.x - pr.fx) || rand(-1, 1);
        Shake.impulse(dirX, P * (pr.emoji === 'heart' ? 0.45 : pr.emoji === 'ice' || pr.emoji === 'fish' ? 1.1 : 1), w); // 只有主播人物晃動
        const anchor = makeAnchor(x, y, now, w, h), R = (0.05 + 0.03 * P) * w;
        switch (pr.emoji) {
            case 'tomato':
                Decals.add('splat', anchor, R, 2600);
                Particles.add({ kind: 'emoji', emoji: 'tomato', attached: true, squish: true, x, y, vx: 0, vy: 0, life: 0.28, size: pr.size * 1.1, fadeFrom: 0.2 });
                burst(18, dropMk('#e63946', 380, true)); burst(8, () => ({ kind: 'seed', attached: true, x, y, vx: rand(-200, 200) * sc, vy: rand(-260, 0) * sc, ay: 800 * sc, life: 0.7, size: 3 * sc, color: '#fde047', rot: rand(0, 3) }));
                Particles.add({ kind: 'text', text: 'SPLAT!', x, y: y - R * 1.3, vx: 0, vy: 0, life: 0.75, size: 34 * sc, color: '#fecaca', stroke: '#7f1d1d', rot: rand(-0.2, 0.2) });
                break;
            case 'egg':
                Decals.add('yolk', anchor, R * 0.9, 2800);
                Particles.add({ kind: 'shell', x: x - 8 * sc, y, vx: -140 * sc, vy: -220 * sc, ay: 1100 * sc, vr: -6, life: 0.9, size: pr.size * 0.32 });
                Particles.add({ kind: 'shell', flip: true, x: x + 8 * sc, y, vx: 150 * sc, vy: -200 * sc, ay: 1100 * sc, vr: 6, life: 0.9, size: pr.size * 0.32 });
                burst(10, dropMk('rgba(254,243,199,.95)', 300, true));
                burst(3, () => ({ kind: 'drip', attached: true, x: x + rand(-R, R) * 0.5, y: y + R * 0.4, vx: 0, vy: 30 * sc, life: 2.2, size: 4.5 * sc, color: 'rgba(251,191,36,.9)', seed: rand(0, 6) }));
                Particles.add({ kind: 'text', text: 'CRACK!', x, y: y - R * 1.3, vx: 0, vy: 0, life: 0.75, size: 30 * sc, color: '#fef3c7', stroke: '#92400e', rot: rand(-0.2, 0.2) });
                break;
            case 'poop':
                Decals.add('poop', anchor, R * 0.85, 2600);
                burst(12, dropMk('#7c4a1e', 320, true));
                burst(4, i => ({ kind: 'stink', attached: true, x: x + (i - 1.5) * 14 * sc, y: y - R * 0.6, vx: 0, vy: -40 * sc, life: 1.4, size: 22 * sc, color: 'rgba(132,204,22,.75)', seed: i }));
                Particles.add({ kind: 'text', text: 'EWW!', x, y: y - R * 1.3, vx: 0, vy: 0, life: 0.8, size: 30 * sc, color: '#d9f99d', stroke: '#365314', rot: rand(-0.2, 0.2) });
                break;
            case 'clown':
                Particles.add({ kind: 'emoji', emoji: 'clown', x, y, vx: rand(-1, 1) * 200 * sc, vy: -420 * sc, ay: 1200 * sc, vr: rand(-10, 10), life: 1.1, size: pr.size, fadeFrom: 0.6 });
                burst(26, () => ({ kind: 'confetti', x, y, vx: rand(-320, 320) * sc, vy: rand(-420, -60) * sc, ay: 700 * sc, drag: 1.2, vr: rand(-10, 10), life: rand(0.8, 1.3), size: rand(6, 10) * sc, color: ['#ef4444', '#facc15', '#22c55e', '#3b82f6', '#ec4899'][Math.floor(rand(0, 5))], seed: rand(0, 6) }));
                Particles.add({ kind: 'text', text: 'HONK!', x, y: y - R * 1.3, vx: 0, vy: 0, life: 0.8, size: 34 * sc, color: '#fde047', stroke: '#b91c1c', rot: rand(-0.25, 0.25) });
                break;
            case 'fish':
                Decals.add('water', anchor, R * 0.8, 2200);
                Particles.add({ kind: 'emoji', emoji: 'fish', x, y, vx: rand(-1, 1) * 240 * sc, vy: -360 * sc, ay: 1200 * sc, vr: rand(-12, 12), life: 1.1, size: pr.size, fadeFrom: 0.6 });
                burst(16, dropMk('rgba(125,211,252,.9)', 380, true));
                Particles.add({ kind: 'text', text: 'SLAP!', x, y: y - R * 1.3, vx: 0, vy: 0, life: 0.75, size: 34 * sc, color: '#bae6fd', stroke: '#0c4a6e', rot: rand(-0.2, 0.2) });
                break;
            case 'banana':
                Particles.add({ kind: 'emoji', emoji: 'banana', x, y, vx: rand(-1, 1) * 260 * sc, vy: -380 * sc, ay: 1200 * sc, vr: rand(10, 16) * (Math.random() < 0.5 ? -1 : 1), life: 1.1, size: pr.size, fadeFrom: 0.6 });
                burst(8, () => ({ kind: 'star', attached: true, x, y, vx: rand(-200, 200) * sc, vy: rand(-220, -40) * sc, ay: 300 * sc, life: 0.6, size: rand(6, 10) * sc, color: '#fde047', vr: rand(-4, 4) }));
                Particles.add({ kind: 'text', text: 'BONK!', x, y: y - R * 1.3, vx: 0, vy: 0, life: 0.75, size: 34 * sc, color: '#fef08a', stroke: '#854d0e', rot: rand(-0.2, 0.2) });
                break;
            case 'ice':
                Decals.add('frost', anchor, R * 0.8, 2400);
                burst(14, () => ({ kind: 'shard', x, y, vx: rand(-340, 340) * sc, vy: rand(-380, -40) * sc, ay: 1000 * sc, vr: rand(-10, 10), life: rand(0.6, 1), size: rand(6, 13) * sc, color: 'rgba(186,230,253,.9)' }));
                burst(8, () => ({ kind: 'star', attached: true, x: x + rand(-R, R) * 0.6, y: y + rand(-R, R) * 0.6, vx: 0, vy: -10 * sc, life: 0.8, size: rand(5, 9) * sc, color: '#ffffff', vr: rand(-2, 2) }));
                Particles.add({ kind: 'text', text: 'CLINK!', x, y: y - R * 1.3, vx: 0, vy: 0, life: 0.75, size: 30 * sc, color: '#e0f2fe', stroke: '#075985', rot: rand(-0.2, 0.2) });
                break;
            case 'heart':
                burst(12, () => ({ kind: 'heart', attached: true, x: x + rand(-10, 10) * sc, y, vx: rand(-140, 140) * sc, vy: rand(-230, -80) * sc, ay: -40 * sc, drag: 1, vr: rand(-2, 2), life: rand(0.9, 1.4), size: rand(8, 14) * sc, color: ['#f472b6', '#fb7185', '#f9a8d4'][Math.floor(rand(0, 3))] }));
                burst(6, () => ({ kind: 'star', attached: true, x, y, vx: rand(-160, 160) * sc, vy: rand(-200, -40) * sc, life: 0.6, size: 7 * sc, color: '#fce7f3', vr: 2 }));
                break;
            default: break;
        }
    }
    function drawAims(ctx, now, w, h) {
        const sc = w / 960;
        for (const s of Host.sessions.values()) {
            if (s.effect !== 'emoji' || s.endedAt) continue;
            // edit by yanxi - 原始程式碼（修改前，保留備查）
            // const x = s.x * w, y = s.y * h, charge = clamp((now - s.startedAt) / 900, 0, 1), r = (20 + 6 * Math.sin(Host.t * 8)) * sc;
            // edit by yanxi - 修改後的程式碼（v57.2 同步修復）：準心跟著對齊後的目標（主播移動時仍停在觀眾瞄準的身體位置）
            const ap = aimPoint(s, w, h), x = ap.x, y = ap.y, charge = clamp((now - s.startedAt) / 900, 0, 1), r = (20 + 6 * Math.sin(Host.t * 8)) * sc;
            ctx.save(); ctx.lineWidth = 4 * sc; ctx.strokeStyle = 'rgba(15,23,42,.55)'; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
            ctx.lineWidth = 2 * sc; ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
            for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55); ctx.lineTo(x + Math.cos(a) * r * 1.35, y + Math.sin(a) * r * 1.35); ctx.stroke(); }
            ctx.strokeStyle = '#f43f5e'; ctx.lineWidth = 4 * sc; ctx.beginPath(); ctx.arc(x, y, r * 1.6, -Math.PI / 2, -Math.PI / 2 + TAU * charge); ctx.stroke();
            // edit by yanxi - 原始程式碼（v57.4 修改前，保留備查）：準心旁的 Emoji 直接畫在目前圖層（自拍鏡像顯示時左右顛倒）
            // ctx.drawImage(emojiSprite(s.emoji), x + r * 1.4, y - r * 2.4, 34 * sc, 34 * sc);
            // edit by yanxi - 修改後的程式碼（v57.4 方向修正）：同樣的 Emoji 改由 Glyphs 繪製（以圖示中心為原點；準心圓圈本身左右對稱，維持原樣）
            const icon = emojiSprite(s.emoji), ix = x + r * 1.4 + 17 * sc, iy = y - r * 2.4 + 17 * sc;
            Glyphs.add(ctx, (c, unflip) => { c.translate(ix, iy); unflipAt(c, unflip); c.drawImage(icon, -17 * sc, -17 * sc, 34 * sc, 34 * sc); });
            ctx.restore();
            drawLabel(ctx, s.sender, clamp(x, 50 * sc, w - 50 * sc), clamp(y + r * 2.4, 14 * sc, h - 14 * sc), sc);
        }
    }

    // ==================================================================
    // 9. 主播端每幀合成（由 independent-media-v43.js 的既有 drawCameraFrame 呼叫）
    // ==================================================================
    // edit by yanxi - 新增：主播端合成管線（唯一的繪製流程；沒有特效時與原本完全相同）
    function composeHostFrame(o) {
        const { ctx, canvas, video, width: w, height: h, now, drawFilter } = o;
        ctx.drawImage(video, 0, 0, w, h);
        Host.lastComposeAt = now;
        if (Host.w !== w || Host.h !== h) { Host.w = w; Host.h = h; Plate.reset(); Tri.idx = null; }
        const gap = Host.lastFrameAt ? now - Host.lastFrameAt : 0;
        // edit by yanxi - 原始程式碼（修改前，保留備查）
        // const dt = clamp(gap / 1000, 0, 0.1);
        // edit by yanxi - 修改後的程式碼（v57.2 同步修復）：動畫依實際經過時間推進；上限放寬到 0.25 秒（彈簧以子步積分），
        //   輸出低於 10 FPS 時動畫速度不再變慢
        const dt = clamp(gap / 1000, 0, 0.25);
        Host.lastFrameAt = now; Host.dt = dt;
        // 主執行緒卡住（例如第一次載入模型、分頁切回前景）期間，排隊中的封包還沒被處理；
        // 暫停逾時計時，避免把仍在按住的互動誤判為「已放開」。
        if (gap > 400) for (const s of Host.sessions.values()) s.lastPacket += gap;
        if (!Host.hasState(now)) { if (drawFilter) drawFilter(); updateClearButton(now); return; } // 無特效：零額外成本
        let deform = null, T = null, g = null, mask = null;
        try {
            Host.t += dt;
            Face.frame(now, w, h, dt);
            g = Face.geom;
            Doodle.replay(now, w, h);
            stepSessions(now, dt, g, w, h);
            Squash.step(dt); Shake.step(dt);
            Particles.step(now, dt, w, h, g);
            Decals.prune(now); Doodle.prune(now);
            deform = Squash.build(g, w, h);
            stepProjectiles(now, w, h, g, deform);
            if (deform) {                                              // 1) 頭部局部形變（有分割遮罩時：只形變人物、背景板補洞）
                const seg = Body.maskFresh(now) && Plate.valid ? { mask: Body.mask, dilated: Body.dil, w, h } : null;
                Warp.apply(ctx, canvas, deform, seg);
            }
            if (Shake.active) T = applyPersonShake(ctx, canvas, video, w, h, now, g); // 2) 只晃動人物
            if (Decals.list.some(d => d.kind === 'wet')) mask = Body.personMask(now, w, h, g);
        } catch (error) { logOnce(error); }
        const withPerson = fn => { // 附著在人物身上的圖層：套用人物晃動矩陣
            ctx.save();
            try { if (T) ctx.transform(T.a, T.b, T.c, T.d, T.e, T.f); fn(); } catch (error) { logOnce(error); } finally { ctx.restore(); }
        };
        if (drawFilter) withPerson(() => { if (deform) squashAffine(ctx, deform); drawFilter(); }); // 3) 既有 AR 濾鏡跟著人物晃動、頭部壓扁
        const sc = w / 960;
        withPerson(() => { // 4) 附著在人物上的特效
            Decals.draw(ctx, now, w, h, deform, mask);
            Doodle.draw(ctx, now, w, h, deform);
            drawDrunk(ctx, now, g, deform, w, h);
            Particles.draw(ctx, true, sc);
            drawHands(ctx, now, g, deform, w, h);
        });
        ctx.save();
        try { // 5) 場景中的物件（酒瓶、飛行中的 Emoji、準心、名稱標籤）
            for (const s of Host.sessions.values()) if (s.effect === 'pour') drawPour(ctx, s, now, g, deform, T, w, h);
            Particles.draw(ctx, false, sc);
            drawProjectiles(ctx, now, w, h, deform, T);
            drawAims(ctx, now, w, h);
            for (const s of Host.sessions.values()) if (s.effect === 'doodle' && !s.endedAt && s.stroke) {
                let last = null; for (let i = s.stroke.pts.length - 1; i >= 0 && !last; i--) last = s.stroke.pts[i];
                const r = last && Face.geom && resolveFaceAnchor(last, w, h);
                if (r) drawLabel(ctx, `✍️ ${s.sender}`, clamp(r.x, 50 * sc, w - 50 * sc), clamp(r.y - 26 * sc, 14 * sc, h - 14 * sc), sc);
            }
        } catch (error) { logOnce(error); } finally { ctx.restore(); }
        updateClearButton(now);
    }
    function logOnce(error) { if (!Host.errorLogged) { Host.errorLogged = true; console.error('[LiveCastInteractive] effect compose error (stream continues without the failing layer)', error); } }

    // edit by yanxi - 新增：Face Mesh 需求判斷（即使濾鏡為 none，互動特效仍可啟動臉部追蹤）
    function needsFaceTracking(now) {
        if (deps.getRole() !== 'host') return false;
        return now < Host.faceDemandUntil || Host.sessions.size > 0 || Doodle.strokes.length > 0 || Host.projectiles.length > 0
            || Decals.hasFace() || Host.drunk > 0.01 || Squash.active;
    }
    // edit by yanxi - 新增（v57.2 同步修復）：建立 Pose 模型的短暫期間隔離舊版 Face Mesh 的全域 `Module`（原因見 Body.load）
    async function isolateLegacyModule() {
        if (typeof window.Module === 'undefined') return () => {};
        Body.exclusiveUntil = nowMs() + 15000; // 暫停 Face Mesh 送出新的推論
        for (let i = 0; i < 40 && deps.isFaceMeshBusy && deps.isFaceMeshBusy(); i++) await new Promise(r => setTimeout(r, 25));
        const saved = window.Module; window.Module = undefined;
        return () => { if (typeof window.Module === 'undefined') window.Module = saved; Body.exclusiveUntil = 0; };
    }
    function faceDetectInterval(now, filterOn) {
        // edit by yanxi - 新增（v57.2 同步修復）：隔離期間不送出 Face Mesh 推論
        if (now < (Body.exclusiveUntil || 0)) return 1e9;
        if (!needsFaceTracking(now)) return 80; // 原本濾鏡的節流間隔，不改變既有行為
        const base = IS_MOBILE ? 95 : 55;       // 手機降低推論頻率
        return clamp(Math.max(base, Face.latency * 1.25), base, 220);
    }

    function resetHost() {
        Host.sessions.clear(); Host.timedOut.clear(); Host.projectiles = []; Host.drunk = 0; Host.faceDemandUntil = 0; Host.w = 0; Host.h = 0; Host.lastFrameAt = 0;
        Doodle.reset(); Decals.reset(); Particles.reset(); Shake.reset(); Squash.reset(); Face.reset(); Body.reset(); Plate.reset(); Tri.idx = null;
        // edit by yanxi - 新增（v57.2 同步修復）：清除影格歷史；已結束 session 紀錄保留（60 秒），主播重開鏡頭後重送的舊 start 也不會再執行
        FaceHist.reset(); Diag.sessions.clear();
        updateClearButton(nowMs(), true);
    }
    function clearAllEffects() {
        const now = nowMs();
        for (const s of Host.sessions.values()) if (!s.endedAt) endSession(s, now, true);
        Host.timedOut.clear(); Host.projectiles = []; Host.drunk = 0; Doodle.reset(); Decals.reset(); Particles.reset(); Shake.reset();
    }
    function updateClearButton(now, force) {
        const b = Host.clearBtn; if (!b || (!force && now - Host.clearCheckAt < 400)) return;
        Host.clearCheckAt = now;
        const show = deps.getRole() === 'host' && deps.isHostStreaming() && Host.hasPersistent();
        if (b.hidden === show) b.hidden = !show;
    }

    // ==================================================================
    // 10. 觀眾端：選單、工具列、Pointer Events、正規化座標、事件送出
    // ==================================================================
    const PREVIEWS = {
        pour: `<svg viewBox="0 0 120 80" class="lc-ix-svg"><circle cx="46" cy="44" r="24" fill="#ffd9b8" stroke="#e3a77b" stroke-width="2"/><circle cx="38" cy="39" r="2.4" fill="#3b2a1a"/><circle cx="54" cy="39" r="2.4" fill="#3b2a1a"/><ellipse cx="46" cy="52" rx="6" ry="5" fill="#7a2e2e"/><ellipse cx="35" cy="48" rx="4" ry="2.2" fill="#fb7185" opacity=".55"/><ellipse cx="57" cy="48" rx="4" ry="2.2" fill="#fb7185" opacity=".55"/><g class="lc-ix-p-bottle"><g transform="translate(86 14) rotate(-118)"><rect x="-6" y="0" width="12" height="16" rx="3" fill="#d4a017"/><path d="M-6 16 L-6 22 Q-13 26 -13 34 L-13 58 Q-13 62 -9 62 L9 62 Q13 62 13 58 L13 34 Q13 26 6 22 L6 16 Z" fill="#1f8a55" stroke="#0b3d24" stroke-width="1.5"/></g></g><path class="lc-ix-p-stream" d="M76 20 Q60 26 48 50" fill="none" stroke="#f5b301" stroke-width="4" stroke-linecap="round"/><circle class="lc-ix-p-bubble b1" cx="40" cy="48" r="3" fill="none" stroke="#fff" stroke-width="1.2"/><circle class="lc-ix-p-bubble b2" cx="52" cy="48" r="2.2" fill="none" stroke="#fff" stroke-width="1.2"/><circle class="lc-ix-p-bubble b3" cx="46" cy="48" r="2.6" fill="none" stroke="#fff" stroke-width="1.2"/></svg>`,
        headpat: `<svg viewBox="0 0 120 80" class="lc-ix-svg"><g class="lc-ix-p-head"><ellipse cx="60" cy="52" rx="24" ry="22" fill="#ffd9b8" stroke="#e3a77b" stroke-width="2"/><path d="M38 44 Q42 26 60 28 Q78 26 82 44 Q70 36 60 38 Q50 36 38 44Z" fill="#4b3621"/><path d="M50 52 q3 -3 6 0 M64 52 q3 -3 6 0" stroke="#3b2a1a" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M55 61 q5 4 10 0" stroke="#7a2e2e" stroke-width="2" fill="none" stroke-linecap="round"/><ellipse cx="47" cy="59" rx="4" ry="2" fill="#fb7185" opacity=".6"/><ellipse cx="73" cy="59" rx="4" ry="2" fill="#fb7185" opacity=".6"/></g><g class="lc-ix-p-hand"><path d="M78 4 L96 -10" stroke="#93c5fd" stroke-width="12" stroke-linecap="round"/><rect x="46" y="10" width="36" height="20" rx="9" fill="#ffcc4d" stroke="#a86412" stroke-width="2"/><rect x="36" y="12" width="20" height="6" rx="3" fill="#ffcc4d" stroke="#a86412" stroke-width="1.5"/><rect x="34" y="18" width="22" height="6" rx="3" fill="#ffcc4d" stroke="#a86412" stroke-width="1.5"/><rect x="36" y="24" width="20" height="6" rx="3" fill="#ffcc4d" stroke="#a86412" stroke-width="1.5"/></g></svg>`,
        doodle: `<svg viewBox="0 0 120 80" class="lc-ix-svg"><g class="lc-ix-p-face"><ellipse cx="60" cy="42" rx="26" ry="30" fill="#ffd9b8" stroke="#e3a77b" stroke-width="2"/><circle cx="51" cy="36" r="2.4" fill="#3b2a1a"/><circle cx="69" cy="36" r="2.4" fill="#3b2a1a"/><path d="M54 55 q6 4 12 0" stroke="#7a2e2e" stroke-width="2" fill="none" stroke-linecap="round"/><path class="lc-ix-p-heart" d="M70 50 C66 44 74 41 75 46 C76 41 84 44 80 50 L75 55 Z" fill="none" stroke="#ef4444" stroke-width="2.4" stroke-linejoin="round"/><path class="lc-ix-p-line" d="M44 46 l-5 3 m8 -1 l-5 3" stroke="#2563eb" stroke-width="2" stroke-linecap="round"/></g><text class="lc-ix-p-pen" x="82" y="58" font-size="16">✍️</text></svg>`,
        emoji: `<svg viewBox="0 0 120 80" class="lc-ix-svg"><rect x="0" y="0" width="120" height="80" fill="#22324a" opacity=".35"/><g class="lc-ix-p-person"><circle cx="66" cy="34" r="15" fill="#ffd9b8" stroke="#e3a77b" stroke-width="2"/><path d="M40 80 Q42 54 66 52 Q90 54 92 80Z" fill="#6366f1"/><circle cx="61" cy="32" r="1.8" fill="#3b2a1a"/><circle cx="71" cy="32" r="1.8" fill="#3b2a1a"/></g><text class="lc-ix-p-tomato" x="4" y="76" font-size="18">🍅</text><g class="lc-ix-p-splat"><circle cx="64" cy="36" r="7" fill="#d62828" opacity=".85"/><circle cx="56" cy="30" r="2" fill="#d62828"/><circle cx="73" cy="42" r="2.2" fill="#d62828"/></g></svg>`
    };

    const Viewer = {
        tool: null, opts: { color: 'red', size: 6, emoji: 'tomato' }, active: null, seq: 0,
        el: {}, attachTimer: 0, ghostFadeTimer: 0, built: false,
        init() {
            this.buildToolbar(); this.buildCapture(); this.hydrateMenu();
            window.addEventListener('blur', () => this.endActive('blur'));
            document.addEventListener('visibilitychange', () => { if (document.hidden) this.endActive('hidden'); });
            window.addEventListener('pagehide', () => this.exit('pagehide'));
            if (deps.giftMenu) new MutationObserver(() => { if (deps.giftMenu.classList.contains('open') && this.tool) this.exit('menu'); })
                .observe(deps.giftMenu, { attributes: true, attributeFilter: ['class'] });
        },
        hydrateMenu() {
            document.querySelectorAll('.lc-ix-choice[data-ix-effect]').forEach(btn => {
                const effect = btn.getAttribute('data-ix-effect');
                const preview = btn.querySelector('.lc-ix-preview');
                if (preview && PREVIEWS[effect]) preview.innerHTML = PREVIEWS[effect];
                btn.addEventListener('click', () => this.select(effect));
            });
        },
        buildToolbar() {
            const host = deps.videoContainer; if (!host) return;
            const bar = document.createElement('div');
            bar.className = 'lc-ix-toolbar'; bar.hidden = true; bar.setAttribute('role', 'toolbar'); bar.setAttribute('aria-label', 'AR 互動特效工具列');
            bar.innerHTML = `
                <div class="lc-ix-bar-main">
                    <span class="lc-ix-bar-icon" aria-hidden="true"></span>
                    <div class="lc-ix-bar-text"><strong class="lc-ix-bar-name"></strong><span class="lc-ix-bar-hint" role="status" aria-live="polite"></span></div>
                    <button type="button" class="lc-ix-exit" title="結束互動特效" aria-label="結束互動特效">✕</button>
                </div>
                <div class="lc-ix-bar-options" data-tool="doodle" hidden>
                    <div class="lc-ix-swatches" role="radiogroup" aria-label="畫筆顏色">
                        <button type="button" class="lc-ix-swatch" data-color="red" role="radio" aria-checked="true" title="紅色畫筆" aria-label="紅色畫筆"></button>
                        <button type="button" class="lc-ix-swatch" data-color="blue" role="radio" aria-checked="false" title="藍色畫筆" aria-label="藍色畫筆"></button>
                        <button type="button" class="lc-ix-swatch" data-color="black" role="radio" aria-checked="false" title="黑色畫筆" aria-label="黑色畫筆"></button>
                        <button type="button" class="lc-ix-swatch" data-color="pink" role="radio" aria-checked="false" title="粉紅色畫筆" aria-label="粉紅色畫筆"></button>
                    </div>
                    <label class="lc-ix-size"><span>粗細</span><input type="range" min="2" max="16" step="1" value="6" aria-label="畫筆粗細"></label>
                    <button type="button" class="lc-ix-clear">清除塗鴉</button>
                </div>
                <div class="lc-ix-bar-options" data-tool="emoji" hidden>
                    <div class="lc-ix-emojis" role="radiogroup" aria-label="選擇 Emoji">
                        ${Object.keys(EMOJIS).map((k, i) => `<button type="button" class="lc-ix-emoji" data-emoji="${k}" role="radio" aria-checked="${i === 0}" title="${EMOJI_NAMES[k]}" aria-label="${EMOJI_NAMES[k]}">${EMOJIS[k]}</button>`).join('')}
                    </div>
                </div>`;
            host.appendChild(bar);
            this.el.bar = bar; this.el.icon = bar.querySelector('.lc-ix-bar-icon'); this.el.name = bar.querySelector('.lc-ix-bar-name'); this.el.hint = bar.querySelector('.lc-ix-bar-hint');
            bar.querySelector('.lc-ix-exit').addEventListener('click', () => this.exit('button'));
            bar.querySelectorAll('.lc-ix-swatch').forEach(b => b.addEventListener('click', () => {
                this.opts.color = b.dataset.color; bar.querySelectorAll('.lc-ix-swatch').forEach(x => x.setAttribute('aria-checked', String(x === b)));
            }));
            bar.querySelector('.lc-ix-size input').addEventListener('input', e => { this.opts.size = clamp(Number(e.target.value) || 6, 2, 16); });
            bar.querySelector('.lc-ix-clear').addEventListener('click', () => this.clearDoodles());
            bar.querySelectorAll('.lc-ix-emoji').forEach(b => b.addEventListener('click', () => {
                this.opts.emoji = b.dataset.emoji; bar.querySelectorAll('.lc-ix-emoji').forEach(x => x.setAttribute('aria-checked', String(x === b)));
                if (this.tool === 'emoji') this.el.icon.textContent = EMOJIS[this.opts.emoji];
                if (this.el.cursorIcon && this.tool === 'emoji') this.el.cursorIcon.textContent = EMOJIS[this.opts.emoji];
            }));
            // 工具列本身不可觸發頁面捲動
            bar.addEventListener('touchmove', e => { if (e.target.type !== 'range') e.preventDefault(); }, { passive: false });
        },
        buildCapture() {
            const cap = document.createElement('div');
            cap.className = 'lc-ix-capture'; cap.setAttribute('aria-hidden', 'true');
            cap.innerHTML = '<canvas class="lc-ix-ghost"></canvas><div class="lc-ix-cursor"><span class="lc-ix-cursor-ring"></span><span class="lc-ix-cursor-icon"></span></div>';
            this.el.capture = cap; this.el.ghost = cap.querySelector('.lc-ix-ghost'); this.el.gctx = this.el.ghost.getContext('2d');
            this.el.cursor = cap.querySelector('.lc-ix-cursor'); this.el.cursorIcon = cap.querySelector('.lc-ix-cursor-icon');
            cap.addEventListener('pointerdown', e => this.onDown(e));
            cap.addEventListener('pointermove', e => this.onMove(e));
            cap.addEventListener('pointerup', e => this.onUp(e));
            cap.addEventListener('pointercancel', e => { if (this.active && e.pointerId === this.active.pointerId) this.endActive('cancel'); });
            cap.addEventListener('lostpointercapture', e => { if (this.active && e.pointerId === this.active.pointerId) this.endActive('lost'); });
            cap.addEventListener('pointerleave', () => { if (!this.active) this.el.cursor.classList.remove('is-visible'); });
            cap.addEventListener('contextmenu', e => e.preventDefault());
            cap.addEventListener('touchstart', e => e.preventDefault(), { passive: false }); // 手機：不可因 touch 造成頁面滑動或長按選單
            cap.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
        },
        socketReady() { const s = deps.getSocket(); return !!s && s.readyState === WebSocket.OPEN && deps.isRoomReady(); },
        hostVideo() { const m = deps.getHostMedia(); const v = m && m.video; return v && v.srcObject && v.srcObject.getVideoTracks && v.srcObject.getVideoTracks().length ? v : null; },
        select(effect) {
            if (!EFFECT_TYPES.includes(effect) || deps.getRole() === 'host') return;
            // edit by yanxi - 新增（v58 互動權限）：主播關閉互動時不可選擇特效
            if (!Perm.allowed) { deps.toast(PERM_TEXT.disabled); Perm.render(); return; }
            if (!deps.canInteract('登入或註冊後才能使用 AR 互動特效。')) return;
            if (!this.hostVideo()) { deps.toast('主播尚未開啟鏡頭，暫時無法使用 AR 互動特效。'); return; }
            this.endActive('switch');
            this.tool = effect;
            deps.closeGiftMenu();
            const bar = this.el.bar;
            if (bar) {
                bar.hidden = false; bar.dataset.tool = effect;
                this.el.icon.textContent = effect === 'emoji' ? EMOJIS[this.opts.emoji] : EFFECT_ICONS[effect];
                this.el.name.textContent = EFFECT_LABELS[effect];
                this.setHint(EFFECT_HINTS[effect]);
                bar.querySelectorAll('.lc-ix-bar-options').forEach(o => { o.hidden = o.dataset.tool !== effect; });
            }
            this.el.cursorIcon.textContent = effect === 'emoji' ? EMOJIS[this.opts.emoji] : EFFECT_ICONS[effect];
            this.el.capture.dataset.tool = effect;
            document.querySelectorAll('.lc-ix-choice[data-ix-effect]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.ixEffect === effect)));
            this.attach();
            clearInterval(this.attachTimer); this.attachTimer = setInterval(() => this.attach(), 600);
        },
        exit(reason) {
            this.endActive(reason || 'exit');
            if (!this.tool) return;
            this.tool = null; clearInterval(this.attachTimer); this.attachTimer = 0;
            // edit by yanxi - 新增（v57.2 同步修復）：停止影格追蹤
            ViewLag.stop();
            if (this.el.capture) { this.el.capture.remove(); this.el.cursor.classList.remove('is-visible', 'is-pressing'); }
            if (this.el.bar) this.el.bar.hidden = true;
            this.clearGhost();
            document.querySelectorAll('.lc-ix-choice[data-ix-effect]').forEach(b => b.setAttribute('aria-pressed', 'false'));
        },
        setHint(text) { if (this.el.hint && this.el.hint.dataset.source !== text) { this.el.hint.dataset.source = text; this.el.hint.textContent = text; } },
        attach() {
            if (!this.tool) return;
            if (!deps.isRoomReady() || deps.getRole() === 'host') { this.exit('role'); return; }
            const media = deps.getHostMedia(), card = media && media.card;
            if (!card || !card.isConnected || !this.hostVideo()) { this.endActive('no-video'); this.el.capture.remove(); this.setHint('主播尚未開啟鏡頭'); return; }
            if (this.el.capture.parentNode !== card) card.appendChild(this.el.capture);
            // edit by yanxi - 新增（v57.2 同步修復）：追蹤主播影片實際顯示的影格（captureTime），估計畫面延遲
            ViewLag.start(this.hostVideo());
            if (!this.active) this.setHint(EFFECT_HINTS[this.tool]);
        },
        // edit by yanxi - 新增：螢幕座標 → 主播畫布正規化座標（處理 object-fit、置中黑邊、水平鏡像）
        mapPointer(clientX, clientY) {
            const video = this.hostVideo(); if (!video || !video.videoWidth || !video.videoHeight) return null;
            const r = video.getBoundingClientRect(), vw = video.videoWidth, vh = video.videoHeight, cs = getComputedStyle(video);
            const fit = cs.objectFit || 'contain';
            let cw = r.width, ch = r.height;
            if (fit === 'contain' || fit === 'scale-down') { const s = Math.min(r.width / vw, r.height / vh); cw = vw * s; ch = vh * s; }
            else if (fit === 'cover') { const s = Math.max(r.width / vw, r.height / vh); cw = vw * s; ch = vh * s; }
            else if (fit === 'none') { cw = vw; ch = vh; }
            const left = r.left + (r.width - cw) / 2, top = r.top + (r.height - ch) / 2;
            let fx = (clientX - left) / cw; const fy = (clientY - top) / ch;
            const mirrored = /^matrix\(\s*-/.test(cs.transform || '') || /^matrix3d\(\s*-/.test(cs.transform || '');
            if (mirrored) fx = 1 - fx; // 觀眾畫面是 CSS 鏡像顯示；送出的是主播畫布的原始座標
            return { x: fx, y: fy, inside: fx >= 0 && fx <= 1 && fy >= 0 && fy <= 1, mirrored, left, top, cw, ch };
        },
        send(sessionId, effect, phase, x, y, params) {
            const sock = deps.getSocket();
            if (!sock || sock.readyState !== WebSocket.OPEN || !deps.isRoomReady()) return false;
            const packet = {
                type: 'interactive_effect', effectType: effect, phase, sender: deps.getUserName(), sessionId,
                seq: ++this.seq, normalizedX: round4(x), normalizedY: round4(y), timestamp: Date.now(), params: params || {}
            };
            // edit by yanxi - 新增（v57.2 同步修復）：附上「我看到的主播影格距今多久」，主播端據此對齊到同一格
            packet.viewLagMs = ViewLag.estimate(); Diag.onSend(packet);
            try { sock.send(JSON.stringify(packet)); return true; } catch (_) { return false; }
        },
        startParams(effect) {
            if (effect === 'doodle') return { color: this.opts.color, size: this.opts.size };
            if (effect === 'emoji') return { emoji: this.opts.emoji };
            return {};
        },
        moveCursor(e) {
            const cap = this.el.capture, rect = cap.getBoundingClientRect();
            this.el.cursor.style.transform = `translate(${e.clientX - rect.left}px, ${e.clientY - rect.top}px)`;
            this.el.cursor.classList.add('is-visible');
        },
        onDown(e) {
            if (!this.tool || this.active) return;
            if (e.pointerType === 'mouse' && e.button !== 0) return;
            e.preventDefault();
            // edit by yanxi - 新增（v58 互動權限）：權限已關閉（例如廣播剛到）時不送出 start，直接結束工具
            if (!Perm.allowed) { this.exit('permission'); deps.toast(PERM_TEXT.disabled); return; }
            const pt = this.mapPointer(e.clientX, e.clientY);
            if (!pt) return;
            if (!pt.inside) { deps.toast('請在主播畫面範圍內操作。'); return; }
            if (!this.socketReady()) { deps.toast('頻道尚未連線，請稍候再送出互動。'); return; }
            try { this.el.capture.setPointerCapture(e.pointerId); } catch (_) {}
            const now = nowMs(), effect = this.tool;
            const a = this.active = { sid: makeSessionId(), pointerId: e.pointerId, effect, startedAt: now, lastSentAt: now, x: pt.x, y: pt.y, dirty: false, pending: [], flushTimer: 0, hbTimer: 0, maxTimer: 0 };
            this.send(a.sid, effect, 'start', pt.x, pt.y, this.startParams(effect));
            a.hbTimer = setInterval(() => this.heartbeat(), CFG.heartbeatMs);
            a.maxTimer = setTimeout(() => { deps.toast('單次互動時間已達上限，請放開後再試一次。'); this.endActive('max'); }, CFG.maxSessionMs);
            this.moveCursor(e); this.el.cursor.classList.add('is-pressing');
            this.el.capture.classList.add('is-pressing');
            this.setHint(EFFECT_ACTIVE_HINTS[effect]);
            // edit by yanxi - 原功能停用（v57.2 同步修復）：本機「預覽筆跡」只畫在操作者自己的螢幕座標上，
            //   會讓操作者看到一份不跟臉移動、其他觀眾看不到的塗鴉（主播與各觀眾畫面不一致）。正式塗鴉只由主播端合成。
            // if (effect === 'doodle') this.ghostBegin(e);
        },
        onMove(e) {
            if (!this.tool) return;
            this.moveCursor(e);
            const a = this.active;
            if (!a || e.pointerId !== a.pointerId) return;
            e.preventDefault();
            const list = (e.getCoalescedEvents && e.getCoalescedEvents().length) ? e.getCoalescedEvents() : [e];
            for (const ev of list) {
                const pt = this.mapPointer(ev.clientX, ev.clientY); if (!pt) continue;
                const x = clamp(pt.x, 0, 1), y = clamp(pt.y, 0, 1);
                if (a.effect === 'doodle') {
                    const last = a.pending.length ? a.pending[a.pending.length - 1] : [a.x, a.y];
                    if (Math.hypot(x - last[0], y - last[1]) < 0.0025) continue;
                    // edit by yanxi - 原始程式碼（修改前，保留備查）
                    // a.pending.push([round4(x), round4(y)]); this.ghostTo(ev);
                    // edit by yanxi - 修改後的程式碼（v57.2 同步修復）：停用本機預覽筆跡（原因見 onDown）
                    a.pending.push([round4(x), round4(y)]);
                } else a.dirty = true;
                a.x = x; a.y = y;
            }
            this.flush(false);
        },
        onUp(e) {
            const a = this.active; if (!a || e.pointerId !== a.pointerId) return;
            const pt = this.mapPointer(e.clientX, e.clientY);
            if (pt && a.effect !== 'doodle') { a.x = clamp(pt.x, 0, 1); a.y = clamp(pt.y, 0, 1); }
            this.endActive('up');
        },
        flush(force) {
            const a = this.active; if (!a) return;
            const now = nowMs(), gap = a.effect === 'doodle' ? CFG.doodleBatchMs : CFG.sendIntervalMs;
            const has = a.effect === 'doodle' ? a.pending.length > 0 : a.dirty;
            if (!has) return;
            if (!force && now - a.lastSentAt < gap) { // 節流：控制更新頻率
                if (!a.flushTimer) a.flushTimer = setTimeout(() => { a.flushTimer = 0; if (this.active === a) this.flush(true); }, gap - (now - a.lastSentAt));
                return;
            }
            if (a.effect === 'doodle') {
                while (a.pending.length) { const pts = a.pending.splice(0, CFG.doodleMaxBatch), last = pts[pts.length - 1]; this.send(a.sid, 'doodle', 'update', last[0], last[1], { points: pts }); }
            } else { this.send(a.sid, a.effect, 'update', a.x, a.y, {}); a.dirty = false; }
            a.lastSentAt = now;
        },
        heartbeat() {
            const a = this.active; if (!a) return;
            if (!this.socketReady()) { this.endActive('socket'); return; }
            if (nowMs() - a.lastSentAt >= CFG.heartbeatMs - 20) {
                if (a.effect === 'doodle') { if (a.pending.length) this.flush(true); else this.send(a.sid, 'doodle', 'update', a.x, a.y, { points: [] }); }
                else this.send(a.sid, a.effect, 'update', a.x, a.y, {});
                a.lastSentAt = nowMs(); a.dirty = false;
            }
        },
        // edit by yanxi - 新增：結束互動（pointerup／pointercancel／失焦／隱藏／斷線／切換工具／逾時 都會走這裡）
        endActive(reason) {
            const a = this.active; if (!a) return;
            this.active = null;
            clearTimeout(a.flushTimer); clearInterval(a.hbTimer); clearTimeout(a.maxTimer);
            if (a.effect === 'doodle' && a.pending.length) {
                while (a.pending.length) { const pts = a.pending.splice(0, CFG.doodleMaxBatch), last = pts[pts.length - 1]; this.send(a.sid, 'doodle', 'update', last[0], last[1], { points: pts }); }
            }
            const params = a.effect === 'emoji' && reason !== 'up' ? { cancel: true } : {}; // 非正常放開 → 不丟出
            this.send(a.sid, a.effect, 'end', a.x, a.y, params);
            try { if (this.el.capture.hasPointerCapture && this.el.capture.hasPointerCapture(a.pointerId)) this.el.capture.releasePointerCapture(a.pointerId); } catch (_) {}
            this.el.cursor.classList.remove('is-pressing'); this.el.capture.classList.remove('is-pressing');
            // edit by yanxi - 原功能停用（v57.2 同步修復）：本機「丟出」動畫只有操作者看得到，且早於主播端真正的飛行與命中，
            //   與直播畫面不一致；Emoji 的飛行、命中、撞擊一律只由主播端合成。
            // if (a.effect === 'emoji' && reason === 'up') { this.el.cursor.classList.remove('is-thrown'); void this.el.cursor.offsetWidth; this.el.cursor.classList.add('is-thrown'); }
            if (this.tool) this.setHint(EFFECT_HINTS[this.tool]);
            this.ghostFade();
        },
        clearDoodles() {
            if (!Perm.allowed) { deps.toast(PERM_TEXT.disabled); return; } // edit by yanxi - 新增（v58 互動權限）
            if (!this.socketReady()) { deps.toast('頻道尚未連線，請稍候再送出互動。'); return; }
            this.send(makeSessionId(), 'doodle', 'start', 0.5, 0.5, { action: 'clear' });
            this.clearGhost(); deps.toast('已清除你的臉部塗鴉。');
        },
        // 本機即時回饋（只是 UI，不是特效本體；特效本體由主播端合成進直播影像）
        ghostBegin(e) {
            const cap = this.el.capture, c = this.el.ghost, dpr = Math.min(2, window.devicePixelRatio || 1);
            clearTimeout(this.ghostFadeTimer); c.classList.remove('is-fading');
            ensureSize(c, cap.clientWidth * dpr, cap.clientHeight * dpr);
            const x = this.el.gctx; x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, c.width, c.height);
            const pt = this.mapPointer(e.clientX, e.clientY);
            x.strokeStyle = DOODLE_COLORS[this.opts.color]; x.lineCap = 'round'; x.lineJoin = 'round';
            x.lineWidth = Math.max(1.5, this.opts.size * (pt ? pt.cw / 960 : 1)); x.globalAlpha = 0.55;
            const r = cap.getBoundingClientRect(); this.ghostLast = { x: e.clientX - r.left, y: e.clientY - r.top };
            x.beginPath(); x.arc(this.ghostLast.x, this.ghostLast.y, x.lineWidth / 2, 0, TAU); x.fillStyle = x.strokeStyle; x.fill();
        },
        ghostTo(e) {
            const r = this.el.capture.getBoundingClientRect(), x = this.el.gctx, p = { x: e.clientX - r.left, y: e.clientY - r.top };
            if (this.ghostLast) { x.beginPath(); x.moveTo(this.ghostLast.x, this.ghostLast.y); x.lineTo(p.x, p.y); x.stroke(); }
            this.ghostLast = p;
        },
        ghostFade() { const c = this.el.ghost; if (!c) return; c.classList.add('is-fading'); clearTimeout(this.ghostFadeTimer); this.ghostFadeTimer = setTimeout(() => this.clearGhost(), 950); },
        clearGhost() { const c = this.el.ghost; if (!c) return; clearTimeout(this.ghostFadeTimer); this.el.gctx.setTransform(1, 0, 0, 1, 0, 0); this.el.gctx.clearRect(0, 0, c.width, c.height); c.classList.remove('is-fading'); this.ghostLast = null; }
    };

    // ==================================================================
    // 12. edit by yanxi - 新增（v57.2 同步修復）：影格對齊、封包排序與同步診斷
    //
    //   正式特效畫面只有一個來源：主播端 composeHostFrame → localOutputCanvas → captureStream(24) → WebRTC。
    //   觀眾看到的主播畫面比主播端晚「影片延遲 + 網路延遲」；觀眾按下的座標屬於那個較舊的影格。
    //   主播端保留約 1.5 秒的臉部 landmarks 歷史，把觀眾座標放回「觀眾當時看到的那一格」判斷（嘴巴／臉／身體），
    //   再用目前的 landmarks 還原位置，所以結果會附著在主播影像上，且所有觀眾看到的是同一個主播端結果。
    // ==================================================================
    let lagComp = true;
    const SYNC = { staleMs: 2500, finishedTtlMs: 60000, maxAlignMs: 1500 };
    // 開發模式：?ixdebug=1（診斷面板）或 ?ixdebug=2（另外在直播畫面左下角加入影格編號標記）；也可用 localStorage.livecast_ix_debug
    const DEBUG = (() => { try { const q = new URLSearchParams(location.search).get('ixdebug'); const v = q != null ? q : localStorage.getItem('livecast_ix_debug'); return clamp(Math.round(Number(v) || 0), 0, 2); } catch (_) { return 0; } })();
    Host.finished = new Map();

    // WebSocket 往返時間（由 index.html 的 pong 處理呼叫 noteRtt）
    const Net = { rttMs: 0, noteRtt(ms) { if (Number.isFinite(ms) && ms >= 0 && ms < 10000) this.rttMs = this.rttMs ? lerp(this.rttMs, ms, 0.3) : ms; } };

    // 主播輸出影格的臉部 landmarks 歷史（環狀緩衝，約 48 格 ≈ 2 秒）
    const FaceHist = {
        size: 48, buf: [], head: 0, count: 0,
        push(t, display, conf) {
            if (!display) return;
            let e = this.buf[this.head];
            if (!e) e = this.buf[this.head] = { t: 0, conf: 0, d: new Float32Array(N_LM * 3) };
            e.t = t; e.conf = conf; e.d.set(display);
            this.head = (this.head + 1) % this.size; this.count = Math.min(this.count + 1, this.size);
        },
        at(t) {
            let best = null;
            for (let i = 0; i < this.count; i++) {
                const e = this.buf[(this.head - 1 - i + this.size) % this.size];
                if (!best || Math.abs(e.t - t) < Math.abs(best.t - t)) best = e;
                if (e.t <= t) break;
            }
            return best;
        },
        reset() { this.head = 0; this.count = 0; }
    };

    // 伺服器時鐘基準：不假設主播與伺服器 Date.now() 相同；以觀察到的最小差值當基準，判斷封包是否過期
    const Clock = {
        base: Infinity, at: 0,
        age(serverAt) {
            if (!Number.isFinite(serverAt)) return 0;
            const t = nowMs(), off = Date.now() - serverAt;
            if (this.at) this.base += (t - this.at) * 0.0005; // 允許時鐘緩慢漂移
            this.at = t;
            if (off < this.base) this.base = off;
            return off - this.base;
        }
    };

    // 觀眾操作時看到的主播影格時間 = 主播收到時間 −（觀眾回報的畫面延遲 + 伺服器→主播單程）
    function frameTimeFor(p, now) {
        const lag = (Number.isFinite(p.viewLagMs) ? p.viewLagMs : 0) + Net.rttMs / 2;
        return now - clamp(lag, 0, SYNC.maxAlignMs);
    }

    // 以「觀眾看到的影格」建立目標錨點：嘴巴／臉（重心座標）／頭髮／身體（下巴座標系）／背景（畫面座標）
    function makeAim(nx, ny, ft, w, h, now) {
        const x = nx * w, y = ny * h, faceFresh = now - Face.lastSeen < CFG.faceHoldMs; // 追蹤閒置時 Face.geom 可能是舊的
        const g = faceFresh ? Face.geom : null;
        let hist = lagComp && g ? FaceHist.at(ft) : null;
        if (hist && Math.abs(hist.t - ft) > 250) hist = null; // 沒有那個時間點的歷史 → 用目前影格
        const D = hist ? hist.d : Face.display, hg = hist ? faceGeom(hist.d, w, h) : g;
        const aim = { kind: 'screen', sx: x, sy: y, alignedMs: hist ? Math.round(now - hist.t) : 0 };
        if (!hg || !D || Face.conf <= 0.35) return aim;
        const lp = headLocal(x, y, hg);
        aim.headLx = clamp(lp.lx, -0.38, 0.38);
        if (Math.hypot(x - hg.mouth.x, y - hg.mouth.y) < Math.max(hg.mouthW * 0.9, hg.faceW * 0.2)) aim.kind = 'mouth';
        if (lp.rho < 1.12) {
            const fa = faceAnchor(x, y, w, h, now, D);
            if (fa) { aim.fa = fa; if (aim.kind !== 'mouth') aim.kind = lp.rho < 0.95 ? 'face' : 'head'; }
        }
        if (aim.kind === 'screen' && estimatedPersonAt(x, y, hg, h)) {
            aim.kind = 'body'; aim.chin = { u: (x - hg.chin.x) / hg.faceW, v: (y - hg.chin.y) / hg.faceW };
        }
        return aim;
    }
    function aimPoint(s, w, h) {
        const a = s.aim;
        if (!a) return { x: s.x * w, y: s.y * h };
        if (a.fa && Face.display && Face.geom) { const r = resolveFaceAnchor(a.fa, w, h); if (r) return r; }
        if (a.chin && Face.geom) { const g = Face.geom; return { x: g.chin.x + a.chin.u * g.faceW, y: g.chin.y + a.chin.v * g.faceW }; }
        return { x: a.sx, y: a.sy };
    }

    // 觀眾端：估計「我現在看到的主播影格」距離主播輸出多久（requestVideoFrameCallback 的 captureTime；不支援時用 getStats 推估）
    const ViewLag = {
        video: null, handle: 0, statsTimer: 0, lastCapture: 0, lastPresentedAt: 0, statsMs: 0, frames: 0, decodeAt: 0, last: null,
        start(video) {
            if (!video || this.video === video) return;
            this.stop(); this.video = video;
            if (video.requestVideoFrameCallback) {
                const cb = (now, m) => {
                    if (this.video !== video) return;
                    this.frames++; Diag.viewer.frames++;
                    if (m && m.captureTime) { this.lastCapture = m.captureTime; this.lastPresentedAt = now; }
                    if (Diag.level >= 2 && now - this.decodeAt > 250) { this.decodeAt = now; try { Diag.viewer.hostFrameNo = decodeFrameMarker(video); } catch (_) {} }
                    this.handle = video.requestVideoFrameCallback(cb);
                };
                this.handle = video.requestVideoFrameCallback(cb);
            }
            this.poll();
        },
        stop() {
            if (this.video && this.handle && this.video.cancelVideoFrameCallback) this.video.cancelVideoFrameCallback(this.handle);
            clearTimeout(this.statsTimer); this.video = null; this.handle = 0; this.lastCapture = 0;
        },
        async poll() {
            clearTimeout(this.statsTimer);
            if (!this.video) return;
            this.statsTimer = setTimeout(() => this.poll(), 2000);
            try {
                const all = deps.getPeerConnections ? deps.getPeerConnections() : null, host = deps.getHostUsername();
                const e = all && all.incoming.find(x => x.name === host); if (!e) return;
                let jb = 0, n = 0, dec = 0, decoded = 0, rtt = 0;
                (await e.pc.getStats()).forEach(r => {
                    if (r.type === 'inbound-rtp' && r.kind === 'video') { jb = r.jitterBufferDelay || 0; n = r.jitterBufferEmittedCount || 0; dec = r.totalDecodeTime || 0; decoded = r.framesDecoded || 0; }
                    if (r.type === 'candidate-pair' && r.nominated && r.state === 'succeeded') rtt = r.currentRoundTripTime || 0;
                });
                this.statsMs = (n ? jb / n * 1000 : 0) + (decoded ? dec / decoded * 1000 : 0) + rtt * 500 + 40;
                const v = Diag.viewer; if (v.prevDecoded != null) v.decodedFps = Math.round((decoded - v.prevDecoded) / 2); v.prevDecoded = decoded;
            } catch (_) {}
        },
        estimate() {
            const now = nowMs();
            let videoAge;
            if (this.lastCapture) videoAge = now - this.lastPresentedAt < 150 ? now - this.lastCapture : (this.lastPresentedAt - this.lastCapture) + 20;
            else videoAge = this.statsMs || 120;
            videoAge = clamp(videoAge, 0, 3000);
            this.last = { videoAgeMs: Math.round(videoAge), wsOneWayMs: Math.round(Net.rttMs / 2), source: this.lastCapture ? 'captureTime' : this.statsMs ? 'getStats' : 'default' };
            return Math.round(clamp(videoAge + Net.rttMs / 2, 0, 5000));
        }
    };

    // 開發模式影格標記：左下角 12 格（2 格定位 + 10 bit 影格編號），用來確認各端看到的是主播的第幾格輸出
    const MARKER = { block: 14 / 960, margin: 8 / 960, bits: 10 };
    function drawFrameMarker(ctx, w, h, n) {
        const b = w * MARKER.block, m = w * MARKER.margin, x0 = m, y0 = h - b - m;
        ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.fillStyle = '#000'; ctx.fillRect(x0 - b * 0.3, y0 - b * 0.3, b * 12.6, b * 1.6);
        const bits = [1, 0]; for (let i = MARKER.bits - 1; i >= 0; i--) bits.push((n >> i) & 1);
        bits.forEach((v, i) => { ctx.fillStyle = v ? '#fff' : '#000'; ctx.fillRect(x0 + i * b, y0, b, b); });
        ctx.restore();
    }
    const markerScratch = { c: null, x: null };
    function decodeFrameMarker(src) {
        const vw = src.videoWidth || src.width, vh = src.videoHeight || src.height; if (!vw || !vh) return null;
        const b = vw * MARKER.block, m = vw * MARKER.margin, x0 = m, y0 = vh - b - m;
        const cw = Math.ceil(x0 + b * 12 + 2), sy = Math.max(0, Math.floor(y0 - 2)), ch = Math.min(vh - sy, Math.ceil(b + 4));
        if (!markerScratch.c) { markerScratch.c = makeCanvas(cw, ch); markerScratch.x = markerScratch.c.getContext('2d', { willReadFrequently: true }); }
        ensureSize(markerScratch.c, cw, ch);
        markerScratch.x.drawImage(src, 0, sy, cw, ch, 0, 0, cw, ch);
        const data = markerScratch.x.getImageData(0, 0, cw, ch).data;
        const lum = i => { const px = Math.min(cw - 1, Math.round(x0 + (i + 0.5) * b)), py = Math.min(ch - 1, Math.round(y0 - sy + b / 2)), k = (py * cw + px) * 4; return 0.299 * data[k] + 0.587 * data[k + 1] + 0.114 * data[k + 2]; };
        if (lum(0) < 140 || lum(1) > 110) return null;
        let n = 0; for (let i = 0; i < MARKER.bits; i++) n = (n << 1) | (lum(2 + i) > 128 ? 1 : 0);
        return n;
    }

    // 同步診斷：主播端每個 session 的時間軸、丟棄封包、輸出影格；觀眾端送出／伺服器回覆／實際收到的影格
    const Diag = {
        level: DEBUG, frameNo: 0, framesComposed: 0, lastFrameAt: 0, received: 0, executed: 0,
        dropped: { stale: 0, outOfOrder: 0, duplicate: 0, replay: 0, capacity: 0 },
        sessions: new Map(),
        webrtc: { enc: 0, sent: 0, at: 0, encodedFps: null, sentFps: null, peers: 0, publishedSource: 'unknown' },
        viewer: { sent: { start: 0, update: 0, end: 0 }, acks: 0, lastAckMs: null, lastAck: null, pending: new Map(), frames: 0, framesPerSec: null, prevFrames: 0, decodedFps: null, prevDecoded: null, hostFrameNo: null, lastLag: null },
        onPacket(key, p, now, ft) {
            let r = this.sessions.get(key);
            if (!r) {
                if (this.sessions.size >= 60) this.sessions.delete(this.sessions.keys().next().value);
                r = { sessionId: p.sessionId, sender: p.sender, effectType: p.effectType, effectStartedAt: null, effectEndedAt: null, endReason: null, packets: 0, dropped: 0, outputFrameTime: null };
                this.sessions.set(key, r);
            }
            r.seq = p.seq; r.phase = p.phase; r.packets++;
            r.serverReceivedAt = p.serverReceivedAt; r.hostReceivedAt = Date.now(); r.lastUpdateAt = r.hostReceivedAt;
            r.viewLagMs = p.viewLagMs; r.alignedToFrameAgoMs = Math.round(now - ft);
            if (p.phase === 'start' && !r.effectStartedAt) r.effectStartedAt = r.hostReceivedAt;
        },
        drop(reason, key) { this.dropped[reason] = (this.dropped[reason] || 0) + 1; const r = this.sessions.get(key); if (r) r.dropped++; },
        onEnd(key, now, cancel, timedOut) { const r = this.sessions.get(key); if (r) { r.effectEndedAt = Date.now(); r.endReason = timedOut ? 'timeout' : cancel ? 'cancel' : 'end'; } },
        droppedTotal() { return Object.values(this.dropped).reduce((a, b) => a + b, 0); },
        onSend(packet) {
            const v = this.viewer; v.sent[packet.phase] = (v.sent[packet.phase] || 0) + 1; v.lastLag = ViewLag.last;
            if (packet.phase !== 'update') { v.pending.set(packet.sessionId + ':' + packet.phase, nowMs()); if (v.pending.size > 50) v.pending.delete(v.pending.keys().next().value); }
        },
        onAck(a) {
            if (!a || typeof a !== 'object') return;
            const v = this.viewer, k = a.sessionId + ':' + a.phase, t = v.pending.get(k);
            v.acks++; if (t != null) { v.lastAckMs = Math.round(nowMs() - t); v.pending.delete(k); }
            v.lastAck = { phase: a.phase, effectType: a.effectType, forwarded: a.forwarded === true };
        },
        async pollOutput() { // 主播端：WebRTC 是否真的在送出影格、送出的是不是合成畫面
            const all = deps.getPeerConnections ? deps.getPeerConnections() : null, wb = this.webrtc; if (!all) return;
            let enc = 0, sent = 0;
            for (const pc of all.outgoing) { try { (await pc.getStats()).forEach(r => { if (r.type === 'outbound-rtp' && r.kind === 'video') { enc += r.framesEncoded || 0; sent += r.framesSent || 0; } }); } catch (_) {} }
            const t = nowMs(), peers = Math.max(1, all.outgoing.length);
            if (wb.at) { const sec = (t - wb.at) / 1000; wb.encodedFps = Math.round((enc - wb.enc) / sec / peers); wb.sentFps = Math.round((sent - wb.sent) / sec / peers); }
            wb.enc = enc; wb.sent = sent; wb.at = t; wb.peers = all.outgoing.length;
            const ti = deps.getPublishedTrackInfo ? deps.getPublishedTrackInfo() : null;
            wb.publishedSource = !ti || !ti.published ? 'none' : ti.published === ti.canvas ? 'canvas（已合成）' : 'raw camera（未合成）';
        },
        snapshot() {
            const fmt = t => t ? new Date(t).toISOString().slice(11, 23) : null;
            return {
                role: deps.getRole(), level: this.level, lagCompensation: lagComp, frameNo: this.frameNo, framesComposed: this.framesComposed,
                outputFrameTime: fmt(this.lastFrameAt ? performance.timeOrigin + this.lastFrameAt : 0), activeSessions: Host.count('pour') + Host.count('headpat') + Host.count('doodle') + Host.count('emoji'),
                received: this.received, executed: this.executed, droppedPackets: this.droppedTotal(), dropped: { ...this.dropped }, wsRttMs: Math.round(Net.rttMs), webrtc: { ...this.webrtc },
                sessions: [...this.sessions.values()].slice(-12).map(r => ({ ...r, serverReceivedAt: fmt(r.serverReceivedAt), hostReceivedAt: fmt(r.hostReceivedAt), effectStartedAt: fmt(r.effectStartedAt), lastUpdateAt: fmt(r.lastUpdateAt), effectEndedAt: fmt(r.effectEndedAt), outputFrameTime: fmt(r.outputFrameTime) })),
                viewer: { tool: Viewer.tool, pressing: !!Viewer.active, sent: { ...this.viewer.sent }, acks: this.viewer.acks, lastAckMs: this.viewer.lastAckMs, lastAck: this.viewer.lastAck, videoFramesPerSec: this.viewer.framesPerSec, decodedFps: this.viewer.decodedFps, hostFrameNo: this.viewer.hostFrameNo, viewLag: ViewLag.last }
            };
        }
    };

    // 開發模式面板（DOM，只在本機顯示，不會進入直播影像）
    const Panel = {
        el: null, timer: 0, tick: 0,
        start() {
            if (!Diag.level || this.el || !deps.videoContainer) return;
            const el = document.createElement('pre'); el.className = 'lc-ix-debug'; el.setAttribute('data-i18n-ignore', 'true'); el.setAttribute('aria-hidden', 'true');
            deps.videoContainer.appendChild(el); this.el = el;
            this.timer = setInterval(() => this.render(), 500);
        },
        render() {
            const v = Diag.viewer; this.tick++;
            if (this.tick % 2 === 0) { v.framesPerSec = v.frames - v.prevFrames; v.prevFrames = v.frames; }
            if (deps.getRole() === 'host') {
                if (this.tick % 2 === 0) Diag.pollOutput();
                const s = Diag.snapshot(), w = s.webrtc, nowE = Date.now();
                const ago = t => t ? `${Math.round(nowE - t)}ms前` : '-';
                const rows = [...Diag.sessions.values()].slice(-6).map(r => `${r.effectType.padEnd(7)} ${String(r.phase).padEnd(6)} seq=${r.seq} ${String(r.sender).slice(0, 10).padEnd(10)} viewLag=${r.viewLagMs}ms 對齊=${r.alignedToFrameAgoMs}ms前影格 start=${ago(r.effectStartedAt)} upd=${ago(r.lastUpdateAt)} end=${r.effectEndedAt ? ago(r.effectEndedAt) + '(' + r.endReason + ')' : '-'} out=${ago(r.outputFrameTime)} drop=${r.dropped}`);
                this.el.textContent = `[AR sync · host] frame#${s.frameNo} composed=${s.framesComposed} lagComp=${s.lagCompensation ? 'on' : 'off'} rtt=${s.wsRttMs}ms\n`
                    + `WebRTC: source=${w.publishedSource} peers=${w.peers} encoded=${w.encodedFps ?? '-'}fps sent=${w.sentFps ?? '-'}fps\n`
                    + `events: received=${s.received} executed=${s.executed} dropped=${s.droppedPackets} ${JSON.stringify(s.dropped)} active=${s.activeSessions}\n`
                    + rows.join('\n');
            } else {
                const s = Diag.snapshot().viewer, lag = s.viewLag || {};
                this.el.textContent = `[AR sync · viewer] tool=${s.tool || '-'} pressing=${s.pressing}\n`
                    + `WS sent start/update/end=${s.sent.start}/${s.sent.update}/${s.sent.end}  server acks=${s.acks} last=${s.lastAck ? s.lastAck.phase + ' ' + (s.lastAck.forwarded ? 'forwarded' : 'NOT forwarded') + ' in ' + s.lastAckMs + 'ms' : '-'}\n`
                    + `video: presented=${s.videoFramesPerSec ?? '-'}fps decoded=${s.decodedFps ?? '-'}fps host frame#=${s.hostFrameNo ?? '-'}\n`
                    + `lag: video=${lag.videoAgeMs ?? '-'}ms (${lag.source || '-'}) + ws=${lag.wsOneWayMs ?? '-'}ms`;
            }
            // edit by yanxi - 新增（v57.3 遮擋修復）：背景執行與影像輸出診斷（被遮住時此面板看不到，可由 LiveCastInteractive.backgroundDiagnostics() 讀取）
            this.el.textContent += '\n' + bgPanelText();
        }
    };

    // 主播分頁進入背景時，既有設計（selectedCameraVideoTrack）會改送原始攝影機畫面、不含特效。
    // 為了讓所有人看到一致的結果，結束進行中的按住型互動與飛行中的 Emoji，避免回到前景時才出現別人沒看過的中途狀態。
    function onHostVisibility() {
        if (!document.hidden || deps.getRole() !== 'host') return;
        // edit by yanxi - 新增（v57.3 遮擋修復）：影格驅動合成仍在運作時（視窗被遮住／背景仍 24 FPS 合成並送出合成畫面），不結束互動
        if (backgroundCompositing()) return;
        const now = nowMs();
        for (const s of Array.from(Host.sessions.values())) if (!s.endedAt) endSession(s, now, true);
        Host.projectiles = [];
    }
    // edit by yanxi - 新增（v57.3 遮擋修復）：影格驅動合成中斷超過 1.5 秒（既有流程改送原始攝影機）時，結束進行中的互動，
    //   避免恢復後才出現觀眾沒看過的中途狀態；與「不支援背景合成」時的既有處理相同。
    function onCompositeStalled() {
        if (deps.getRole() !== 'host') return;
        const now = nowMs();
        for (const s of Array.from(Host.sessions.values())) if (!s.endedAt) endSession(s, now, true);
        Host.projectiles = [];
        BG.stallEvents++;
    }

    // edit by yanxi - 新增（v57.3 遮擋修復）：背景執行與影像輸出診斷。
    //   只看 document.hidden 不夠（不同平台的視窗遮擋處理不同），所以同時量測 requestAnimationFrame 間隔、主執行緒計時器間隔、
    //   攝影機輸入／合成／輸出影格頻率與 WebRTC 統計，用實際影格更新頻率判斷是否被節流。
    //   rAF 與計時器量測只在開發模式（?ixdebug=1／2）啟用；它們只記錄時間，不繪製任何東西。
    const BG = {
        started: false, rafLast: 0, rafDelta: null, rafTimes: [], timerLast: 0, timerDelta: null, timerDeltas: [],
        composeTimes: [], faceTimes: [], poseTimes: [], lastFaceRes: null, effectFrames: 0, stallEvents: 0,
        inbound: { decoded: null, dropped: null, received: null, decodedFps: null, prevDecoded: null, at: 0 },
        trim(arr, horizon = 3000) { const t = nowMs() - horizon; while (arr.length && arr[0] < t) arr.shift(); },
        rate(arr) { this.trim(arr); return +(arr.length / 3).toFixed(1); },
        start() {
            if (this.started || !Diag.level) return;
            this.started = true;
            const raf = () => { const n = nowMs(); if (this.rafLast) this.rafDelta = Math.round(n - this.rafLast); this.rafLast = n; this.rafTimes.push(n); this.trim(this.rafTimes); requestAnimationFrame(raf); };
            requestAnimationFrame(raf);
            this.timerLast = nowMs();
            setInterval(() => { const n = nowMs(); this.timerDelta = Math.round(n - this.timerLast); this.timerLast = n; this.timerDeltas.push(this.timerDelta); if (this.timerDeltas.length > 8) this.timerDeltas.shift(); }, 250);
            setInterval(() => this.pollInbound(), 1000);
        },
        onCompose(now, hadEffects) {
            this.composeTimes.push(now); this.trim(this.composeTimes);
            if (hadEffects) this.effectFrames++;
            const r = deps.getFaceResults();
            if (r && r !== this.lastFaceRes) { this.lastFaceRes = r; this.faceTimes.push(now); this.trim(this.faceTimes); }
        },
        async pollInbound() { // 觀眾端：解碼／丟失影格
            if (deps.getRole() === 'host') return;
            const all = deps.getPeerConnections ? deps.getPeerConnections() : null, host = deps.getHostUsername();
            const e = all && all.incoming.find(x => x.name === host); if (!e) return;
            try {
                const b = this.inbound;
                (await e.pc.getStats()).forEach(r => { if (r.type === 'inbound-rtp' && r.kind === 'video') { b.decoded = r.framesDecoded ?? null; b.dropped = r.framesDropped ?? null; b.received = r.framesReceived ?? null; } });
                const t = nowMs(); if (b.prevDecoded != null && b.decoded != null && b.at) b.decodedFps = Math.round((b.decoded - b.prevDecoded) / ((t - b.at) / 1000)); b.prevDecoded = b.decoded; b.at = t;
            } catch (_) {}
        },
        snapshot() {
            const now = nowMs(), pump = window.LiveCastFramePump ? window.LiveCastFramePump.stats() : null, w = Diag.webrtc;
            const rafStalledMs = this.rafLast ? Math.round(now - this.rafLast) : null;
            const host = deps.getRole() === 'host', active = Host.count('pour') + Host.count('headpat') + Host.count('doodle') + Host.count('emoji');
            const ti = deps.getPublishedTrackInfo ? deps.getPublishedTrackInfo() : null;
            const publishingComposite = !!(ti && ti.published && ti.published === ti.canvas);
            let throttling = 'none';
            if (this.started && rafStalledMs != null && rafStalledMs > 1000) throttling = document.hidden ? 'rendering suspended (hidden / occluded window)' : 'rendering suspended while visible (suspected occlusion)';
            else if (this.started && this.rafTimes.length && this.rate(this.rafTimes) < 10) throttling = 'rendering throttled (< 10 fps)';
            if (this.timerDelta != null && this.timerDelta > 900) throttling += ' + timers throttled (~1 Hz)';
            let effectRenderState = 'idle';
            if (host && Host.hasState(now)) effectRenderState = !publishingComposite ? 'NOT visible to viewers (raw camera published)' : (pump && pump.active && !pump.compositing ? 'stalled' : 'composited into output');
            return {
                visibilityState: document.visibilityState, hidden: document.hidden, hasFocus: document.hasFocus(),
                rafDelta: this.rafDelta, rafFps: this.started ? this.rate(this.rafTimes) : null, rafStalledMs, timerDelta: this.timerDelta, throttling,
                cameraInputFPS: pump ? pump.cameraInputFPS : null, faceInferenceFPS: this.rate(this.faceTimes), poseInferenceFPS: this.rate(this.poseTimes),
                composeHostFPS: this.rate(this.composeTimes), outputFrameFPS: pump ? pump.outputFrameFPS : null,
                outboundFramesEncoded: host ? w.enc : null, outboundEncodedFps: host ? w.encodedFps : null,
                inboundFramesDecoded: host ? null : this.inbound.decoded, inboundDecodedFps: host ? null : this.inbound.decodedFps,
                droppedFrames: host ? (pump ? pump.droppedCameraFrames : null) : this.inbound.dropped,
                activeEffectSessions: active, effectRenderState, effectFramesComposed: this.effectFrames,
                publishedSource: host ? (publishingComposite ? 'canvas (composited)' : 'raw camera') : null, compositeStalls: this.stallEvents,
                framePump: pump
            };
        }
    };
    function bgPanelText() {
        const b = BG.snapshot(), p = b.framePump;
        const line1 = `[background] ${b.visibilityState}${b.hasFocus ? ' focus' : ''} raf=${b.rafFps ?? '-'}fps Δ${b.rafDelta ?? '-'}ms timerΔ=${b.timerDelta ?? '-'}ms throttling=${b.throttling}`;
        if (deps.getRole() !== 'host') return `${line1}\n[viewer video] decoded=${b.inboundFramesDecoded ?? '-'} (${b.inboundDecodedFps ?? '-'}fps) dropped=${b.droppedFrames ?? '-'}`;
        return `${line1}\n[host pipeline] ${p ? p.mode + ' / ' + p.outputMode : 'requestAnimationFrame'} camera=${b.cameraInputFPS ?? '-'}fps face=${b.faceInferenceFPS}fps pose=${b.poseInferenceFPS}fps compose=${b.composeHostFPS}fps output=${b.outputFrameFPS ?? '-'}fps dropped=${b.droppedFrames ?? '-'}`
            + `\n[host output] published=${b.publishedSource} encoded=${b.outboundFramesEncoded ?? '-'} (${b.outboundEncodedFps ?? '-'}fps) effects=${b.activeEffectSessions} state=${b.effectRenderState} stalls=${b.compositeStalls}`;
    }
    // edit by yanxi - 新增（v57.3 遮擋修復）：人體分割推論次數（包裝既有 onResult，原函式不變）
    const bodyOnResultOriginal = Body.onResult;
    Body.onResult = function (...args) { BG.poseTimes.push(nowMs()); BG.trim(BG.poseTimes); return bodyOnResultOriginal.apply(this, args); };

    // 包裝既有 composeHostFrame（原函式不變）：影格編號、landmarks 歷史、診斷時間、開發模式影格標記
    function composeHostFrameSynced(o) {
        // edit by yanxi - 新增（v57.4 方向修正）：本格的文字／Emoji 圖層從空的開始
        Glyphs.clear();
        composeHostFrame(o);
        // edit by yanxi - 新增（v57.4 方向修正）：自拍鏡像與文字方向分開處理。
        //   1) 此時輸出畫布只有攝影機、濾鏡與附著在臉／身上的特效 → 水平翻轉複製到主播自拍預覽（o.preview，主播看不到時為 null）。
        //   2) 文字、名稱標籤、Emoji、手掌：在輸出畫布照原位置、原方向畫（觀眾看到的 WebRTC 畫面）；
        //      在預覽畫布只鏡像位置，圖案不翻轉（主播看到的文字也是正常方向）。
        const pv = o.preview || null;
        if (pv) { try { pv.copy(); } catch (error) { logOnce(error); } }
        Glyphs.flush(o.ctx, 0);
        // edit by yanxi - 原始程式碼（v57.5 修改前，保留備查）：預覽一律是鏡像
        // if (pv) Glyphs.flush(pv.ctx, o.width);
        // edit by yanxi - 修改後的程式碼（v57.5 自拍鏡像開關）：主播關閉「自拍鏡像」時（pv.mirror === false），
        //   預覽是輸出的原樣複本，文字／Emoji 也照輸出的位置與方向畫；未提供 mirror 時維持鏡像（與 v57.4 相同）
        if (pv) Glyphs.flush(pv.ctx, pv.mirror === false ? 0 : o.width);
        Glyphs.clear();
        Diag.framesComposed++; Diag.frameNo = (Diag.frameNo + 1) & 1023; Diag.lastFrameAt = o.now;
        if (Host.w && Face.display && Face.conf > 0 && Host.hasState(o.now)) FaceHist.push(o.now, Face.display, Face.conf);
        for (const [key, t] of Host.finished) if (o.now - t > SYNC.finishedTtlMs) Host.finished.delete(key);
        if (Diag.level) { const ts = Date.now(); for (const s of Host.sessions.values()) if (!s.endedAt) { const r = Diag.sessions.get(s.key); if (r) r.outputFrameTime = ts; } }
        if (Diag.level >= 2) drawFrameMarker(o.ctx, o.width, o.height, Diag.frameNo);
        // edit by yanxi - 新增（v57.3 遮擋修復）：合成影格推動人體分割推論（hidden 時計時器被降頻）；背景診斷計數
        Body.kick(o.now);
        BG.onCompose(o.now, Host.hasState(o.now));
    }

    // ==================================================================
    // 11. 公開介面
    // ==================================================================
    // ==================================================================
    // 13. edit by yanxi - 新增（v58 互動權限）：主播「允許觀眾使用特效互動」開關
    //   權限以伺服器（main.py）為準：主播按下開關只送出 interaction_permission 請求，
    //   畫面狀態一律等伺服器廣播（interaction_permission）或身分指派（role_assignment）後才更新。
    //   關閉時：伺服器拒絕觀眾所有互動事件，並代送 cancel end 結束進行中的互動；
    //     觀眾端：四個 AR 按鈕停用、選單顯示提示、已選擇的工具與按住中的互動立即結束；
    //     主播端：進行中的互動（倒酒、摸頭、正在畫的筆畫、瞄準與飛行中的 Emoji）立即停止；
    //     已完成的塗鴉與污漬保留，主播可用「🧽 清除互動」清除。六種禮物不受影響。
    // ==================================================================
    const PERM_TEXT = {
        label: '允許觀眾使用特效互動',
        hintOn: '開啟中：觀眾可以使用灌酒、捏捏頭、臉部塗鴉與 Emoji 攻擊。禮物不受此開關影響。',
        hintOff: '已關閉：觀眾目前無法使用灌酒、捏捏頭、臉部塗鴉與 Emoji 攻擊。禮物不受此開關影響。',
        disabled: '主播目前已關閉互動特效',
        enabled: '主播已重新開放互動特效',
        hostOn: '已允許觀眾使用特效互動。',
        hostOff: '已關閉觀眾特效互動，進行中的互動已停止。',
        failed: '互動權限尚未變更，請確認連線後再試一次。'
    };
    const Perm = {
        allowed: true, pending: null, pendingTimer: 0, switchEl: null, noticeEl: null,
        build() {
            if (deps.actionsBar && !this.switchEl) { // 主播端開關（觀眾端隱藏）
                const b = document.createElement('button');
                b.type = 'button'; b.id = 'viewerInteractionSwitch'; b.className = 'action-btn lc-ix-perm-switch on'; b.hidden = true;
                b.setAttribute('role', 'switch'); b.setAttribute('aria-checked', 'true');
                b.setAttribute('aria-label', PERM_TEXT.label); b.setAttribute('aria-describedby', 'viewerInteractionHint');
                b.innerHTML = '<span class="lc-ix-perm-icon" aria-hidden="true">✨</span><span class="lc-ix-perm-label"></span><span class="lc-ix-perm-track" aria-hidden="true"><span class="lc-ix-perm-knob"></span></span><span class="lc-ix-perm-hint" id="viewerInteractionHint"></span>';
                b.querySelector('.lc-ix-perm-label').textContent = PERM_TEXT.label;
                b.addEventListener('click', () => this.request(!this.allowed));
                const anchor = Host.clearBtn || deps.actionsBar.querySelector('.leave-btn');
                deps.actionsBar.insertBefore(b, anchor || null);
                this.switchEl = b;
            }
            const hint = document.querySelector('.lc-ix-menu-hint');
            if (hint && !this.noticeEl) { // 觀眾端選單提示
                const n = document.createElement('p');
                n.className = 'lc-ix-perm-notice'; n.hidden = true; n.setAttribute('role', 'status'); n.setAttribute('aria-live', 'polite');
                n.textContent = PERM_TEXT.disabled;
                hint.after(n);
                this.noticeEl = n;
            }
            this.render();
        },
        render() {
            const host = deps.getRole() === 'host', on = this.allowed, b = this.switchEl;
            if (b) {
                b.hidden = !host;
                b.parentElement?.classList.toggle('has-ix-perm-switch', host); // 手機版操作列依此縮小其他項目（見 interactive-effects.css）
                b.classList.toggle('on', on);
                b.setAttribute('aria-checked', String(on));
                const tip = on ? PERM_TEXT.hintOn : PERM_TEXT.hintOff;
                if (b.dataset.tip !== tip) { b.dataset.tip = tip; b.title = tip; b.querySelector('.lc-ix-perm-hint').textContent = tip; }
                if (this.pending === null) b.removeAttribute('aria-busy'); else b.setAttribute('aria-busy', 'true');
            }
            if (this.noticeEl) this.noticeEl.hidden = host || on;
            const off = !host && !on;
            document.querySelectorAll('.lc-ix-choice[data-ix-effect]').forEach(btn => {
                if (btn.disabled !== off) btn.disabled = off;
                if (off) btn.setAttribute('aria-disabled', 'true'); else btn.removeAttribute('aria-disabled');
            });
        },
        request(allowed) {
            if (deps.getRole() !== 'host' || this.pending !== null) return;
            const sock = deps.getSocket();
            if (!sock || sock.readyState !== WebSocket.OPEN || !deps.isRoomReady()) { deps.toast(PERM_TEXT.failed); return; }
            try { sock.send(JSON.stringify({ type: 'interaction_permission', allowed: !!allowed, sender: deps.getUserName() })); }
            catch (_) { deps.toast(PERM_TEXT.failed); return; }
            this.pending = !!allowed; this.render();
            clearTimeout(this.pendingTimer);
            this.pendingTimer = setTimeout(() => { if (this.pending !== null) { this.pending = null; this.render(); deps.toast(PERM_TEXT.failed); } }, 4000);
        },
        // source：'role'（加入／重新加入房間時伺服器告知的目前狀態）或 'change'（主播切換後的伺服器廣播）
        apply(allowed, source) {
            allowed = allowed !== false;
            const changed = this.allowed !== allowed, host = deps.getRole() === 'host';
            this.allowed = allowed;
            if (this.pending !== null) { clearTimeout(this.pendingTimer); this.pending = null; }
            if (!allowed) {
                if (Viewer.tool || Viewer.active) Viewer.exit('permission');
                if (host) stopViewerInteractions();
            }
            this.render();
            if (source !== 'change') return;
            if (host) deps.toast(allowed ? PERM_TEXT.hostOn : PERM_TEXT.hostOff);
            else if (changed) deps.toast(allowed ? PERM_TEXT.enabled : PERM_TEXT.disabled);
        }
    };
    // edit by yanxi - 新增（v58 互動權限）：主播端立即結束所有觀眾進行中的互動（已完成的塗鴉與污漬保留）
    function stopViewerInteractions() {
        const now = nowMs();
        for (const s of Host.sessions.values()) if (!s.endedAt) endSession(s, now, true);
        Host.projectiles = [];
        updateClearButton(now, true);
    }

    // edit by yanxi - 新增：LiveCastInteractive 初始化介面
    function init(options) {
        deps = Object.assign({}, deps, options || {});
        if (Viewer.built) return;
        Viewer.built = true;
        const start = () => {
            Viewer.init();
            // edit by yanxi - 新增（v57.2 同步修復）：開發模式診斷面板；主播分頁進入背景時結束進行中的互動
            Panel.start();
            // edit by yanxi - 新增（v57.3 遮擋修復）：開發模式背景執行量測（requestAnimationFrame／計時器間隔、觀眾端解碼統計）
            BG.start();
            document.addEventListener('visibilitychange', onHostVisibility);
            if (deps.actionsBar) { // 主播端：清除畫面互動特效
                const b = document.createElement('button');
                b.type = 'button'; b.className = 'action-btn lc-ix-host-clear'; b.hidden = true;
                b.title = '清除主播畫面上的所有互動特效'; b.setAttribute('aria-label', '清除主播畫面上的所有互動特效');
                b.textContent = '🧽 清除互動';
                b.addEventListener('click', () => { clearAllEffects(); deps.toast('已清除畫面上的互動特效。'); updateClearButton(nowMs(), true); });
                const leave = deps.actionsBar.querySelector('.leave-btn');
                deps.actionsBar.insertBefore(b, leave || null);
                Host.clearBtn = b;
            }
            Perm.build(); // edit by yanxi - 新增（v58 互動權限）：主播開關與觀眾端停用提示
        };
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true }); else start();
    }

    window.LiveCastInteractive = {
        version: '57.1',
        init,
        // 主播端
        // edit by yanxi - 原始程式碼（修改前，保留備查）
        // composeHostFrame, needsFaceTracking, faceDetectInterval,
        // edit by yanxi - 修改後的程式碼（v57.2 同步修復）：對外的合成入口改為包裝版本（影格編號、landmarks 歷史、診斷）
        composeHostFrame: composeHostFrameSynced, needsFaceTracking, faceDetectInterval,
        noteFaceSend(now) { Face.sentAt = now; },
        handleRemoteEvent,
        resetHost,
        clearAll: clearAllEffects,
        // 觀眾端
        selectEffect: effect => Viewer.select(effect),
        exitEffect: () => Viewer.exit('api'),
        // edit by yanxi - 原始程式碼（v58 互動權限修改前，保留備查）
        // onRoleAssigned(role) { if (role === 'host') Viewer.exit('role'); },
        // edit by yanxi - 修改後的程式碼（v58 互動權限）：角色確定後一併更新互動權限開關（主播顯示開關、觀眾顯示停用狀態）
        onRoleAssigned(role) { if (role === 'host') Viewer.exit('role'); Perm.render(); },
        // edit by yanxi - 新增（v58 互動權限）：伺服器告知的觀眾互動權限（role_assignment／interaction_permission）
        onInteractionPermission: (allowed, source) => Perm.apply(allowed, source),
        get viewerInteractionsAllowed() { return Perm.allowed; },
        setViewerInteractionsAllowed: allowed => Perm.request(allowed),
        onConnectionLost() { const had = !!Viewer.tool; Viewer.exit('socket'); if (had) deps.toast('連線中斷，互動特效已停止。'); },
        onHostVideoStopped(sender) { if (sender && sender === deps.getHostUsername() && Viewer.tool) { Viewer.exit('host-video'); deps.toast('主播已關閉鏡頭，互動特效已結束。'); } },
        // 診斷（測試與除錯用）
        diagnostics() {
            return {
                role: deps.getRole(), sessions: Host.sessions.size, strokes: Doodle.strokes.length, particles: Particles.list.length, decals: Decals.list.length,
                projectiles: Host.projectiles.length, shakeActive: Shake.active, squash: Number(Squash.s.toFixed(3)), drunk: Number(Host.drunk.toFixed(3)),
                face: { conf: Number(Face.conf.toFixed(2)), latencyMs: Math.round(Face.latency), hasGeom: !!Face.geom },
                body: { state: Body.state, failReason: Body.failReason, maskAgeMs: Math.round(nowMs() - Body.maskAt), intervalMs: Math.round(Body.interval), avgCostMs: Number(Body.avgCost.toFixed(1)), looping: !!Body.timer },
                warp: Warp.ok === null ? 'unused' : Warp.ok ? 'webgl' : 'canvas2d', plateValid: Plate.valid,
                viewer: { tool: Viewer.tool, pressing: !!Viewer.active }
            };
        },
        // edit by yanxi - 新增（v57.2 同步修復）：WebSocket 往返時間、伺服器轉送回覆、同步診斷與測試用開關
        noteRtt: ms => Net.noteRtt(ms),
        onAck: a => Diag.onAck(a),
        syncDiagnostics: () => Diag.snapshot(),
        // edit by yanxi - 新增（v57.3 遮擋修復）：背景執行與影像輸出診斷；影格驅動合成中斷時由 index.html 呼叫
        backgroundDiagnostics: () => BG.snapshot(),
        onCompositeStalled: () => onCompositeStalled(),
        debug: { get level() { return Diag.level; }, setLagCompensation(v) { lagComp = !!v; }, get frameNo() { return Diag.frameNo; }, decodeFrameMarker },
        _sync: { FaceHist, Diag, ViewLag, Net, Clock, SYNC, makeAim, aimPoint, frameTimeFor },
        _internals: { Face, Body, Host, Doodle, Shake, Squash, Particles, Decals, Viewer, warpPoint, headLocal, faceAnchor, resolveFaceAnchor, validatePacket }
    };
})();
