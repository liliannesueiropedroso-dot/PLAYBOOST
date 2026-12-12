/**
 * Builds an isolated in-memory polyfill for localStorage, sessionStorage, document.cookie,
 * and `new URL(..., 'about:srcdoc')` inside sandboxed iframes without allow-same-origin.
 */
export function buildSandboxedStorageShim(): string {
  return `<script data-playboost-shim="storage">
(function(){
  if (window.__PLAYBOOST_STORAGE_SHIM__) return;
  window.__PLAYBOOST_STORAGE_SHIM__ = true;
  function createMemStorage() {
    var store = Object.create(null);
    return {
      getItem: function(k) { var key = String(k); return Object.prototype.hasOwnProperty.call(store, key) ? store[key] : null; },
      setItem: function(k, v) { store[String(k)] = String(v); },
      removeItem: function(k) { delete store[String(k)]; },
      clear: function() { store = Object.create(null); },
      key: function(i) { var keys = Object.keys(store); return keys[i] !== undefined ? keys[i] : null; },
      get length() { return Object.keys(store).length; }
    };
  }
  try {
    var ls = window.localStorage;
    ls.setItem('__pb_probe__', '1');
    ls.removeItem('__pb_probe__');
  } catch (e) {
    try { Object.defineProperty(window, 'localStorage', { value: createMemStorage(), configurable: true }); } catch (_) {}
  }
  try {
    var ss = window.sessionStorage;
    ss.setItem('__pb_probe__', '1');
    ss.removeItem('__pb_probe__');
  } catch (e) {
    try { Object.defineProperty(window, 'sessionStorage', { value: createMemStorage(), configurable: true }); } catch (_) {}
  }
  try {
    void document.cookie;
  } catch (e) {
    try {
      var memCookie = '';
      Object.defineProperty(document, 'cookie', {
        get: function() { return memCookie; },
        set: function(v) { memCookie = String(v || ''); },
        configurable: true
      });
    } catch (_) {}
  }
  if (typeof window.URL === 'function') {
    var NativeURL = window.URL;
    var SafeURL = function(url, base) {
      var baseStr =
        typeof base === 'string'
          ? base
          : (base && typeof base.href === 'string' ? base.href : '');
      if (
        baseStr &&
        (baseStr.indexOf('about:srcdoc') === 0 || baseStr === 'null' || baseStr.indexOf('about:blank') === 0)
      ) {
        return new NativeURL(url, 'https://playboost-sandbox.local/');
      }
      if (arguments.length >= 2 && base !== undefined) {
        return new NativeURL(url, base);
      }
      return new NativeURL(url);
    };
    SafeURL.prototype = NativeURL.prototype;
    SafeURL.createObjectURL = NativeURL.createObjectURL ? NativeURL.createObjectURL.bind(NativeURL) : undefined;
    SafeURL.revokeObjectURL = NativeURL.revokeObjectURL ? NativeURL.revokeObjectURL.bind(NativeURL) : undefined;
    SafeURL.canParse = NativeURL.canParse ? NativeURL.canParse.bind(NativeURL) : undefined;
    try { window.URL = SafeURL; } catch (_) {}
  }
})();
</script>`;
}

function injectIntoHeadStart(htmlContent: string, snippet: string): string {
  if (/<head[^>]*>/i.test(htmlContent)) {
    return htmlContent.replace(/<head([^>]*)>/i, (_m, attrs) => `<head${attrs}>\n${snippet}`);
  }
  if (/<html[^>]*>/i.test(htmlContent)) {
    return htmlContent.replace(/<html([^>]*)>/i, (_m, attrs) => `<html${attrs}><head>\n${snippet}\n</head>`);
  }
  return `${snippet}\n${htmlContent}`;
}

/**
 * Builds or injects the NexusPortal postMessage SDK bridge into an isolated HTML5 document
 * rendered inside `<iframe sandbox="allow-scripts allow-pointer-lock">` (without allow-same-origin).
 */
export function buildPortalSdkSnippet(gameId: string): string {
  const safeId = gameId.replace(/[^a-zA-Z0-9_-]/g, '');
  return `
  <script>
    window.__NEXUS_PORTAL__ = { gameId: "${safeId}", platformUrl: "*", sdkVersion: "0.9.0-stub" };
    window.NexusPortal = window.NexusPortal || {
      init: function(cfg) {
        window.parent.postMessage({ source: "nexus-portal-sdk", type: "portal:init", gameId: "${safeId}", payload: cfg || {} }, "*");
        return Promise.resolve({ locale: "es", consent: false });
      },
      gameplayStart: function() {
        window.parent.postMessage({ source: "nexus-portal-sdk", type: "portal:gameplayStart", gameId: "${safeId}", payload: {} }, "*");
      },
      gameplayStop: function() {
        window.parent.postMessage({ source: "nexus-portal-sdk", type: "portal:gameplayStop", gameId: "${safeId}", payload: {} }, "*");
      },
      showAd: function(type) {
        window.parent.postMessage({ source: "nexus-portal-sdk", type: "portal:adRequest", gameId: "${safeId}", payload: { adType: type || "rewarded", stub: true } }, "*");
        return Promise.resolve({ rewarded: true, reason: "sdk_stub" });
      },
      track: function(event, data) {
        window.parent.postMessage({ source: "nexus-portal-sdk", type: "portal:track", gameId: "${safeId}", payload: { event: event, data: data || {} } }, "*");
      }
    };
  </script>`;
}

export function injectPortalSdkIntoHtml(htmlContent: string, gameId: string): string {
  let out = htmlContent;
  if (!out.includes('__PLAYBOOST_STORAGE_SHIM__')) {
    out = injectIntoHeadStart(out, buildSandboxedStorageShim());
  }
  if (!out.includes('__NEXUS_PORTAL__')) {
    const snippet = buildPortalSdkSnippet(gameId);
    if (/<\/head>/i.test(out)) {
      out = out.replace(/<\/head>/i, () => `${snippet}\n</head>`);
    } else {
      out = `${snippet}\n${out}`;
    }
  }
  return out;
}

const PIXI_SCRIPT_SRC_RE = /<script\b[^>]*src=["'](?:\.?\/)?(?:js\/|vendor\/|libs?\/)?pixi(?:\.min)?\.js["'][^>]*>/i;
const THREE_SCRIPT_SRC_RE = /<script\b[^>]*src=["'](?:\.?\/)?(?:js\/|vendor\/|libs?\/)?three(?:\.min)?\.js["'][^>]*>/i;

export function detectVendorRepairNeeds(htmlContent: string): { needsPixi: boolean; needsThree: boolean; needsRuntimeFix: boolean } {
  if (!htmlContent) return { needsPixi: false, needsThree: false, needsRuntimeFix: false };
  const needsPixi = PIXI_SCRIPT_SRC_RE.test(htmlContent);
  const inlinedThreeMatch = htmlContent.match(
    /<script\b[^>]*data-inlined=["'][^"']*three(?:\.min)?\.js["'][^>]*>([\s\S]*?)<\/script>/i,
  );
  const needsThree =
    THREE_SCRIPT_SRC_RE.test(htmlContent) ||
    Boolean(inlinedThreeMatch && !inlinedThreeMatch[1].includes('WebGLRenderer'));
  const needsRuntimeFix =
    /if\s*\(\s*ch\s*===\s*'\s*<\/body>/i.test(htmlContent);
  return { needsPixi, needsThree, needsRuntimeFix };
}

export function repairLegacyVendorScripts(
  htmlContent: string,
  vendors: { pixi?: string | null; three?: string | null },
): string {
  let out = htmlContent;
  if (/if\s*\(\s*ch\s*===\s*'\s*<\/body>/i.test(out)) {
    out = out.replace(
      /if\s*\(\s*ch\s*===\s*'[\s\S]*?<\/html>\s*(?=\|\|\s*\(ch\s*>=\s*'a')/gi,
      () => `if (ch === '$' `,
    );
  }
  if (vendors.pixi) {
    const safePixi = vendors.pixi.replace(/<\/script/gi, '<\\/script');
    // Repair corrupted data-inlined="js/pixi.min.js" block caused by legacy $' replace splicing
    out = out.replace(
      /<script\b[^>]*data-inlined=["']js\/pixi\.min\.js["'][^>]*>[\s\S]*?(?=<script\b[^>]*data-inlined=["']js\/(?:game-data|nexus-offline-assets|portal-sdk|nexus-runtime)\.js["'])/i,
      () => `<script data-inlined="js/pixi.min.js">\n${safePixi}\n</script>\n  `,
    );
    out = out.replace(
      /<script\b[^>]*src=["'](?:\.?\/)?(?:js\/|vendor\/|libs?\/)?pixi(?:\.min)?\.js["'][^>]*>\s*<\/script>/gi,
      () => `<script data-inlined="js/pixi.min.js">\n${safePixi}\n</script>`,
    );
  }
  if (vendors.three) {
    const safeThree = vendors.three.replace(/<\/script/gi, '<\\/script');
    out = out.replace(
      /<script\b[^>]*data-inlined=["']js\/three\.min\.js["'][^>]*>[\s\S]*?(?=<script\b[^>]*data-inlined=["']js\/(?:game-data|nexus-offline-assets|portal-sdk|nexus-3d-runtime)\.js["'])/i,
      () => `<script data-inlined="js/three.min.js">\n${safeThree}\n</script>\n  `,
    );
    out = out.replace(
      /<script\b[^>]*data-inlined=["'][^"']*three(?:\.min)?\.js["'][^>]*>[\s\S]*?<\/script>/i,
      (block) => (block.includes('WebGLRenderer') ? block : `<script data-inlined="js/three.min.js">\n${safeThree}\n</script>`),
    );
    out = out.replace(
      /<script\b[^>]*src=["'](?:\.?\/)?(?:js\/|vendor\/|libs?\/)?three(?:\.min)?\.js["'][^>]*>\s*<\/script>/gi,
      () => `<script data-inlined="js/three.min.js">\n${safeThree}\n</script>`,
    );
  }
  return out;
}

export function prepareSandboxedGameHtml(
  htmlContent: string,
  gameId: string,
  vendors?: { pixi?: string | null; three?: string | null },
  parentOrigin?: string,
): string {
  const needs = detectVendorRepairNeeds(htmlContent);
  const repaired =
    needs.needsPixi || needs.needsThree || needs.needsRuntimeFix
      ? repairLegacyVendorScripts(htmlContent, vendors || {})
      : htmlContent;
  let out = injectPortalSdkIntoHtml(repaired, gameId);
  const resolvedOrigin =
    parentOrigin ||
    (typeof window !== 'undefined' && window.location?.origin && window.location.origin !== 'null'
      ? window.location.origin
      : '');
  if (resolvedOrigin && !out.includes('__PLAYBOOST_PARENT_ORIGIN__')) {
    const safeOrigin = JSON.stringify(resolvedOrigin).replace(/<\/script/gi, '<\\/script');
    out = injectIntoHeadStart(
      out,
      `<script data-playboost-shim="origin">window.__PLAYBOOST_PARENT_ORIGIN__=${safeOrigin};</script>`,
    );
  }
  return out;
}

export function buildSandboxedGameHtml(runtimeKey: string, gameTitle: string, gameId: string): string {
  const safeTitle = gameTitle.replace(/[<>&"']/g, '');
  const sdkSnippet = buildPortalSdkSnippet(gameId);
  const gameScript = getGameScriptByKey(runtimeKey, safeTitle);

  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${safeTitle}</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; user-select: none; }
  html, body { width: 100%; height: 100%; overflow: hidden; background: #0A0A12; color: #F5F7FF; font-family: system-ui, -apple-system, sans-serif; }
  canvas { display: block; width: 100%; height: 100%; }
  #hud { position: fixed; top: 14px; left: 16px; right: 16px; display: flex; justify-content: space-between; align-items: center; pointer-events: none; z-index: 10; }
  .hud-pill { background: rgba(18,18,28,0.88); border: 1px solid rgba(255,255,255,0.1); padding: 8px 14px; border-radius: 10px; font-size: 13px; font-variant-numeric: tabular-nums; display: flex; gap: 14px; align-items: center; }
  .hud-actions { pointer-events: auto; display: flex; gap: 8px; }
  .btn { cursor: pointer; background: #7C5CFF; color: #fff; border: none; border-radius: 8px; padding: 8px 14px; font-weight: 600; font-size: 13px; }
  .btn-sec { background: rgba(18,18,28,0.92); color: #F5F7FF; border: 1px solid rgba(255,255,255,0.16); }
  #overlay { position: fixed; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; background: rgba(10,10,18,0.82); z-index: 20; text-align: center; padding: 24px; }
  #overlay h1 { font-size: 32px; font-weight: 800; margin-bottom: 8px; letter-spacing: -0.02em; }
  #overlay p { color: #9AA3B2; font-size: 14px; max-width: 420px; margin-bottom: 20px; line-height: 1.5; }
  .hint { margin-top: 14px; font-size: 12px; color: #9AA3B2; }
</style>
${sdkSnippet}
</head>
<body>
  <div id="hud">
    <div class="hud-pill">
      <strong id="hudTitle">${safeTitle}</strong>
      <span id="hudStat1">Puntos: 0</span>
      <span id="hudStat2">Nivel: 1</span>
    </div>
    <div class="hud-actions">
      <button class="btn btn-sec" id="btnAd" type="button">Test SDK Ad</button>
      <button class="btn btn-sec" id="btnReset" type="button">Reiniciar</button>
    </div>
  </div>
  <div id="overlay">
    <h1 id="ovTitle">${safeTitle}</h1>
    <p id="ovDesc">Cargado en runtime aislado Nexus Engine.</p>
    <button class="btn" id="btnStart" type="button">Iniciar partida</button>
    <div class="hint" id="ovHint"></div>
  </div>
  <canvas id="c"></canvas>
  <script>
    ${gameScript}
  </script>
</body>
</html>`;
}

function getGameScriptByKey(key: string, safeTitle: string): string {
  if (key === 'pulse-matrix') {
    return `
      const canvas = document.getElementById('c');
      const ctx = canvas.getContext('2d');
      const overlay = document.getElementById('overlay');
      const ovDesc = document.getElementById('ovDesc');
      const ovHint = document.getElementById('ovHint');
      const stat1 = document.getElementById('hudStat1');
      const stat2 = document.getElementById('hudStat2');
      ovDesc.textContent = 'Haz clic en los nodos de prisma para alinear el haz de luz desde el emisor izquierdo hasta el núcleo derecho.';
      ovHint.textContent = 'Clic o toque para rotar prismas · R para reiniciar';
      let W = 0, H = 0, level = 1, moves = 0, started = false, solved = false;
      const cols = 5, rows = 4;
      let grid = [];
      function initLevel() {
        solved = false; moves = 0;
        grid = [];
        for (let r = 0; r < rows; r++) {
          const row = [];
          for (let c = 0; c < cols; c++) {
            const isPath = r === 1;
            row.push({ angle: isPath ? ((c + level) % 2) : Math.floor(Math.random() * 4), target: isPath ? 0 : -1 });
          }
          grid.push(row);
        }
        grid[1][2].angle = 1;
        stat1.textContent = 'Movimientos: 0';
        stat2.textContent = 'Nivel: ' + level;
      }
      function resize() { W = canvas.width = window.innerWidth; H = canvas.height = window.innerHeight; }
      window.addEventListener('resize', resize); resize(); initLevel();
      NexusPortal.init({ locale: 'es' });

      function start() {
        started = true;
        overlay.style.display = 'none';
        NexusPortal.gameplayStart();
      }
      document.getElementById('btnStart').onclick = start;
      document.getElementById('btnReset').onclick = () => { initLevel(); if (!started) start(); };
      document.getElementById('btnAd').onclick = () => {
        NexusPortal.showAd('rewarded').then(() => {
          grid[1].forEach(cell => cell.angle = 0);
          checkSolved();
        });
      };

      function checkSolved() {
        const ok = grid[1].every(cell => cell.angle % 2 === 0);
        if (ok && !solved) {
          solved = true;
          NexusPortal.track('level_clear', { level, moves });
          setTimeout(() => { level++; initLevel(); }, 700);
        }
      }

      canvas.addEventListener('pointerdown', (e) => {
        if (!started) return;
        const size = Math.min(W / (cols + 2), H / (rows + 2), 92);
        const ox = (W - cols * size) / 2;
        const oy = (H - rows * size) / 2 + 16;
        const c = Math.floor((e.clientX - ox) / size);
        const r = Math.floor((e.clientY - oy) / size);
        if (r >= 0 && r < rows && c >= 0 && c < cols) {
          grid[r][c].angle = (grid[r][c].angle + 1) % 4;
          moves++;
          stat1.textContent = 'Movimientos: ' + moves;
          checkSolved();
        }
      });

      function loop() {
        ctx.fillStyle = '#0A0A12';
        ctx.fillRect(0, 0, W, H);
        const size = Math.min(W / (cols + 2), H / (rows + 2), 92);
        const ox = (W - cols * size) / 2;
        const oy = (H - rows * size) / 2 + 16;
        let beamActive = true;
        for (let c = 0; c < cols; c++) {
          const cx = ox + c * size + size / 2;
          const cy = oy + 1 * size + size / 2;
          if (beamActive) {
            ctx.strokeStyle = solved ? '#A3E635' : '#22D3EE';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.moveTo(c === 0 ? ox - 40 : cx - size / 2, cy);
            ctx.lineTo(cx, cy);
            ctx.stroke();
            if (grid[1][c].angle % 2 !== 0) beamActive = false;
            else {
              ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(c === cols - 1 ? ox + cols * size + 40 : cx + size / 2, cy); ctx.stroke();
            }
          }
        }
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const x = ox + c * size + 6;
            const y = oy + r * size + 6;
            const s = size - 12;
            ctx.fillStyle = r === 1 ? '#181828' : '#12121C';
            ctx.strokeStyle = r === 1 && grid[r][c].angle % 2 === 0 ? '#22D3EE' : 'rgba(255,255,255,0.12)';
            ctx.lineWidth = 1.5;
            ctx.beginPath(); ctx.roundRect(x, y, s, s, 10); ctx.fill(); ctx.stroke();
            ctx.save();
            ctx.translate(x + s / 2, y + s / 2);
            ctx.rotate((grid[r][c].angle * Math.PI) / 2);
            ctx.fillStyle = '#7C5CFF';
            ctx.fillRect(-s * 0.28, -4, s * 0.56, 8);
            ctx.restore();
          }
        }
        requestAnimationFrame(loop);
      }
      requestAnimationFrame(loop);
    `;
  }

  if (key === 'astro-tycoon') {
    return `
      const canvas = document.getElementById('c');
      const ctx = canvas.getContext('2d');
      const overlay = document.getElementById('overlay');
      const ovDesc = document.getElementById('ovDesc');
      const ovHint = document.getElementById('ovHint');
      const stat1 = document.getElementById('hudStat1');
      const stat2 = document.getElementById('hudStat2');
      ovDesc.textContent = 'Haz clic en la estación central para extraer mineral o adquiere drones automatizados haciendo clic en los módulos orbitales.';
      ovHint.textContent = 'Clic en el asteroide (+Créditos) · Clic en los anillos para mejorar drones';
      let W = 0, H = 0, credits = 25, drones = 1, rate = 2, started = false, angle = 0;
      function resize() { W = canvas.width = window.innerWidth; H = canvas.height = window.innerHeight; }
      window.addEventListener('resize', resize); resize();
      NexusPortal.init({ locale: 'es' });
      function start() { started = true; overlay.style.display = 'none'; NexusPortal.gameplayStart(); }
      document.getElementById('btnStart').onclick = start;
      document.getElementById('btnReset').onclick = () => { credits = 25; drones = 1; rate = 2; if (!started) start(); };
      document.getElementById('btnAd').onclick = () => { NexusPortal.showAd('rewarded').then(() => { credits += 100; }); };
      setInterval(() => { if (started) credits += drones * rate; }, 1000);
      canvas.addEventListener('pointerdown', (e) => {
        if (!started) return;
        const dx = e.clientX - W / 2, dy = e.clientY - H / 2;
        const dist = Math.hypot(dx, dy);
        if (dist < 75) { credits += 5; }
        else if (credits >= drones * 25) {
          credits -= drones * 25;
          drones++;
          NexusPortal.track('upgrade_drone', { drones });
        }
      });
      function loop() {
        angle += 0.015;
        ctx.fillStyle = '#0A0A12'; ctx.fillRect(0, 0, W, H);
        const cx = W / 2, cy = H / 2;
        ctx.strokeStyle = 'rgba(124,92,255,0.28)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(cx, cy, 140, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = '#1E1E32'; ctx.strokeStyle = '#22D3EE'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(cx, cy, 58, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#F5F7FF'; ctx.font = 'bold 14px system-ui'; ctx.textAlign = 'center';
        ctx.fillText('EXTRAER (+5)', cx, cy + 5);
        for (let i = 0; i < drones; i++) {
          const a = angle + (i * Math.PI * 2) / drones;
          const x = cx + Math.cos(a) * 140, y = cy + Math.sin(a) * 140;
          ctx.fillStyle = '#A3E635';
          ctx.beginPath(); ctx.arc(x, y, 10, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = '#9AA3B2'; ctx.font = '13px system-ui';
        ctx.fillText('Clic fuera del núcleo para añadir dron (Coste: ' + (drones * 25) + ' Cr)', cx, cy + 190);
        stat1.textContent = 'Créditos: ' + Math.floor(credits);
        stat2.textContent = 'Drones: ' + drones + ' (' + (drones * rate) + '/s)';
        requestAnimationFrame(loop);
      }
      requestAnimationFrame(loop);
    `;
  }

  if (key === 'vector-strike') {
    return `
      const canvas = document.getElementById('c');
      const ctx = canvas.getContext('2d');
      const overlay = document.getElementById('overlay');
      const ovDesc = document.getElementById('ovDesc');
      const ovHint = document.getElementById('ovHint');
      const stat1 = document.getElementById('hudStat1');
      const stat2 = document.getElementById('hudStat2');
      ovDesc.textContent = 'Esquiva drones hostiles y dispara pulsos cinéticos para defender el sector.';
      ovHint.textContent = 'WASD o Flechas para moverte · Clic para disparar';
      let W = 0, H = 0, px = 0, py = 0, hp = 3, score = 0, started = false, keys = {}, bullets = [], enemies = [], spawnT = 0;
      function resize() { W = canvas.width = window.innerWidth; H = canvas.height = window.innerHeight; if (!px) { px = W/2; py = H/2; } }
      window.addEventListener('resize', resize); resize();
      window.addEventListener('keydown', e => keys[e.key.toLowerCase()] = true);
      window.addEventListener('keyup', e => keys[e.key.toLowerCase()] = false);
      NexusPortal.init({ locale: 'es' });
      function reset() { px = W/2; py = H/2; hp = 3; score = 0; bullets = []; enemies = []; }
      function start() { reset(); started = true; overlay.style.display = 'none'; NexusPortal.gameplayStart(); }
      document.getElementById('btnStart').onclick = start;
      document.getElementById('btnReset').onclick = start;
      document.getElementById('btnAd').onclick = () => { NexusPortal.showAd('rewarded').then(() => { hp = Math.min(5, hp + 1); }); };
      canvas.addEventListener('pointerdown', (e) => {
        if (!started) return;
        const a = Math.atan2(e.clientY - py, e.clientX - px);
        bullets.push({ x: px, y: py, vx: Math.cos(a) * 9, vy: Math.sin(a) * 9 });
      });
      function loop() {
        ctx.fillStyle = '#0A0A12'; ctx.fillRect(0, 0, W, H);
        if (started) {
          if (keys['w'] || keys['arrowup']) py -= 4.5;
          if (keys['s'] || keys['arrowdown']) py += 4.5;
          if (keys['a'] || keys['arrowleft']) px -= 4.5;
          if (keys['d'] || keys['arrowright']) px += 4.5;
          px = Math.max(20, Math.min(W - 20, px));
          py = Math.max(60, Math.min(H - 20, py));
          spawnT++;
          if (spawnT > 45) {
            spawnT = 0;
            const side = Math.floor(Math.random() * 4);
            const ex = side === 0 ? 0 : side === 1 ? W : Math.random() * W;
            const ey = side === 2 ? 0 : side === 3 ? H : Math.random() * H;
            enemies.push({ x: ex, y: ey, s: 1.9 + score * 0.01 });
          }
          bullets = bullets.filter(b => { b.x += b.vx; b.y += b.vy; return b.x > 0 && b.x < W && b.y > 0 && b.y < H; });
          for (let i = enemies.length - 1; i >= 0; i--) {
            const en = enemies[i];
            const a = Math.atan2(py - en.y, px - en.x);
            en.x += Math.cos(a) * en.s; en.y += Math.sin(a) * en.s;
            if (Math.hypot(px - en.x, py - en.y) < 22) {
              enemies.splice(i, 1); hp--;
              if (hp <= 0) {
                started = false;
                overlay.style.display = 'flex';
                document.getElementById('ovTitle').textContent = 'Fin de partida · ' + score + ' pts';
                NexusPortal.gameplayStop();
              }
              continue;
            }
            for (let j = bullets.length - 1; j >= 0; j--) {
              if (Math.hypot(bullets[j].x - en.x, bullets[j].y - en.y) < 18) {
                enemies.splice(i, 1); bullets.splice(j, 1); score += 10; break;
              }
            }
          }
        }
        ctx.fillStyle = '#22D3EE'; ctx.beginPath(); ctx.arc(px, py, 14, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#A3E635'; bullets.forEach(b => { ctx.beginPath(); ctx.arc(b.x, b.y, 4, 0, Math.PI * 2); ctx.fill(); });
        ctx.fillStyle = '#FB7185'; enemies.forEach(en => { ctx.beginPath(); ctx.arc(en.x, en.y, 12, 0, Math.PI * 2); ctx.fill(); });
        stat1.textContent = 'Puntos: ' + score;
        stat2.textContent = 'Escudo: ' + hp;
        requestAnimationFrame(loop);
      }
      requestAnimationFrame(loop);
    `;
  }

  if (key === 'hexa-clash') {
    return `
      const canvas = document.getElementById('c');
      const ctx = canvas.getContext('2d');
      const overlay = document.getElementById('overlay');
      const ovDesc = document.getElementById('ovDesc');
      const ovHint = document.getElementById('ovHint');
      const stat1 = document.getElementById('hudStat1');
      const stat2 = document.getElementById('hudStat2');
      ovDesc.textContent = 'Captura hexágonos de territorio antes de que los bots rivales dominen el tablero.';
      ovHint.textContent = 'Flechas o WASD para conquistar celdas adyacentes';
      let W = 0, H = 0, cols = 12, rows = 8, px = 2, py = 3, score = 1, botScore = 1, started = false;
      let board = [];
      let bx = 9, by = 4, tick = 0;
      function reset() {
        board = Array.from({ length: rows }, () => Array(cols).fill(0));
        px = 2; py = 3; bx = 9; by = 4;
        board[py][px] = 1; board[by][bx] = 2;
        score = 1; botScore = 1;
      }
      function resize() { W = canvas.width = window.innerWidth; H = canvas.height = window.innerHeight; }
      window.addEventListener('resize', resize); resize(); reset();
      NexusPortal.init({ locale: 'es' });
      function start() { reset(); started = true; overlay.style.display = 'none'; NexusPortal.gameplayStart(); }
      document.getElementById('btnStart').onclick = start;
      document.getElementById('btnReset').onclick = start;
      document.getElementById('btnAd').onclick = () => { NexusPortal.showAd('interstitial'); };
      function recount() {
        score = 0; botScore = 0;
        board.forEach(r => r.forEach(c => { if (c === 1) score++; else if (c === 2) botScore++; }));
      }
      window.addEventListener('keydown', (e) => {
        if (!started) return;
        const k = e.key.toLowerCase();
        if (k === 'w' || k === 'arrowup') py = Math.max(0, py - 1);
        else if (k === 's' || k === 'arrowdown') py = Math.min(rows - 1, py + 1);
        else if (k === 'a' || k === 'arrowleft') px = Math.max(0, px - 1);
        else if (k === 'd' || k === 'arrowright') px = Math.min(cols - 1, px + 1);
        else return;
        board[py][px] = 1;
        recount();
      });
      function loop() {
        ctx.fillStyle = '#0A0A12'; ctx.fillRect(0, 0, W, H);
        if (started) {
          tick++;
          if (tick % 20 === 0) {
            const dirs = [[1,0],[-1,0],[0,1],[0,-1]];
            const d = dirs[Math.floor(Math.random() * 4)];
            bx = Math.max(0, Math.min(cols - 1, bx + d[0]));
            by = Math.max(0, Math.min(rows - 1, by + d[1]));
            board[by][bx] = 2;
            recount();
          }
        }
        const size = Math.min(W / (cols + 2), H / (rows + 2), 54);
        const ox = (W - cols * size) / 2, oy = (H - rows * size) / 2 + 16;
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const x = ox + c * size + 3, y = oy + r * size + 3, s = size - 6;
            const owner = board[r][c];
            ctx.fillStyle = owner === 1 ? '#7C5CFF' : owner === 2 ? '#22D3EE' : '#151524';
            ctx.beginPath(); ctx.roundRect(x, y, s, s, 8); ctx.fill();
            if (r === py && c === px) { ctx.strokeStyle = '#A3E635'; ctx.lineWidth = 3; ctx.stroke(); }
          }
        }
        stat1.textContent = 'Tu territorio: ' + score;
        stat2.textContent = 'Rival: ' + botScore;
        requestAnimationFrame(loop);
      }
      requestAnimationFrame(loop);
    `;
  }

  if (key === 'chrono-breaker') {
    return `
      const canvas = document.getElementById('c');
      const ctx = canvas.getContext('2d');
      const overlay = document.getElementById('overlay');
      const ovDesc = document.getElementById('ovDesc');
      const ovHint = document.getElementById('ovHint');
      const stat1 = document.getElementById('hudStat1');
      const stat2 = document.getElementById('hudStat2');
      ovDesc.textContent = 'Destruye todos los prismas temporales controlando la plataforma deflectora.';
      ovHint.textContent = 'Mueve el ratón o usa A / D / Flechas';
      let W = 0, H = 0, padX = 0, padW = 110, bx = 0, by = 0, vx = 4, vy = -4.5, score = 0, lives = 3, started = false, bricks = [];
      function initBricks() {
        bricks = [];
        const cols = 8, rows = 4, bw = Math.min(84, (W - 80) / cols);
        const ox = (W - cols * bw) / 2;
        for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) bricks.push({ x: ox + c * bw + 4, y: 80 + r * 28, w: bw - 8, h: 20, alive: true });
      }
      function resize() { W = canvas.width = window.innerWidth; H = canvas.height = window.innerHeight; padX = W / 2 - padW / 2; initBricks(); }
      window.addEventListener('resize', resize); resize();
      NexusPortal.init({ locale: 'es' });
      function start() { score = 0; lives = 3; bx = W / 2; by = H - 90; vx = 4.2; vy = -4.5; initBricks(); started = true; overlay.style.display = 'none'; NexusPortal.gameplayStart(); }
      document.getElementById('btnStart').onclick = start;
      document.getElementById('btnReset').onclick = start;
      document.getElementById('btnAd').onclick = () => { NexusPortal.showAd('rewarded').then(() => { lives++; }); };
      window.addEventListener('pointermove', e => { padX = Math.max(12, Math.min(W - padW - 12, e.clientX - padW / 2)); });
      function loop() {
        ctx.fillStyle = '#0A0A12'; ctx.fillRect(0, 0, W, H);
        if (started) {
          bx += vx; by += vy;
          if (bx < 10 || bx > W - 10) vx = -vx;
          if (by < 56) vy = -vy;
          if (by > H - 46 && bx > padX && bx < padX + padW && vy > 0) {
            vy = -Math.abs(vy);
            vx = ((bx - (padX + padW / 2)) / (padW / 2)) * 5.5;
          }
          if (by > H) {
            lives--;
            if (lives <= 0) { started = false; overlay.style.display = 'flex'; document.getElementById('ovTitle').textContent = 'Partida finalizada · ' + score; NexusPortal.gameplayStop(); }
            else { bx = W / 2; by = H - 90; vy = -4.5; }
          }
          bricks.forEach(br => {
            if (br.alive && bx > br.x && bx < br.x + br.w && by > br.y && by < br.y + br.h) {
              br.alive = false; vy = -vy; score += 25;
            }
          });
          if (bricks.every(b => !b.alive)) initBricks();
        }
        bricks.forEach(br => { if (br.alive) { ctx.fillStyle = '#7C5CFF'; ctx.beginPath(); ctx.roundRect(br.x, br.y, br.w, br.h, 5); ctx.fill(); } });
        ctx.fillStyle = '#22D3EE'; ctx.beginPath(); ctx.roundRect(padX, H - 36, padW, 12, 6); ctx.fill();
        ctx.fillStyle = '#FB7185'; ctx.beginPath(); ctx.arc(bx, by, 8, 0, Math.PI * 2); ctx.fill();
        stat1.textContent = 'Puntos: ' + score;
        stat2.textContent = 'Vidas: ' + lives;
        requestAnimationFrame(loop);
      }
      requestAnimationFrame(loop);
    `;
  }

  // Default: 'orbital-drift' or custom 'nexus-sandbox'
  return `
    const canvas = document.getElementById('c');
    const ctx = canvas.getContext('2d');
    const overlay = document.getElementById('overlay');
    const ovDesc = document.getElementById('ovDesc');
    const ovHint = document.getElementById('ovHint');
    const stat1 = document.getElementById('hudStat1');
    const stat2 = document.getElementById('hudStat2');
    ovDesc.textContent = 'Esquiva las barreras de energía en la pista orbital de ${safeTitle} y acumula velocidad máxima.';
    ovHint.textContent = 'Flechas Izquierda / Derecha o A / D · Toque lateral en móvil';
    let W = 0, H = 0, lane = 1, score = 0, speed = 4.5, started = false, obstacles = [], tick = 0;
    function resize() { W = canvas.width = window.innerWidth; H = canvas.height = window.innerHeight; }
    window.addEventListener('resize', resize); resize();
    NexusPortal.init({ locale: 'es' });
    function start() { lane = 1; score = 0; speed = 4.5; obstacles = []; started = true; overlay.style.display = 'none'; NexusPortal.gameplayStart(); }
    document.getElementById('btnStart').onclick = start;
    document.getElementById('btnReset').onclick = start;
    document.getElementById('btnAd').onclick = () => { NexusPortal.showAd('rewarded').then(() => { score += 50; }); };
    window.addEventListener('keydown', e => {
      if (!started) return;
      const k = e.key.toLowerCase();
      if (k === 'arrowleft' || k === 'a') lane = Math.max(0, lane - 1);
      if (k === 'arrowright' || k === 'd') lane = Math.min(2, lane + 1);
    });
    canvas.addEventListener('pointerdown', e => {
      if (!started) return;
      if (e.clientX < W / 2) lane = Math.max(0, lane - 1);
      else lane = Math.min(2, lane + 1);
    });
    function loop() {
      ctx.fillStyle = '#0A0A12'; ctx.fillRect(0, 0, W, H);
      const trackW = Math.min(360, W - 48);
      const ox = (W - trackW) / 2;
      const laneW = trackW / 3;
      ctx.fillStyle = '#12121E'; ctx.fillRect(ox, 0, trackW, H);
      ctx.strokeStyle = 'rgba(34,211,238,0.22)'; ctx.lineWidth = 2;
      for (let i = 1; i < 3; i++) { ctx.beginPath(); ctx.moveTo(ox + i * laneW, 0); ctx.lineTo(ox + i * laneW, H); ctx.stroke(); }
      if (started) {
        tick++; score += 1; speed = Math.min(11, 4.5 + score * 0.002);
        if (tick % 38 === 0) obstacles.push({ lane: Math.floor(Math.random() * 3), y: -30 });
        for (let i = obstacles.length - 1; i >= 0; i--) {
          obstacles[i].y += speed;
          if (obstacles[i].y > H - 96 && obstacles[i].y < H - 46 && obstacles[i].lane === lane) {
            started = false;
            overlay.style.display = 'flex';
            document.getElementById('ovTitle').textContent = 'Choque orbital · ' + score + ' m';
            NexusPortal.gameplayStop();
            NexusPortal.track('run_end', { score });
          }
          if (obstacles[i] && obstacles[i].y > H + 40) obstacles.splice(i, 1);
        }
      }
      ctx.fillStyle = '#FB7185';
      obstacles.forEach(ob => { ctx.beginPath(); ctx.roundRect(ox + ob.lane * laneW + 14, ob.y, laneW - 28, 26, 6); ctx.fill(); });
      const px = ox + lane * laneW + laneW / 2, py = H - 72;
      ctx.fillStyle = '#22D3EE';
      ctx.beginPath(); ctx.moveTo(px, py - 20); ctx.lineTo(px + 18, py + 18); ctx.lineTo(px - 18, py + 18); ctx.closePath(); ctx.fill();
      stat1.textContent = 'Distancia: ' + score + ' m';
      stat2.textContent = 'Velocidad: ' + Math.round(speed * 40) + ' km/h';
      requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);
  `;
}
