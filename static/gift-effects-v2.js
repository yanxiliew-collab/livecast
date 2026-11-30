/* static/gift-effects-v2.js — High-Craft Vector Gift Engine */
(() => {
    const GIFT_SPECS = {
        "摩天輪": {
            badge: "ARCHITECTURAL",
            icon: `<svg viewBox="0 0 36 36" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="18" cy="15" r="10"/>
                <circle cx="18" cy="15" r="2.2"/>
                <path d="M18 5v20M8 15h20M11 8l14 14M25 8L11 22"/>
                <path d="M12 31l6-16 6 16M9 31h18" stroke="#e4e4e7"/>
            </svg>`,
            stage: `<svg viewBox="0 0 200 150" fill="none">
                <!-- 底座結構 -->
                <path d="M62 138H138" stroke="#52525b" stroke-width="2" stroke-linecap="round"/>
                <path d="M78 138L100 76L122 138" stroke="#a1a1aa" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
                <!-- 旋轉輪盤與吊艙 -->
                <g class="lc-spin-slow">
                    <circle cx="100" cy="76" r="46" stroke="#e4e4e7" stroke-width="1.8"/>
                    <circle cx="100" cy="76" r="36" stroke="#6366f1" stroke-width="1" stroke-dasharray="3 3"/>
                    <path d="M100 30V122M54 76H146M67.5 43.5L132.5 108.5M132.5 43.5L67.5 108.5" stroke="#71717a" stroke-width="1.1"/>
                    <g transform="translate(100,30)"><g class="lc-counter-spin"><rect x="-5" y="-4" width="10" height="8" rx="3" fill="#18181b" stroke="#a5b4fc" stroke-width="1.4"/></g></g>
                    <g transform="translate(100,122)"><g class="lc-counter-spin"><rect x="-5" y="-4" width="10" height="8" rx="3" fill="#18181b" stroke="#a5b4fc" stroke-width="1.4"/></g></g>
                    <g transform="translate(54,76)"><g class="lc-counter-spin"><rect x="-5" y="-4" width="10" height="8" rx="3" fill="#18181b" stroke="#a5b4fc" stroke-width="1.4"/></g></g>
                    <g transform="translate(146,76)"><g class="lc-counter-spin"><rect x="-5" y="-4" width="10" height="8" rx="3" fill="#18181b" stroke="#a5b4fc" stroke-width="1.4"/></g></g>
                    <g transform="translate(67.5,43.5)"><g class="lc-counter-spin"><rect x="-4.5" y="-3.5" width="9" height="7" rx="2.5" fill="#18181b" stroke="#e4e4e7" stroke-width="1.2"/></g></g>
                    <g transform="translate(132.5,43.5)"><g class="lc-counter-spin"><rect x="-4.5" y="-3.5" width="9" height="7" rx="2.5" fill="#18181b" stroke="#e4e4e7" stroke-width="1.2"/></g></g>
                    <g transform="translate(67.5,108.5)"><g class="lc-counter-spin"><rect x="-4.5" y="-3.5" width="9" height="7" rx="2.5" fill="#18181b" stroke="#e4e4e7" stroke-width="1.2"/></g></g>
                    <g transform="translate(132.5,108.5)"><g class="lc-counter-spin"><rect x="-4.5" y="-3.5" width="9" height="7" rx="2.5" fill="#18181b" stroke="#e4e4e7" stroke-width="1.2"/></g></g>
                </g>
                <circle cx="100" cy="76" r="5" fill="#6366f1" stroke="#ffffff" stroke-width="1.5"/>
            </svg>`
        },
        "特斯拉": {
            badge: "HYPERDRIVE",
            icon: `<svg viewBox="0 0 36 36" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
                <path d="M4 22l4-6h17l6 4v4H4v-2z" stroke="#e4e4e7"/>
                <path d="M10 16l4-4h9l4 4"/>
                <circle cx="10" cy="24" r="3" fill="#18181b" stroke="#a5b4fc"/>
                <circle cx="25" cy="24" r="3" fill="#18181b" stroke="#a5b4fc"/>
            </svg>`,
            stage: `<svg viewBox="0 0 200 150" fill="none">
                <!-- 跑道透視基準線 -->
                <path d="M16 122H184" stroke="#3f3f46" stroke-width="1.5" stroke-linecap="round"/>
                <path d="M36 128H164" stroke="#6366f1" stroke-width="1" stroke-opacity="0.5" stroke-dasharray="6 6"/>
                <g class="lc-car-glide">
                    <!-- 尾燈殘影光束 -->
                    <path d="M148 96H190" stroke="#818cf8" stroke-width="2.2" stroke-linecap="round" opacity="0.75"/>
                    <path d="M138 104H182" stroke="#a5b4fc" stroke-width="1.2" stroke-linecap="round" opacity="0.45"/>
                    <!-- 流線型車體 -->
                    <path d="M32 108L48 92L82 80H128L154 94L162 108H32Z" fill="#18181b" stroke="#e4e4e7" stroke-width="1.8" stroke-linejoin="round"/>
                    <!-- 座艙玻璃 -->
                    <path d="M56 92L84 83H123L142 92H56Z" fill="#27272a" stroke="#a1a1aa" stroke-width="1.2"/>
                    <!-- 銳利頭燈與尾燈 -->
                    <path d="M34 101L46 98" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round"/>
                    <path d="M150 96L160 96" stroke="#6366f1" stroke-width="2.5" stroke-linecap="round"/>
                    <!-- 輪圈 -->
                    <circle cx="60" cy="109" r="11" fill="#09090b" stroke="#d4d4d8" stroke-width="2"/>
                    <circle cx="60" cy="109" r="4" fill="#6366f1"/>
                    <circle cx="134" cy="109" r="11" fill="#09090b" stroke="#d4d4d8" stroke-width="2"/>
                    <circle cx="134" cy="109" r="4" fill="#6366f1"/>
                </g>
            </svg>`
        },
        "大別墅": {
            badge: "ARCHITECTURE",
            icon: `<svg viewBox="0 0 36 36" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
                <path d="M5 28h26M8 28V16h12v12M20 28V11h9v17" stroke="#e4e4e7"/>
                <rect x="11" y="19" width="6" height="5" stroke="#fde68a"/>
                <path d="M6 16h16M18 11h13"/>
            </svg>`,
            stage: `<svg viewBox="0 0 200 150" fill="none">
                <!-- 現代懸臂極簡建築 -->
                <path d="M28 126H172" stroke="#52525b" stroke-width="2" stroke-linecap="round"/>
                <path d="M46 132H154" stroke="#818cf8" stroke-width="1.2" stroke-opacity="0.45"/>
                <!-- 一樓挑高基座 -->
                <rect x="44" y="88" width="96" height="38" fill="#18181b" stroke="#d4d4d8" stroke-width="1.6"/>
                <!-- 二樓懸挑玻璃體 -->
                <rect x="64" y="54" width="94" height="34" fill="#1f2028" stroke="#f4f4f5" stroke-width="1.8"/>
                <!-- 落地窗暖光照明 -->
                <rect x="54" y="95" width="34" height="24" fill="#fde68a" fill-opacity="0.18" stroke="#fde68a" stroke-width="1.2" class="lc-pulse-soft"/>
                <rect x="96" y="95" width="34" height="24" fill="#fde68a" fill-opacity="0.14" stroke="#fde68a" stroke-width="1.2"/>
                <rect x="74" y="61" width="44" height="20" fill="#fde68a" fill-opacity="0.22" stroke="#fde68a" stroke-width="1.2" class="lc-pulse-soft"/>
                <rect x="124" y="61" width="24" height="20" fill="#a5b4fc" fill-opacity="0.15" stroke="#a5b4fc" stroke-width="1.2"/>
                <!-- 建築結構平屋頂線 -->
                <path d="M58 54H164" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round"/>
                <path d="M38 88H146" stroke="#a1a1aa" stroke-width="2" stroke-linecap="round"/>
            </svg>`
        },
        "星光補給": {
            badge: "STARLIGHT",
            icon: `<svg viewBox="0 0 36 36" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
                <path d="M18 4l3.5 9.5L31 17l-9.5 3.5L18 30l-3.5-9.5L5 17l9.5-3.5L18 4z" stroke="#fde68a"/>
                <circle cx="18" cy="17" r="2" fill="#ffffff"/>
            </svg>`,
            stage: `<svg viewBox="0 0 200 150" fill="none">
                <g class="lc-float-rise">
                    <!-- 外環星軌 -->
                    <ellipse cx="100" cy="82" rx="54" ry="18" transform="rotate(-16 100 82)" stroke="#6366f1" stroke-width="1.4" stroke-dasharray="4 4"/>
                    <ellipse cx="100" cy="82" rx="54" ry="18" transform="rotate(16 100 82)" stroke="#a1a1aa" stroke-width="1"/>
                    <!-- 中央八面體星芒稜鏡 -->
                    <polygon points="100,34 128,82 100,126 72,82" fill="#18181b" stroke="#f4f4f5" stroke-width="1.8" stroke-linejoin="round"/>
                    <path d="M100 34V126M72 82H128" stroke="#a5b4fc" stroke-width="1.2"/>
                    <!-- 核心十字星光 -->
                    <path d="M100 58L104 78L124 82L104 86L100 106L96 86L76 82L96 78Z" fill="#fde68a" class="lc-pulse-soft"/>
                    <circle cx="54" cy="54" r="2.2" fill="#ffffff"/>
                    <circle cx="148" cy="58" r="2.5" fill="#fde68a"/>
                    <circle cx="138" cy="112" r="2" fill="#a5b4fc"/>
                </g>
            </svg>`
        },
        "熱氣球": {
            badge: "ASCENSION",
            icon: `<svg viewBox="0 0 36 36" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
                <path d="M18 4c6.5 0 11 4.8 11 11 0 5.2-4.2 9.5-7 12h-8c-2.8-2.5-7-6.8-7-12 0-6.2 4.5-11 11-11z" stroke="#e4e4e7"/>
                <path d="M18 4v23M13 5.5c-2.5 3.5-2.5 16 2 21.5M23 5.5c2.5 3.5 2.5 16-2 21.5" stroke="#a5b4fc"/>
                <rect x="15" y="29" width="6" height="4" rx="1" stroke="#fde68a"/>
            </svg>`,
            stage: `<svg viewBox="0 0 200 150" fill="none">
                <g class="lc-float-rise">
                    <!-- 雲層線條 -->
                    <path d="M36 106H72M128 62H166" stroke="#52525b" stroke-width="1.6" stroke-linecap="round"/>
                    <!-- 氣球主體 -->
                    <path d="M100 22C122 22 138 38 138 58C138 76 121 92 112 102H88C79 92 62 76 62 58C62 38 78 22 100 22Z" fill="#18181b" stroke="#f4f4f5" stroke-width="1.8"/>
                    <!-- 幾何經線 -->
                    <path d="M100 22V102" stroke="#6366f1" stroke-width="1.6"/>
                    <path d="M100 22C84 32 80 74 92 102" stroke="#a5b4fc" stroke-width="1.3"/>
                    <path d="M100 22C116 32 120 74 108 102" stroke="#a5b4fc" stroke-width="1.3"/>
                    <!-- 燃燒器暖焰與吊籃 -->
                    <circle cx="100" cy="107" r="3" fill="#fde68a" class="lc-pulse-soft"/>
                    <path d="M92 102L94 114M108 102L106 114" stroke="#a1a1aa" stroke-width="1.2"/>
                    <rect x="91" y="114" width="18" height="12" rx="2.5" fill="#27272a" stroke="#e4e4e7" stroke-width="1.5"/>
                </g>
            </svg>`
        },
        "玫瑰花": {
            badge: "CRIMSON ROSE",
            icon: `<svg viewBox="0 0 36 36" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
                <path d="M18 7c4.5 0 8 3.5 8 8 0 5-3.8 8.5-8 8.5S10 20 10 15c0-4.5 3.5-8 8-8z" stroke="#fda4af"/>
                <path d="M14 13c1.5-2 4.5-2 6 0 1 1.5-.5 4-2.5 4s-3.5-1.5-2.5-3" stroke="#f43f5e"/>
                <path d="M18 23.5V33M18 28l4-3M18 30l-4-3" stroke="#a1a1aa"/>
            </svg>`,
            stage: `<svg viewBox="0 0 200 150" fill="none">
                <g class="lc-rose-bloom">
                    <!-- 花莖與幾何葉片 -->
                    <path d="M100 94V138" stroke="#71717a" stroke-width="2.2" stroke-linecap="round"/>
                    <path d="M100 116C112 114 120 106 122 98C112 98 104 106 100 116Z" fill="#27272a" stroke="#a1a1aa" stroke-width="1.4"/>
                    <path d="M100 124C88 122 80 114 78 106C88 106 96 114 100 124Z" fill="#27272a" stroke="#a1a1aa" stroke-width="1.4"/>
                    <!-- 多層次天鵝絨玫瑰花冠 -->
                    <path d="M100 38C122 38 136 54 132 74C128 90 114 96 100 96C86 96 72 90 68 74C64 54 78 38 100 38Z" fill="#4c0519" stroke="#fb7185" stroke-width="1.6"/>
                    <path d="M74 62C84 46 116 46 126 62C120 82 80 82 74 62Z" fill="#881337" stroke="#fda4af" stroke-width="1.4"/>
                    <path d="M84 60C92 50 108 50 116 60C112 72 88 72 84 60Z" fill="#be123c" stroke="#ffe4e6" stroke-width="1.3"/>
                    <!-- 飄落花瓣點綴 -->
                    <path d="M56 84C60 80 66 84 62 90C58 92 54 88 56 84Z" fill="#e11d48" stroke="#fda4af" stroke-width="1"/>
                    <path d="M142 76C146 72 152 76 148 82C144 84 140 80 142 76Z" fill="#e11d48" stroke="#fda4af" stroke-width="1"/>
                </g>
            </svg>`
        }
    };

    const artFiles = { "摩天輪": "wheel", "特斯拉": "car", "大別墅": "villa", "星光補給": "stars", "熱氣球": "balloon", "玫瑰花": "rose" };
    for (const [name, file] of Object.entries(artFiles)) {
        const spec = GIFT_SPECS[name];
        const url = `/static/art-v30/${file}.webp`;
        const fallback = spec.stage;
        spec.icon = `<img src="${url}" alt="" decoding="async" draggable="false">`;
        spec.stage = `<img class="lc-render lc-render-${file}" src="${url}" alt="" decoding="async" draggable="false">`;
        spec.fallback = fallback;
        const preload = new Image(); preload.src = url;
    }

    const cabins = Array.from({length:8},(_,i)=>{
        const a=i*Math.PI/4,x=120+87*Math.cos(a),y=105+87*Math.sin(a);
        return `<g transform="translate(${x},${y})"><g class="lc-cabin-upright"><path d="M0 0v6" stroke="#e9cd8d"/><rect x="-9" y="6" width="18" height="16" rx="5" fill="#fff0ce" stroke="#b58b43" stroke-width="2"/><path d="M-5 9v8M0 9v8M5 9v8" stroke="#a98147"/></g></g>`;
    }).join("");
    GIFT_SPECS["摩天輪"].stage = `<svg class="lc-real-wheel" viewBox="0 0 240 240"><g class="lc-wheel-rotor"><image href="/static/art-v31/rim.webp" x="20" y="5" width="200" height="200"/>${cabins}</g><path d="M120 105L78 225M120 105L162 225M66 225h108" stroke="#d6b572" stroke-width="7" fill="none" stroke-linecap="round"/><circle cx="120" cy="105" r="8" fill="#ffedbc" stroke="#b88c43" stroke-width="2"/></svg>`;
    GIFT_SPECS["玫瑰花"].stage = "";

    function hydrateGiftMenuPreviews() {
        document.querySelectorAll(".gift-choice[data-gift]").forEach(btn => {
            const key = btn.getAttribute("data-gift");
            const spec = GIFT_SPECS[key];
            const preview = btn.querySelector(".gift-preview");
            if (spec && preview) {
                preview.innerHTML = spec.icon;
            }
        });
    }

    const queue = [];
    let activeStage = null;
    let preparingStage = false;
    const readyArtwork = new Map();
    function prepareArtwork(url) {
        if (!url) return Promise.resolve(true);
        if (readyArtwork.has(url)) return readyArtwork.get(url);
        const ready = new Promise(resolve => {
            const image = new Image();
            let done = false;
            const finish = success => { if (done) return; done = true; clearTimeout(timeout); resolve(success); };
            const timeout = setTimeout(() => finish(false), 6000);
            image.onload = () => image.decode().then(() => finish(true), () => finish(false));
            image.onerror = () => finish(false);
            image.src = url;
        }).then(success => { if (!success) readyArtwork.delete(url); return success; });
        readyArtwork.set(url, ready);
        return ready;
    }
    // The wheel is an SVG image layer, not the menu thumbnail. Warm its actual asset.
    prepareArtwork("/static/art-v31/rim.webp");

    async function processQueue() {
        if (activeStage || preparingStage || !queue.length) return;
        const job = queue.shift();
        const spec = GIFT_SPECS[job.actionName];
        if (!spec || !job.container) {
            processQueue();
            return;
        }

        preparingStage = true;
        const source = job.actionName === "摩天輪" ? "/static/art-v31/rim.webp"
            : job.actionName === "玫瑰花" ? null : `/static/art-v30/${artFiles[job.actionName]}.webp`;
        const artworkReady = await prepareArtwork(source);
        preparingStage = false;
        if (!job.container.isConnected) { processQueue(); return; }
        const stage = document.createElement("div");
        stage.className = "lc-gift-stage";
        stage.setAttribute("data-gift-type", job.actionName);

        const banner = document.createElement("div");
        banner.className = "lc-gift-banner";

        const badge = document.createElement("span");
        badge.className = "lc-gift-badge";
        badge.textContent = "✦";
        badge.setAttribute("aria-hidden", "true");

        const sender = document.createElement("span");
        sender.className = "lc-gift-sender";
        sender.setAttribute("data-i18n-ignore", "true");
        sender.textContent = job.sender || "Viewer";

        const verb = document.createElement("span");
        verb.textContent = "送出";

        const giftName = document.createElement("span");
        giftName.className = "lc-gift-name";
        giftName.textContent = job.actionName;

        banner.append(badge, sender, verb, giftName);

        const art = document.createElement("div");
        art.className = "lc-gift-art";
        art.innerHTML = artworkReady ? spec.stage : spec.fallback;
        stage.style.setProperty("--gift-duration", job.actionName === "摩天輪" ? "6s" : job.actionName === "玫瑰花" ? "5.5s" : "3.45s");
        if (job.actionName === "玫瑰花") {
            art.hidden = true;
            const rain=document.createElement("div");rain.className="lc-petal-rain";
            for(let i=0;i<32;i++){
                const fall=document.createElement("span");fall.className="lc-petal-fall";
                fall.style.cssText=`--x:${Math.random()*100}%;--drift:${Math.random()*160-80}px;--delay:${Math.random()*1.1}s;--speed:${2.8+Math.random()*1.1}s;--size:${10+Math.random()*14}px;--turn:${Math.random()*360}deg`;
                const petal=document.createElement("i");petal.className="lc-rose-petal";fall.appendChild(petal);rain.appendChild(fall);
            }
            stage.appendChild(rain);
        }
        const artwork = art.querySelector("img");
        if (artwork) artwork.onerror = () => { art.innerHTML = spec.fallback; };

        stage.append(banner, art);
        job.container.appendChild(stage);
        activeStage = stage;
        window.dispatchEvent(new CustomEvent("livecast:giftstart", { detail: { actionName: job.actionName } }));

        setTimeout(() => {
            if (stage.parentNode) stage.parentNode.removeChild(stage);
            activeStage = null;
            processQueue();
        }, job.actionName === "摩天輪" ? 6000 : job.actionName === "玫瑰花" ? 5500 : 3450);
    }

    window.playGiftEffect = function (actionName, options = {}) {
        if (!GIFT_SPECS[actionName]) return false;
        const container = options.container || document.querySelector(".video-container");
        if (!container) return false;
        if (queue.length < 8) {
            queue.push({
                actionName,
                sender: options.sender || "直播觀眾",
                container
            });
            processQueue();
        }
        return true;
    };

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", hydrateGiftMenuPreviews, { once: true });
    } else {
        hydrateGiftMenuPreviews();
    }
})();