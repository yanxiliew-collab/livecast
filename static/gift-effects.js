/**
 * LiveCast 直播禮物特效模組 (Vanilla JS + SVG + 2D Canvas Particle Engine)
 * 支援佇列依序播放、自動垃圾回收、響應式縮放與 prefers-reduced-motion
 */
(function (global) {
  'use strict';

  // 禮物設定表（含別名對應與持續時間）
  const GIFT_CONFIG = {
    '摩天輪': { key: 'ferris', title: '浪漫星光摩天輪', duration: 5200, accent: '#c084fc' },
    'ferris': { key: 'ferris', title: '浪漫星光摩天輪', duration: 5200, accent: '#c084fc' },
    '特斯拉': { key: 'tesla', title: '未來電能超跑', duration: 3800, accent: '#34d399' },
    'tesla': { key: 'tesla', title: '未來電能超跑', duration: 3800, accent: '#34d399' },
    '大別墅': { key: 'villa', title: '星輝黃金大別墅', duration: 5000, accent: '#fbbf24' },
    'villa': { key: 'villa', title: '星輝黃金大別墅', duration: 5000, accent: '#fbbf24' },
    '星光補給': { key: 'supply', title: '星光能量補給箱', duration: 3200, accent: '#f472b6' },
    'supply': { key: 'supply', title: '星光能量補給箱', duration: 3200, accent: '#f472b6' }
  };

  const MAX_QUEUE_SIZE = 25; // 壓力測試保護上限
  const giftQueue = [];
  let isPlaying = false;
  let activeCleanup = null;

  /**
   * 取得或自動建立禮物特效容器（嚴格限制於視訊框內，不覆蓋整頁）
   */
  function getOrCreateLayer(customContainer) {
    if (customContainer instanceof HTMLElement) {
      return ensureSubLayer(customContainer);
    }

    let existing = document.getElementById('livecast-gift-layer');
    if (existing) return existing;

    // 自動尋找常見的視訊容器，若無則退回 video 父節點
    const videoEl = document.querySelector('video, canvas');
    const hostContainer =
      document.getElementById('video-container') ||
      document.querySelector('.video-wrapper, .video-box, .stream-container') ||
      (videoEl && videoEl.parentElement) ||
      document.body;

    return ensureSubLayer(hostContainer);
  }

  function ensureSubLayer(host) {
    if (host.id === 'livecast-gift-layer') return host;
    const computed = window.getComputedStyle(host);
    if (computed.position === 'static') {
      host.style.position = 'relative';
    }
    let layer = host.querySelector('#livecast-gift-layer');
    if (!layer) {
      layer = document.createElement('div');
      layer.id = 'livecast-gift-layer';
      layer.setAttribute('aria-hidden', 'true');
      host.appendChild(layer);
    }
    return layer;
  }

  /**
   * 產生 4 種禮物的精緻自製 SVG 字串
   */
  function buildGiftSVG(typeKey) {
    if (typeKey === 'ferris') {
      // 計算 8 個摩天輪車廂座標，並套用反向旋轉保持車廂水平
      const cx = 150, cy = 125, r = 74;
      const cabinColors = ['#f472b6', '#34d399', '#fbbf24', '#c084fc', '#f472b6', '#34d399', '#fbbf24', '#c084fc'];
      let spokes = '';
      let cabins = '';
      for (let i = 0; i < 8; i++) {
        const angle = (i * Math.PI) / 4;
        const x = (cx + r * Math.cos(angle)).toFixed(2);
        const y = (cy + r * Math.sin(angle)).toFixed(2);
        const color = cabinColors[i];
        spokes += `<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" stroke="rgba(233,213,255,0.45)" stroke-width="1.5"/>`;
        cabins += `
          <g transform="translate(${x}, ${y})">
            <g class="lc-fw-cabin">
              <line x1="0" y1="0" x2="0" y2="7" stroke="#fde68a" stroke-width="1.5"/>
              <rect x="-9" y="7" width="18" height="13" rx="4" fill="#1e1b4b" stroke="${color}" stroke-width="1.8"/>
              <rect x="-5" y="10" width="10" height="5" rx="1.5" fill="${color}" opacity="0.85"/>
            </g>
          </g>`;
      }

      return `
        <svg class="lc-gift-wrapper lc-fw-root" viewBox="0 0 300 250" fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <radialGradient id="lcFwAura" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stop-color="#c084fc" stop-opacity="0.38"/>
              <stop offset="55%" stop-color="#f472b6" stop-opacity="0.14"/>
              <stop offset="100%" stop-color="#0f172a" stop-opacity="0"/>
            </radialGradient>
            <linearGradient id="lcFwRim" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#fbbf24"/>
              <stop offset="50%" stop-color="#f472b6"/>
              <stop offset="100%" stop-color="#34d399"/>
            </linearGradient>
          </defs>
          <!-- 夜空柔和星雲背光 -->
          <circle cx="150" cy="125" r="105" fill="url(#lcFwAura)" class="lc-fw-glow-ring"/>
          <!-- 摩天輪底座支架 -->
          <path d="M105 228 L150 125 L195 228" stroke="url(#lcFwRim)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" opacity="0.85"/>
          <rect x="85" y="226" width="130" height="6" rx="3" fill="#fbbf24" opacity="0.8"/>
          <!-- 旋轉輪盤與車廂 -->
          <g class="lc-fw-wheel">
            <circle cx="150" cy="125" r="74" stroke="url(#lcFwRim)" stroke-width="3.5"/>
            <circle cx="150" cy="125" r="64" stroke="#e9d5ff" stroke-width="1" stroke-dasharray="5 5" opacity="0.7"/>
            ${spokes}
            ${cabins}
          </g>
          <!-- 中心星芒軸心 -->
          <circle cx="150" cy="125" r="11" fill="#1e1b4b" stroke="#fbbf24" stroke-width="3"/>
          <circle cx="150" cy="125" r="4.5" fill="#fef08a"/>
        </svg>`;
    }

    if (typeKey === 'tesla') {
      return `
        <svg class="lc-gift-wrapper lc-tesla-root" viewBox="0 0 380 160" fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="lcCarBody" x1="0%" y1="0%" x2="100%" y2="20%">
              <stop offset="0%" stop-color="#1e293b"/>
              <stop offset="45%" stop-color="#334155"/>
              <stop offset="80%" stop-color="#64748b"/>
              <stop offset="100%" stop-color="#34d399"/>
            </linearGradient>
            <linearGradient id="lcCarGlass" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stop-color="#0f172a" stop-opacity="0.9"/>
              <stop offset="100%" stop-color="#38bdf8" stop-opacity="0.65"/>
            </linearGradient>
            <linearGradient id="lcNeonTrail" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stop-color="#34d399" stop-opacity="0"/>
              <stop offset="60%" stop-color="#34d399" stop-opacity="0.7"/>
              <stop offset="100%" stop-color="#fbbf24" stop-opacity="1"/>
            </linearGradient>
          </defs>
          <!-- 底部霓虹地面反光與殘影光軌 -->
          <ellipse cx="205" cy="128" rx="135" ry="10" fill="url(#lcNeonTrail)" opacity="0.65"/>
          <path d="M10 118 H190" stroke="url(#lcNeonTrail)" stroke-width="3.5" stroke-linecap="round"/>
          <path d="M35 90 H140" stroke="#c084fc" stroke-width="2" stroke-linecap="round" opacity="0.6"/>
          <!-- 流線型未來電動跑車車身 -->
          <path d="M68 108 L88 76 C122 50 185 46 238 56 L305 82 C326 88 336 98 334 112 L318 118 L75 118 Z"
                fill="url(#lcCarBody)" stroke="#6ee7b7" stroke-width="2"/>
          <!-- 全景座艙玻璃 -->
          <path d="M122 76 C150 56 196 54 232 62 L276 81 L115 81 Z"
                fill="url(#lcCarGlass)" stroke="#e9d5ff" stroke-width="1.2"/>
          <!-- 未來感貫穿式頭燈與尾燈 -->
          <path d="M306 89 L333 96 L328 103 L302 96 Z" fill="#fef08a"/>
          <path d="M68 92 L82 92 L78 102 L66 102 Z" fill="#f472b6"/>
          <!-- 車側電能導光條 -->
          <path d="M98 98 L285 95" stroke="#34d399" stroke-width="2.2" stroke-linecap="round"/>
          <!-- 前後發光輪圈 -->
          <g class="lc-tesla-wheel">
            <circle cx="128" cy="116" r="21" fill="#0f172a" stroke="#34d399" stroke-width="3"/>
            <circle cx="128" cy="116" r="12" stroke="#c084fc" stroke-width="1.8" stroke-dasharray="6 4"/>
            <circle cx="128" cy="116" r="4" fill="#fbbf24"/>
          </g>
          <g class="lc-tesla-wheel">
            <circle cx="278" cy="116" r="21" fill="#0f172a" stroke="#34d399" stroke-width="3"/>
            <circle cx="278" cy="116" r="12" stroke="#c084fc" stroke-width="1.8" stroke-dasharray="6 4"/>
            <circle cx="278" cy="116" r="4" fill="#fbbf24"/>
          </g>
        </svg>`;
    }

    if (typeKey === 'villa') {
      return `
        <svg class="lc-gift-wrapper lc-villa-root" viewBox="0 0 320 250" fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <radialGradient id="lcVillaGlow" cx="50%" cy="65%" r="55%">
              <stop offset="0%" stop-color="#fbbf24" stop-opacity="0.38"/>
              <stop offset="60%" stop-color="#c084fc" stop-opacity="0.12"/>
              <stop offset="100%" stop-color="#0f172a" stop-opacity="0"/>
            </radialGradient>
            <linearGradient id="lcVillaWall" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#334155"/>
              <stop offset="100%" stop-color="#1e293b"/>
            </linearGradient>
            <linearGradient id="lcVillaRoof" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stop-color="#f59e0b"/>
              <stop offset="50%" stop-color="#fde68a"/>
              <stop offset="100%" stop-color="#d97706"/>
            </linearGradient>
          </defs>
          <!-- 奢華金色背景光暈 -->
          <circle cx="160" cy="145" r="115" fill="url(#lcVillaGlow)"/>
          <!-- 庭院地面階梯與星光水池 -->
          <ellipse cx="160" cy="222" rx="125" ry="12" fill="rgba(52, 211, 153, 0.2)" stroke="#fbbf24" stroke-width="1.5"/>
          <rect x="65" y="210" width="190" height="10" rx="3" fill="#475569" stroke="#fbbf24" stroke-width="1.2"/>
          <!-- 左側翼樓 -->
          <rect x="75" y="135" width="52" height="75" fill="url(#lcVillaWall)" stroke="#fbbf24" stroke-width="1.5"/>
          <polygon points="68,135 101,104 134,135" fill="url(#lcVillaRoof)"/>
          <!-- 右側翼樓 -->
          <rect x="193" y="135" width="52" height="75" fill="url(#lcVillaWall)" stroke="#fbbf24" stroke-width="1.5"/>
          <polygon points="186,135 219,104 252,135" fill="url(#lcVillaRoof)"/>
          <!-- 中央主棟與尖塔 -->
          <rect x="122" y="102" width="76" height="108" fill="url(#lcVillaWall)" stroke="#fde68a" stroke-width="2"/>
          <polygon points="112,102 160,56 208,102" fill="url(#lcVillaRoof)" stroke="#fef08a" stroke-width="1.2"/>
          <line x1="160" y1="56" x2="160" y2="36" stroke="#fef08a" stroke-width="2.5"/>
          <circle cx="160" cy="34" r="4" fill="#34d399"/>
          <!-- 依序亮起的暖金色窗戶 (透過 --win-delay 控制點燈順序) -->
          <!-- 1樓玄關與側窗 -->
          <path d="M148 210 V176 A12 12 0 0 1 172 176 V210 Z" class="lc-villa-win" style="--win-delay: 0.45s;" stroke="#fde68a" stroke-width="1.5"/>
          <rect x="88" y="176" width="12" height="18" rx="2" class="lc-villa-win" style="--win-delay: 0.65s;"/>
          <rect x="105" y="176" width="12" height="18" rx="2" class="lc-villa-win" style="--win-delay: 0.8s;"/>
          <rect x="203" y="176" width="12" height="18" rx="2" class="lc-villa-win" style="--win-delay: 0.95s;"/>
          <rect x="220" y="176" width="12" height="18" rx="2" class="lc-villa-win" style="--win-delay: 1.1s;"/>
          <!-- 2樓景觀窗 -->
          <rect x="88" y="148" width="29" height="16" rx="2" class="lc-villa-win" style="--win-delay: 1.3s;"/>
          <rect x="203" y="148" width="29" height="16" rx="2" class="lc-villa-win" style="--win-delay: 1.45s;"/>
          <rect x="134" y="142" width="22" height="20" rx="2" class="lc-villa-win" style="--win-delay: 1.65s;"/>
          <rect x="164" y="142" width="22" height="20" rx="2" class="lc-villa-win" style="--win-delay: 1.8s;"/>
          <!-- 3樓頂層閣樓圓窗 -->
          <rect x="138" y="114" width="44" height="18" rx="4" class="lc-villa-win" style="--win-delay: 2.05s;"/>
          <circle cx="160" cy="84" r="8" class="lc-villa-win" style="--win-delay: 2.3s;"/>
        </svg>`;
    }

    // 預設或 'supply' (星光補給)
    return `
      <svg class="lc-gift-wrapper lc-supply-root" viewBox="0 0 300 240" fill="none" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="lcSupplyBeamGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#34d399" stop-opacity="0"/>
            <stop offset="50%" stop-color="#6ee7b7" stop-opacity="0.28"/>
            <stop offset="100%" stop-color="#fbbf24" stop-opacity="0.45"/>
          </linearGradient>
          <linearGradient id="lcBoxBody" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#c084fc"/>
            <stop offset="50%" stop-color="#f472b6"/>
            <stop offset="100%" stop-color="#fbbf24"/>
          </linearGradient>
        </defs>
        <!-- 垂直星光投射光柱 -->
        <polygon points="115,10 185,10 215,195 85,195" fill="url(#lcSupplyBeamGrad)" class="lc-supply-beam"/>
        <!-- 補給箱本體 -->
        <g class="lc-supply-box">
          <!-- 箱體兩側可愛能量小翼 -->
          <path d="M98 145 L72 132 L80 158 Z" fill="#6ee7b7"/>
          <path d="M202 145 L228 132 L220 158 Z" fill="#6ee7b7"/>
          <!-- 補給箱下半部 -->
          <rect x="102" y="132" width="96" height="56" rx="12" fill="#1e1b4b" stroke="url(#lcBoxBody)" stroke-width="3.5"/>
          <!-- 補給箱上蓋 -->
          <rect x="96" y="116" width="108" height="22" rx="8" fill="url(#lcBoxBody)" stroke="#fef08a" stroke-width="2"/>
          <!-- 中央十字能量飾條与星形徽章 -->
          <rect x="142" y="116" width="16" height="72" fill="#fbbf24" opacity="0.9"/>
          <circle cx="150" cy="152" r="14" fill="#1e1b4b" stroke="#6ee7b7" stroke-width="2.5"/>
          <polygon points="150,142 153,149 160,149 154,153 156,160 150,156 144,160 146,153 140,149 147,149" fill="#fef08a"/>
        </g>
        <!-- 開箱彈出的發光立體大星星 -->
        <g class="lc-supply-star-emblem">
          <polygon points="150,70 157,86 175,88 161,100 165,117 150,108 135,117 139,100 125,88 143,86"
                   fill="#fef08a" stroke="#fbbf24" stroke-width="2"/>
        </g>
      </svg>`;
  }

  /**
   * 啟動 2D Canvas 粒子與光圈渲染引擎
   */
  function startCanvasParticles(canvas, typeKey, duration) {
    // 尊重系統無障礙設定：若開啟減少動態效果則不跑粒子迴圈
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return function () {};
    }

    const ctx = canvas.getContext('2d');
    let width = (canvas.width = canvas.offsetWidth || 640);
    let height = (canvas.height = canvas.offsetHeight || 400);

    const palette = ['#fbbf24', '#34d399', '#c084fc', '#f472b6', '#fef08a'];
    const particles = [];
    const shockwaves = [];
    const startTime = performance.now();
    let rafId = null;
    let supplyBurstTriggered = false;

    function rand(min, max) {
      return Math.random() * (max - min) + min;
    }

    // 繪製四角星芒輔助函式
    function drawStarSparkle(x, y, size, color, alpha) {
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = color;
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        ctx.lineTo(Math.cos((i * Math.PI) / 2) * size, Math.sin((i * Math.PI) / 2) * size);
        ctx.lineTo(
          Math.cos(((i + 0.5) * Math.PI) / 2) * (size * 0.32),
          Math.sin(((i + 0.5) * Math.PI) / 2) * (size * 0.32)
        );
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // 依禮物類型初始化粒子
    const initialCount = typeKey === 'tesla' ? 36 : 42;
    for (let i = 0; i < initialCount; i++) {
      if (typeKey === 'tesla') {
        // 特斯拉：水平高速電光粒子與速度線
        particles.push({
          x: rand(0, width * 0.7),
          y: rand(height * 0.52, height * 0.88),
          vx: rand(6, 15),
          vy: rand(-0.8, 0.8),
          len: rand(22, 68),
          size: rand(2, 4),
          color: palette[i % palette.length],
          alpha: rand(0.4, 0.95),
          isLine: i % 3 === 0
        });
      } else if (typeKey === 'villa') {
        // 大別墅：由下往上浮現的黃金光點與飄落花瓣
        particles.push({
          x: rand(width * 0.25, width * 0.75),
          y: rand(height * 0.45, height * 0.92),
          vx: rand(-0.6, 0.6),
          vy: rand(-1.4, -0.4),
          size: rand(3, 7),
          color: palette[i % palette.length],
          alpha: rand(0.35, 0.95),
          angle: rand(0, Math.PI * 2),
          spin: rand(-0.04, 0.04),
          isPetal: i % 2 === 0
        });
      } else if (typeKey === 'ferris') {
        // 摩天輪：環繞輪盤的柔和星塵與閃爍四角星
        particles.push({
          x: rand(width * 0.25, width * 0.75),
          y: rand(height * 0.25, height * 0.88),
          vx: rand(-0.4, 0.4),
          vy: rand(-0.8, -0.2),
          size: rand(3, 8),
          color: palette[i % palette.length],
          alpha: rand(0.3, 0.95),
          phase: rand(0, Math.PI * 2)
        });
      }
    }

    function renderFrame(now) {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / duration);
      // 最後 20% 時間整體粒子柔和淡出
      const globalFade = progress > 0.8 ? (1 - progress) / 0.2 : 1;

      ctx.clearRect(0, 0, width, height);

      // 星光補給：落地瞬間 (約 620ms) 觸發雙層柔和光圈與星塵爆發
      if (typeKey === 'supply' && elapsed >= 620 && !supplyBurstTriggered) {
        supplyBurstTriggered = true;
        const cx = width * 0.5;
        const cy = height * 0.76;
        shockwaves.push({ x: cx, y: cy, rx: 12, ry: 5, alpha: 0.95, color: '#34d399' });
        shockwaves.push({ x: cx, y: cy, rx: 4, ry: 2, alpha: 0.85, color: '#fbbf24' });

        for (let i = 0; i < 34; i++) {
          const ang = rand(-Math.PI, 0);
          const spd = rand(2.2, 7.5);
          particles.push({
            x: cx,
            y: cy - 15,
            vx: Math.cos(ang) * spd * rand(0.6, 1.4),
            vy: Math.sin(ang) * spd - rand(1, 3),
            gravity: 0.14,
            size: rand(4, 9),
            color: palette[i % palette.length],
            alpha: 1
          });
        }
      }

      // 繪製擴散光圈 (Shockwave Rings)
      for (let i = shockwaves.length - 1; i >= 0; i--) {
        const sw = shockwaves[i];
        sw.rx += 3.8;
        sw.ry += 1.25;
        sw.alpha *= 0.94;
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(sw.x, sw.y, sw.rx, sw.ry, 0, 0, Math.PI * 2);
        ctx.strokeStyle = sw.color;
        ctx.lineWidth = 2.5;
        ctx.globalAlpha = Math.max(0, sw.alpha * globalFade);
        ctx.stroke();
        ctx.restore();
      }

      // 更新並繪製粒子
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        if (p.gravity) p.vy += p.gravity;

        if (typeKey === 'tesla') {
          if (p.x > width) p.x = 0;
          ctx.save();
          ctx.globalAlpha = p.alpha * globalFade;
          if (p.isLine) {
            ctx.strokeStyle = p.color;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(p.x - p.len, p.y);
            ctx.stroke();
          } else {
            // 微型閃電粒子
            drawStarSparkle(p.x, p.y, p.size * 1.6, p.color, p.alpha * globalFade);
          }
          ctx.restore();
        } else if (typeKey === 'villa') {
          if (p.y < height * 0.25) p.y = height * 0.88;
          p.angle += p.spin;
          if (p.isPetal) {
            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate(p.angle);
            ctx.fillStyle = p.color;
            ctx.globalAlpha = p.alpha * globalFade;
            ctx.beginPath();
            ctx.ellipse(0, 0, p.size, p.size * 0.55, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          } else {
            drawStarSparkle(p.x, p.y, p.size, p.color, p.alpha * globalFade);
          }
        } else {
          // 摩天輪與星光補給的閃爍星塵
          const twinkle = p.phase !== undefined ? 0.65 + 0.35 * Math.sin(elapsed * 0.006 + p.phase) : 1;
          drawStarSparkle(p.x, p.y, p.size, p.color, p.alpha * twinkle * globalFade);
        }
      }

      if (elapsed < duration) {
        rafId = requestAnimationFrame(renderFrame);
      }
    }

    rafId = requestAnimationFrame(renderFrame);

    // 回傳清除函式，確保記憶體完全釋放
    return function stopCanvas() {
      if (rafId) cancelAnimationFrame(rafId);
      ctx.clearRect(0, 0, width, height);
      particles.length = 0;
      shockwaves.length = 0;
    };
  }

  /**
   * 播放佇列中的下一個禮物
   */
  function processNextGift() {
    if (isPlaying || giftQueue.length === 0) return;
    isPlaying = true;

    const item = giftQueue.shift();
    const { config, rawName, sender, container } = item;
    const layer = getOrCreateLayer(container);

    // 建立本次特效的 DOM 節點
    const canvas = document.createElement('canvas');
    canvas.className = 'lc-gift-canvas';

    const stage = document.createElement('div');
    stage.className = 'lc-gift-stage';
    stage.dataset.gift = config.key;
    stage.innerHTML = buildGiftSVG(config.key);

    const banner = document.createElement('div');
    banner.className = 'lc-gift-banner';
    banner.style.borderColor = config.accent;
    banner.innerHTML = `
      <span class="lc-gift-banner-badge" style="background:${config.accent};box-shadow:0 0 8px ${config.accent}"></span>
      <span><strong class="lc-gift-banner-sender">${escapeHtml(sender)}</strong> 送出了 <strong class="lc-gift-banner-name">${escapeHtml(rawName)}</strong></span>
    `;

    layer.appendChild(canvas);
    layer.appendChild(stage);
    layer.appendChild(banner);

    const stopParticles = startCanvasParticles(canvas, config.key, config.duration);

    // 結束前讓橫幅先淡出
    const bannerTimer = setTimeout(function () {
      banner.classList.add('lc-banner-out');
    }, Math.max(0, config.duration - 500));

    // 動畫結束後徹底清除 DOM、計時器與 Canvas 迴圈
    const endTimer = setTimeout(function () {
      cleanupCurrent();
      isPlaying = false;
      processNextGift();
    }, config.duration);

    function cleanupCurrent() {
      clearTimeout(bannerTimer);
      clearTimeout(endTimer);
      stopParticles();
      if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
      if (stage.parentNode) stage.parentNode.removeChild(stage);
      if (banner.parentNode) banner.parentNode.removeChild(banner);
      activeCleanup = null;
    }

    activeCleanup = cleanupCurrent;
  }

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /**
   * 公開 API：觸發直播禮物動畫
   * @param {string} giftName - 禮物名稱："摩天輪" | "特斯拉" | "大別墅" | "星光補給"
   * @param {Object} [options] - 選填參數 { sender: "送禮者名稱", container: HTMLElement }
   * @returns {boolean} 是否成功排入播放佇列
   */
  function playGiftEffect(giftName, options) {
    if (typeof giftName !== 'string' || !giftName.trim()) {
      console.warn('[LiveCast Gift] 禮物名稱無效:', giftName);
      return false;
    }

    const cleanName = giftName.trim();
    const config = GIFT_CONFIG[cleanName] || GIFT_CONFIG[cleanName.toLowerCase()];

    // 基本錯誤處理：收到未知禮物時僅印出警告，絕不讓頁面崩潰報錯
    if (!config) {
      console.warn(`[LiveCast Gift] 未知的禮物名稱 "${cleanName}"，已略過特效播放。`);
      return false;
    }

    if (giftQueue.length >= MAX_QUEUE_SIZE) {
      giftQueue.shift(); // 佇列滿載時丟棄最舊的一筆，保護記憶體
    }

    giftQueue.push({
      config: config,
      rawName: cleanName,
      sender: (options && options.sender) ? String(options.sender) : '直播觀眾',
      container: options && options.container ? options.container : null
    });

    processNextGift();
    return true;
  }

  // 掛載至全域 window
  global.playGiftEffect = playGiftEffect;
})(window);
