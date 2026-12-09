import { GameCategory } from '../types/arcade';

export interface StudioTemplate {
  id: string;
  name: string;
  category: GameCategory;
  description: string;
  controls: string;
  defaultColors: {
    bg: string;
    primary: string;
    accent: string;
  };
  buildCode: (opts: { title: string; bg: string; primary: string; accent: string; speed: number }) => string;
}

export const STUDIO_TEMPLATES: StudioTemplate[] = [
  {
    id: 'arena-shooter',
    name: 'Arena Táctica 2D',
    category: 'Acción',
    description: 'Combate en arena cerrada con disparos direccionales, oleadas progresivas y puntuación en vivo.',
    controls: 'WASD o Flechas para moverte · Clic izquierdo para disparar',
    defaultColors: { bg: '#0A0A12', primary: '#22D3EE', accent: '#FB7185' },
    buildCode: ({ title, bg, primary, accent, speed }) => `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8" />
<title>${title}</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; user-select: none; }
  html, body { width: 100%; height: 100%; overflow: hidden; background: ${bg}; color: #F5F7FF; font-family: system-ui, sans-serif; }
  canvas { display: block; width: 100%; height: 100%; }
  #hud { position: fixed; top: 14px; left: 16px; right: 16px; display: flex; justify-content: space-between; pointer-events: none; z-index: 10; }
  .pill { background: rgba(18,18,28,0.9); border: 1px solid rgba(255,255,255,0.12); padding: 8px 14px; border-radius: 10px; font-size: 13px; display: flex; gap: 14px; }
  #overlay { position: fixed; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; background: rgba(10,10,18,0.94); z-index: 20; text-align: center; padding: 24px; }
  .btn { cursor: pointer; background: ${primary}; color: #0A0A12; border: none; border-radius: 10px; padding: 10px 20px; font-weight: 700; font-size: 14px; margin-top: 16px; }
</style>
</head>
<body>
  <div id="hud">
    <div class="pill"><strong>${title}</strong><span id="score">Puntos: 0</span><span id="hp">Escudo: 3</span></div>
  </div>
  <div id="overlay">
    <h1 id="ovTitle">${title}</h1>
    <p style="color:#9AA3B2;margin-top:8px;">WASD / Flechas para esquivar · Clic para disparar</p>
    <button class="btn" id="btnStart" type="button">Iniciar partida</button>
  </div>
  <canvas id="c"></canvas>
  <script>
    const canvas = document.getElementById('c');
    const ctx = canvas.getContext('2d');
    const overlay = document.getElementById('overlay');
    let W = 0, H = 0, px = 0, py = 0, score = 0, hp = 3, running = false, keys = {}, bullets = [], enemies = [], tick = 0;
    const speed = ${speed};
    function resize() { W = canvas.width = window.innerWidth; H = canvas.height = window.innerHeight; if (!px) { px = W/2; py = H/2; } }
    window.addEventListener('resize', resize); resize();
    window.addEventListener('keydown', e => keys[e.key.toLowerCase()] = true);
    window.addEventListener('keyup', e => keys[e.key.toLowerCase()] = false);
    if (window.NexusPortal) window.NexusPortal.init({ locale: 'es' });
    document.getElementById('btnStart').onclick = () => {
      px = W/2; py = H/2; score = 0; hp = 3; bullets = []; enemies = []; running = true;
      overlay.style.display = 'none';
      if (window.NexusPortal) window.NexusPortal.gameplayStart();
    };
    canvas.addEventListener('pointerdown', (e) => {
      if (!running) return;
      const a = Math.atan2(e.clientY - py, e.clientX - px);
      bullets.push({ x: px, y: py, vx: Math.cos(a) * 10, vy: Math.sin(a) * 10 });
    });
    function loop() {
      ctx.fillStyle = '${bg}'; ctx.fillRect(0, 0, W, H);
      if (running) {
        if (keys['w'] || keys['arrowup']) py -= speed;
        if (keys['s'] || keys['arrowdown']) py += speed;
        if (keys['a'] || keys['arrowleft']) px -= speed;
        if (keys['d'] || keys['arrowright']) px += speed;
        px = Math.max(18, Math.min(W - 18, px));
        py = Math.max(54, Math.min(H - 18, py));
        if (++tick % 42 === 0) {
          const side = Math.floor(Math.random() * 4);
          enemies.push({ x: side===0?0:side===1?W:Math.random()*W, y: side===2?0:side===3?H:Math.random()*H, s: 1.8 + score * 0.008 });
        }
        bullets = bullets.filter(b => { b.x += b.vx; b.y += b.vy; return b.x > 0 && b.x < W && b.y > 0 && b.y < H; });
        for (let i = enemies.length - 1; i >= 0; i--) {
          const en = enemies[i];
          const a = Math.atan2(py - en.y, px - en.x);
          en.x += Math.cos(a) * en.s; en.y += Math.sin(a) * en.s;
          if (Math.hypot(px - en.x, py - en.y) < 22) {
            enemies.splice(i, 1); hp--;
            if (hp <= 0) {
              running = false;
              overlay.style.display = 'flex';
              document.getElementById('ovTitle').textContent = 'Fin de partida · ' + score + ' pts';
              if (window.NexusPortal) window.NexusPortal.gameplayStop();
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
      ctx.fillStyle = '${primary}'; ctx.beginPath(); ctx.arc(px, py, 14, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#A3E635'; bullets.forEach(b => { ctx.beginPath(); ctx.arc(b.x, b.y, 4, 0, Math.PI * 2); ctx.fill(); });
      ctx.fillStyle = '${accent}'; enemies.forEach(en => { ctx.beginPath(); ctx.arc(en.x, en.y, 12, 0, Math.PI * 2); ctx.fill(); });
      document.getElementById('score').textContent = 'Puntos: ' + score;
      document.getElementById('hp').textContent = 'Escudo: ' + hp;
      requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);
  </script>
</body>
</html>`,
  },
  {
    id: 'orbital-racer',
    name: 'Pista Orbital 3 Carriles',
    category: 'Carreras',
    description: 'Esquiva barreras de energía a alta velocidad en tres carriles paralelos.',
    controls: 'Flechas Izquierda / Derecha o A / D · Toque lateral en pantalla',
    defaultColors: { bg: '#0A0A12', primary: '#7C5CFF', accent: '#22D3EE' },
    buildCode: ({ title, bg, primary, accent, speed }) => `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8" />
<title>${title}</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; user-select: none; }
  html, body { width: 100%; height: 100%; overflow: hidden; background: ${bg}; color: #F5F7FF; font-family: system-ui, sans-serif; }
  canvas { display: block; width: 100%; height: 100%; }
  #hud { position: fixed; top: 14px; left: 16px; right: 16px; display: flex; justify-content: space-between; pointer-events: none; z-index: 10; }
  .pill { background: rgba(18,18,28,0.9); border: 1px solid rgba(255,255,255,0.12); padding: 8px 14px; border-radius: 10px; font-size: 13px; display: flex; gap: 14px; }
  #overlay { position: fixed; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; background: rgba(10,10,18,0.94); z-index: 20; text-align: center; padding: 24px; }
  .btn { cursor: pointer; background: ${primary}; color: #FFFFFF; border: none; border-radius: 10px; padding: 10px 20px; font-weight: 700; font-size: 14px; margin-top: 16px; }
</style>
</head>
<body>
  <div id="hud">
    <div class="pill"><strong>${title}</strong><span id="dist">Distancia: 0 m</span></div>
  </div>
  <div id="overlay">
    <h1 id="ovTitle">${title}</h1>
    <p style="color:#9AA3B2;margin-top:8px;">A / D o Flechas para cambiar de carril</p>
    <button class="btn" id="btnStart" type="button">Acelerar</button>
  </div>
  <canvas id="c"></canvas>
  <script>
    const canvas = document.getElementById('c');
    const ctx = canvas.getContext('2d');
    const overlay = document.getElementById('overlay');
    let W = 0, H = 0, lane = 1, dist = 0, spd = ${speed}, running = false, obs = [], tick = 0;
    function resize() { W = canvas.width = window.innerWidth; H = canvas.height = window.innerHeight; }
    window.addEventListener('resize', resize); resize();
    window.addEventListener('keydown', e => {
      if (!running) return;
      const k = e.key.toLowerCase();
      if (k === 'a' || k === 'arrowleft') lane = Math.max(0, lane - 1);
      if (k === 'd' || k === 'arrowright') lane = Math.min(2, lane + 1);
    });
    canvas.addEventListener('pointerdown', e => {
      if (!running) return;
      lane = e.clientX < W / 2 ? Math.max(0, lane - 1) : Math.min(2, lane + 1);
    });
    if (window.NexusPortal) window.NexusPortal.init({ locale: 'es' });
    document.getElementById('btnStart').onclick = () => {
      lane = 1; dist = 0; spd = ${speed}; obs = []; running = true; overlay.style.display = 'none';
      if (window.NexusPortal) window.NexusPortal.gameplayStart();
    };
    function loop() {
      ctx.fillStyle = '${bg}'; ctx.fillRect(0, 0, W, H);
      const trackW = Math.min(360, W - 40), ox = (W - trackW) / 2, lw = trackW / 3;
      ctx.fillStyle = '#141422'; ctx.fillRect(ox, 0, trackW, H);
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      for (let i = 1; i < 3; i++) { ctx.beginPath(); ctx.moveTo(ox + i * lw, 0); ctx.lineTo(ox + i * lw, H); ctx.stroke(); }
      if (running) {
        dist++; spd = Math.min(12, ${speed} + dist * 0.002);
        if (++tick % 36 === 0) obs.push({ lane: Math.floor(Math.random() * 3), y: -30 });
        for (let i = obs.length - 1; i >= 0; i--) {
          obs[i].y += spd;
          if (obs[i].y > H - 96 && obs[i].y < H - 46 && obs[i].lane === lane) {
            running = false; overlay.style.display = 'flex';
            document.getElementById('ovTitle').textContent = 'Distancia final: ' + dist + ' m';
            if (window.NexusPortal) window.NexusPortal.gameplayStop();
          }
          if (obs[i] && obs[i].y > H + 40) obs.splice(i, 1);
        }
      }
      ctx.fillStyle = '#FB7185';
      obs.forEach(o => { ctx.beginPath(); ctx.roundRect(ox + o.lane * lw + 12, o.y, lw - 24, 24, 6); ctx.fill(); });
      const px = ox + lane * lw + lw / 2, py = H - 72;
      ctx.fillStyle = '${accent}';
      ctx.beginPath(); ctx.moveTo(px, py - 20); ctx.lineTo(px + 18, py + 18); ctx.lineTo(px - 18, py + 18); ctx.closePath(); ctx.fill();
      document.getElementById('dist').textContent = 'Distancia: ' + dist + ' m';
      requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);
  </script>
</body>
</html>`,
  },
  {
    id: 'breaker-arcade',
    name: 'Rebotes Prismáticos Arcade',
    category: 'Arcade',
    description: 'Destruye bloques suspendidos manteniendo la esfera en movimiento con rebotes angulares.',
    controls: 'Ratón o toque para mover el deflector',
    defaultColors: { bg: '#0A0A12', primary: '#7C5CFF', accent: '#A3E635' },
    buildCode: ({ title, bg, primary, accent, speed }) => `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8" />
<title>${title}</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; user-select: none; }
  html, body { width: 100%; height: 100%; overflow: hidden; background: ${bg}; color: #F5F7FF; font-family: system-ui, sans-serif; }
  canvas { display: block; width: 100%; height: 100%; }
  #hud { position: fixed; top: 14px; left: 16px; right: 16px; display: flex; justify-content: space-between; pointer-events: none; z-index: 10; }
  .pill { background: rgba(18,18,28,0.9); border: 1px solid rgba(255,255,255,0.12); padding: 8px 14px; border-radius: 10px; font-size: 13px; display: flex; gap: 14px; }
  #overlay { position: fixed; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; background: rgba(10,10,18,0.94); z-index: 20; text-align: center; padding: 24px; }
  .btn { cursor: pointer; background: ${primary}; color: #FFFFFF; border: none; border-radius: 10px; padding: 10px 20px; font-weight: 700; font-size: 14px; margin-top: 16px; }
</style>
</head>
<body>
  <div id="hud">
    <div class="pill"><strong>${title}</strong><span id="score">Puntos: 0</span><span id="lives">Vidas: 3</span></div>
  </div>
  <div id="overlay">
    <h1 id="ovTitle">${title}</h1>
    <p style="color:#9AA3B2;margin-top:8px;">Mueve el ratón para controlar el deflector</p>
    <button class="btn" id="btnStart" type="button">Jugar</button>
  </div>
  <canvas id="c"></canvas>
  <script>
    const canvas = document.getElementById('c');
    const ctx = canvas.getContext('2d');
    const overlay = document.getElementById('overlay');
    let W = 0, H = 0, padX = 0, padW = 110, bx = 0, by = 0, vx = ${speed}, vy = -${speed}, score = 0, lives = 3, running = false, bricks = [];
    function initBricks() {
      bricks = []; const cols = 8, rows = 4, bw = Math.min(84, (W - 60) / cols), ox = (W - cols * bw) / 2;
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) bricks.push({ x: ox + c * bw + 4, y: 76 + r * 26, w: bw - 8, h: 18, alive: true });
    }
    function resize() { W = canvas.width = window.innerWidth; H = canvas.height = window.innerHeight; padX = W / 2 - padW / 2; initBricks(); }
    window.addEventListener('resize', resize); resize();
    window.addEventListener('pointermove', e => { padX = Math.max(12, Math.min(W - padW - 12, e.clientX - padW / 2)); });
    if (window.NexusPortal) window.NexusPortal.init({ locale: 'es' });
    document.getElementById('btnStart').onclick = () => {
      score = 0; lives = 3; bx = W / 2; by = H - 86; vx = ${speed}; vy = -${speed}; initBricks(); running = true; overlay.style.display = 'none';
      if (window.NexusPortal) window.NexusPortal.gameplayStart();
    };
    function loop() {
      ctx.fillStyle = '${bg}'; ctx.fillRect(0, 0, W, H);
      if (running) {
        bx += vx; by += vy;
        if (bx < 10 || bx > W - 10) vx = -vx;
        if (by < 54) vy = -vy;
        if (by > H - 46 && bx > padX && bx < padX + padW && vy > 0) {
          vy = -Math.abs(vy); vx = ((bx - (padX + padW / 2)) / (padW / 2)) * ${speed + 1.5};
        }
        if (by > H) {
          lives--;
          if (lives <= 0) {
            running = false; overlay.style.display = 'flex';
            document.getElementById('ovTitle').textContent = 'Puntuación final: ' + score;
            if (window.NexusPortal) window.NexusPortal.gameplayStop();
          } else { bx = W / 2; by = H - 86; vy = -${speed}; }
        }
        bricks.forEach(br => {
          if (br.alive && bx > br.x && bx < br.x + br.w && by > br.y && by < br.y + br.h) {
            br.alive = false; vy = -vy; score += 25;
          }
        });
        if (bricks.every(b => !b.alive)) initBricks();
      }
      ctx.fillStyle = '${primary}';
      bricks.forEach(br => { if (br.alive) { ctx.beginPath(); ctx.roundRect(br.x, br.y, br.w, br.h, 5); ctx.fill(); } });
      ctx.fillStyle = '${accent}'; ctx.beginPath(); ctx.roundRect(padX, H - 36, padW, 12, 6); ctx.fill();
      ctx.fillStyle = '#FB7185'; ctx.beginPath(); ctx.arc(bx, by, 8, 0, Math.PI * 2); ctx.fill();
      document.getElementById('score').textContent = 'Puntos: ' + score;
      document.getElementById('lives').textContent = 'Vidas: ' + lives;
      requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);
  </script>
</body>
</html>`,
  },
];

export function generateDefaultThumbnailDataUrl(title: string, primaryColor: string, accentColor: string): string {
  // Deterministic crisp SVG 16:9 thumbnail when created directly in Studio before custom upload
  const safe = title.replace(/[<>&"']/g, '').slice(0, 32);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="540" viewBox="0 0 960 540"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0A0A12"/><stop offset="100%" stop-color="#17172A"/></linearGradient></defs><rect width="960" height="540" fill="url(#g)"/><circle cx="720" cy="180" r="190" fill="${primaryColor}" fill-opacity="0.22"/><circle cx="240" cy="390" r="140" fill="${accentColor}" fill-opacity="0.18"/><rect x="80" y="380" width="140" height="8" rx="4" fill="${accentColor}"/><text x="80" y="350" fill="#F5F7FF" font-family="system-ui,sans-serif" font-size="48" font-weight="800">${safe}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
