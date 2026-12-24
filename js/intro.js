// Layar pembuka: teks sambutan dikelilingi orbit. Bintang jatuh menyusuri orbit itu sebagai
// tanda kemajuan, lalu layar menunggu satu tombol sebelum planet ditampilkan.
import { L } from './i18n.js';
const TAU = Math.PI * 2;
const MODIFIERS = new Set(['Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'Fn']);

export function createIntro(still) {
  const $ = id => document.getElementById(id);
  const root = $('load'), canvas = $('ring'), text = $('welcome'), gateEl = $('gate');
  const status = $('status'), meter = $('meter'), enter = $('enter');
  const ctx = canvas.getContext('2d');
  const touch = matchMedia('(hover: none) and (pointer: coarse)').matches;

  let w = 1, h = 1, dpr = 1, geo = null, stars = [];
  let target = 0, shown = 0, finishing = false, done = false, doneAt = 0, entered = false;
  let spin = 0, last = 0, running = true, sparks = [], spark = 0, percent = -1;
  let release;
  const gate = new Promise(r => { release = r; });

  // Elips yang memuat seluruh teks, tidak keluar layar, dan berhenti di atas ajakan "tekan tombol".
  function layout() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    w = innerWidth; h = innerHeight;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    const r = text.getBoundingClientRect(), g = gateEl.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2, hw = r.width / 2, hh = r.height / 2;
    const maxX = Math.min(cx, w - cx) - 12, maxY = Math.max(hh + 8, Math.min(cy - 12, g.top - cy - 14));
    const fitY = rx => hh / Math.sqrt(Math.max(0.08, 1 - (hw / rx) ** 2)) + 10;
    const fitX = ry => hw / Math.sqrt(Math.max(0.08, 1 - (hh / ry) ** 2)) + 10;
    let rx = hw * 1.42 + 30, ry = hh * 1.42 + 22;
    if (rx > maxX) { rx = maxX; ry = fitY(rx); }
    if (ry > maxY) { ry = maxY; rx = Math.min(maxX, fitX(ry)); }
    geo = { cx, cy, rx, ry, tilt: w >= 760 ? -0.06 : 0 };
    stars = Array.from({ length: Math.round(w * h / 7000) }, () => ({
      x: Math.random() * w, y: Math.random() * h, r: Math.random() * 1.2 + 0.3,
      a: Math.random() * 0.45 + 0.12, p: Math.random() * TAU,
    }));
  }

  // Titik pada orbit; t dalam putaran, 0 di puncak, searah jarum jam.
  function at(t) {
    const a = -Math.PI / 2 + t * TAU, { cx, cy, rx, ry, tilt } = geo;
    const x = rx * Math.cos(a), y = ry * Math.sin(a), c = Math.cos(tilt), s = Math.sin(tilt);
    return [cx + x * c - y * s, cy + x * s + y * c];
  }
  function path(t0, t1) {
    const n = Math.max(2, Math.ceil(Math.abs(t1 - t0) * 240));
    ctx.beginPath();
    for (let i = 0; i <= n; i++) {
      const [x, y] = at(t0 + (t1 - t0) * i / n);
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
  }

  function draw(now, dt) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    for (const s of stars) {
      const a = still ? s.a : s.a * (0.55 + 0.45 * Math.sin(now * 0.0011 + s.p));
      ctx.fillStyle = `rgb(255 255 255/${a})`;
      ctx.fillRect(s.x, s.y, s.r, s.r);
    }

    // Jalur yang belum dilalui
    ctx.setLineDash([2, 8]);
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgb(255 255 255/.18)';
    path(0, 1); ctx.stroke();
    ctx.setLineDash([]);

    // Jalur yang sudah dilalui; berkilat sekali saat orbit tertutup
    const flash = done ? Math.max(0, 1 - (now - doneAt) / 1100) : 0;
    ctx.lineCap = 'round';
    if (shown > 0.001) {
      ctx.lineWidth = 1.6 + flash * 2.4;
      ctx.strokeStyle = `rgb(255 196 107/${0.45 + flash * 0.5})`;
      path(0, shown); ctx.stroke();
    }

    // Bintang jatuh dan ekornya
    const head = done ? 1 + spin : shown;
    const tail = Math.min(0.13, Math.max(0.02, head));
    const n = 36;
    for (let i = 0; i < n; i++) {
      const k = i / n;
      const [x0, y0] = at(head - tail * k), [x1, y1] = at(head - tail * (i + 1) / n);
      ctx.lineWidth = 3.4 * (1 - k) + 0.3;
      ctx.strokeStyle = `rgb(255 ${Math.round(250 - 54 * k)} ${Math.round(235 - 128 * k)}/${(1 - k) ** 1.7})`;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    }
    const [hx, hy] = at(head);
    const glow = ctx.createRadialGradient(hx, hy, 0, hx, hy, 20 + flash * 16);
    glow.addColorStop(0, 'rgb(255 248 230/.95)');
    glow.addColorStop(0.25, 'rgb(255 214 150/.45)');
    glow.addColorStop(1, 'rgb(255 196 107/0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(hx, hy, 20 + flash * 16, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgb(255 255 255/.7)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(hx - 9, hy); ctx.lineTo(hx + 9, hy); ctx.moveTo(hx, hy - 9); ctx.lineTo(hx, hy + 9); ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(hx, hy, 2.4, 0, TAU); ctx.fill();

    // Percikan yang tertinggal di belakang bintang
    if (!still) {
      spark += dt * (done ? 26 : 40);
      const [bx, by] = at(head - 0.004);
      while (spark > 1) {
        spark--;
        const a = Math.atan2(hy - by, hx - bx) + Math.PI + (Math.random() - 0.5) * 1.6, v = 14 + Math.random() * 34;
        sparks.push({ x: hx, y: hy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0, max: 0.5 + Math.random() * 0.8, r: Math.random() * 1.3 + 0.4 });
      }
      sparks = sparks.filter(p => (p.life += dt) < p.max);
      for (const p of sparks) {
        p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.97; p.vy *= 0.97;
        ctx.fillStyle = `rgb(255 220 170/${(1 - p.life / p.max) * 0.85})`;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.fill();
      }
    }
  }

  function frame(now) {
    if (!running) return;
    const dt = last ? Math.min((now - last) / 1000, 0.05) : 0.016;
    last = now;
    // Bintang mengejar kemajuan yang sebenarnya dengan halus, tidak melompat.
    const gap = target - shown;
    shown = gap < 0.0015 ? target : shown + gap * (1 - Math.exp(-dt * (finishing ? 3.2 : 4.5))) + dt * 0.01;
    shown = Math.min(shown, target);
    const p = Math.round(shown * 100);
    if (p !== percent) { percent = p; meter.textContent = `${p}%`; root.setAttribute('aria-valuenow', p); }
    if (finishing && !done && shown >= 1) {
      done = true; doneAt = now;
      document.body.classList.add('ready');
      root.removeAttribute('aria-valuenow');
      status.textContent = touch ? L('Planet siap. Ketuk layar untuk melanjutkan.', 'The planet is ready. Tap the screen to continue.')
        : L('Planet siap. Tekan tombol apa saja untuk melanjutkan.', 'The planet is ready. Press any key to continue.');
    }
    if (done && !still) spin += dt / 7;
    draw(now, dt);
    requestAnimationFrame(frame);
  }

  function go(e) {
    if (!done || entered) return;
    if (e.type === 'keydown' && (MODIFIERS.has(e.key) || e.metaKey || e.ctrlKey || e.altKey)) return;
    if (e.type === 'keydown' && (e.key === ' ' || e.key === 'Enter')) e.preventDefault();
    entered = true;
    removeEventListener('keydown', go);
    root.removeEventListener('pointerdown', go);
    document.body.classList.add('entered');
    setTimeout(() => { running = false; root.hidden = true; }, still ? 0 : 1000);
    release();
  }
  addEventListener('keydown', go);
  root.addEventListener('pointerdown', go);
  enter.addEventListener('click', go);

  layout();
  // Kilau di judul baru muncul setelah hurufnya tampil, supaya tidak melayang sendirian.
  document.fonts.ready.then(() => { layout(); text.classList.add('lit'); });
  addEventListener('resize', layout);
  new ResizeObserver(layout).observe(text);
  requestAnimationFrame(frame);

  return {
    // Pembentukan tekstur mengisi orbit sampai 92%, sisanya untuk menyusun adegan.
    progress(k) { target = Math.max(target, Math.min(1, k) * 0.92); },
    // Tutup orbit, tampilkan ajakan, dan selesai setelah pengunjung menekan tombol.
    finish() { target = 1; finishing = true; return gate; },
    fail() { running = false; ctx.clearRect(0, 0, canvas.width, canvas.height); },
  };
}
