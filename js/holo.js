// Hologram pulau. Saat pulau diklik, piringan terbang dari pulau ke tepi layar, mendarat,
// lalu memancarkan cahaya yang membentuk panel hologram hijau tosca. Saat ditutup, panel ditarik
// kembali ke piringan dan piringan terbang pulang ke pulaunya.
import { createSfx } from './sfx.js';
import { L } from './i18n.js';

const ease = t => t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
const easeIn = t => t * t * (1.6 * t - 0.6);       // mundur sedikit dulu, lalu melesat
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export function createHolo(still) {
  const $ = id => document.getElementById(id);
  const wrap = $('holo'), panel = $('info'), beam = wrap.querySelector('.beam'), dock = wrap.querySelector('.dock');
  const saucer = $('saucer'), body = saucer.querySelector('.s-body'), soundBtn = $('info-sound'), title = $('info-title');
  const sfx = createSfx();

  // closed → opening → open → closing → closed. `token` membatalkan urutan lama saat ada klik baru.
  let phase = 'closed', token = 0, live = [], timers = [];
  const play = (el, frames, opt) => { const a = el.animate(frames, opt); live.push(a); return a; };
  const done = a => a.finished.then(() => true, () => false);
  const later = (ms, fn) => timers.push(setTimeout(fn, ms));
  function halt() {
    for (const a of live) a.cancel();
    live = [];
    timers.forEach(clearTimeout);
    timers = [];
  }

  const size = () => [saucer.offsetWidth, saucer.offsetHeight];
  /** Taruh piringan di dock (di bawah panel) dan kembalikan titik tengahnya. */
  function park() {
    const r = dock.getBoundingClientRect(), [w, h] = size();
    saucer.style.transform = `translate(${r.left}px,${r.top}px)`;
    return { x: r.left + w / 2, y: r.top + h / 2 };
  }
  /** Titik tengah piringan saat ini, ikut animasi yang sedang berjalan. */
  function where() {
    if (saucer.hidden) return null;
    const r = saucer.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }

  /** Lintasan melengkung dari a ke b. Piringan miring ke arah belok, membesar atau mengecil. */
  function flight(a, b, { lift, scale, alpha, curve = ease, n = 18 }) {
    const [w, h] = size();
    const c = { x: (a.x + b.x) / 2 + (b.y - a.y) * 0.2, y: Math.min(a.y, b.y) - lift };
    const at = t => ({
      x: (1 - t) ** 2 * a.x + 2 * (1 - t) * t * c.x + t * t * b.x,
      y: (1 - t) ** 2 * a.y + 2 * (1 - t) * t * c.y + t * t * b.y,
    });
    const frames = [];
    for (let i = 0; i <= n; i++) {
      const u = i / n, p = at(curve(u)), q = at(curve(Math.min(1, u + 1 / n)));
      const bank = i === n ? 0 : clamp((q.x - p.x) * 0.35, -26, 26);
      frames.push({
        transform: `translate(${(p.x - w / 2).toFixed(1)}px,${(p.y - h / 2).toFixed(1)}px) rotate(${bank.toFixed(1)}deg) scale(${scale(u).toFixed(3)})`,
        opacity: alpha(u),
      });
    }
    return frames;
  }

  /** Baris-baris data menyala satu per satu, masing-masing dengan bunyi bip. */
  function rows(my, delay) {
    const els = panel.querySelectorAll('.holo-bar, #info-top:not([hidden]), #info-kicker, #info-title, #info-list > div, #info-empty:not([hidden]), #info-note:not([hidden]), #info-cta:not([hidden])');
    els.forEach((el, i) => {
      const t = delay + i * 70;
      play(el, [
        { opacity: 0, transform: 'translateX(-10px)', filter: 'blur(3px) brightness(2)' },
        { opacity: 1, offset: 0.6 },
        { opacity: 1, transform: 'none', filter: 'none' },
      ], { duration: 300, delay: t, easing: 'ease-out', fill: 'backwards' });
      if (i && i < 9) later(t, () => { if (my === token) sfx.blip(i); });
    });
  }

  /** Cahaya keluar dari lensa piringan, lalu panel terbentuk dari garis tipis menjadi penuh. */
  function materialize(my, quick) {
    wrap.dataset.state = 'on';
    saucer.classList.add('beaming');
    // Panel baru bisa difokus setelah terlihat; pembaca layar langsung mendengar judul pulau.
    if (!panel.contains(document.activeElement)) title.focus({ preventScroll: true });
    if (quick) {
      const p = play(panel, [
        { opacity: 0, transform: 'scale(1, 0.02)', filter: 'brightness(3)' },
        { opacity: 0.7, transform: 'scale(1.02, 1)', filter: 'brightness(1.6)', offset: 0.55 },
        { opacity: 0.5, offset: 0.75 },
        { opacity: 1, transform: 'none', filter: 'none' },
      ], { duration: 420, easing: 'ease-out', fill: 'backwards' });
      rows(my, 120);
      return done(p).then(ok => { if (ok && my === token) phase = 'open'; });
    }
    sfx.project();
    play(beam, [
      { opacity: 0, transform: 'scaleY(0)' },
      { opacity: 1, transform: 'scaleY(1)' },
    ], { duration: 260, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'backwards' });
    const p = play(panel, [
      { opacity: 0, transform: 'scale(0.03, 0)', filter: 'brightness(3)' },
      { opacity: 0.9, transform: 'scale(0.03, 1)', filter: 'brightness(2.5)', offset: 0.32 },
      { opacity: 0.85, transform: 'scale(1.03, 1)', filter: 'brightness(1.7)', offset: 0.62 },
      { opacity: 1, transform: 'scale(1, 1)', offset: 0.7 },
      { opacity: 0.45, offset: 0.76 },
      { opacity: 1, offset: 0.82 },
      { opacity: 0.7, offset: 0.9 },
      { opacity: 1, transform: 'none', filter: 'none' },
    ], { duration: 820, delay: 180, easing: 'linear', fill: 'backwards' });
    rows(my, 180 + 480);
    return done(p).then(ok => { if (ok && my === token) phase = 'open'; });
  }

  /**
   * Buka hologram. `from` = titik layar pulau yang diklik. `render` mengisi panel; dipanggil
   * di saat yang tepat (langsung, atau setelah panel lama padam kalau sedang berganti pulau).
   */
  async function show(from, render) {
    if (phase === 'opening') { render(); return; }
    if (phase === 'open') return swap(render);

    const start = where();               // piringan sedang terbang pulang: berbalik dari posisinya sekarang
    const my = ++token;
    halt();
    phase = 'opening';
    render();
    wrap.hidden = false;
    wrap.inert = false;
    saucer.hidden = false;
    saucer.classList.remove('beaming');
    const b = park();

    if (still) {
      wrap.dataset.state = 'on';
      sfx.project();
      play(wrap, [{ opacity: 0 }, { opacity: 1 }], { duration: 200 });
      play(saucer, [{ opacity: 0 }, { opacity: 1 }], { duration: 200 });
      saucer.classList.add('beaming');
      title.focus({ preventScroll: true });
      phase = 'open';
      return;
    }

    wrap.dataset.state = 'arriving';
    const [, h] = size();
    const a = start || from || { x: b.x, y: -h };
    const dur = clamp(520 + Math.hypot(b.x - a.x, b.y - a.y) * 0.55, 650, 1150);
    const s0 = start ? 0.8 : 0.22;
    sfx.launch(dur / 1000);
    saucer.classList.add('flying');
    const fly = play(saucer, flight(a, b, {
      lift: 90,
      scale: u => s0 + (1 - s0) * Math.min(1, ease(u) * 1.08) - Math.sin(u * Math.PI) * 0.02,
      alpha: u => start ? 1 : Math.min(1, u * 6),
    }), { duration: dur, easing: 'linear' });
    if (!await done(fly) || my !== token) return;

    saucer.classList.remove('flying');
    sfx.land();
    play(body, [
      { translate: '0 0' }, { translate: '0 8px' }, { translate: '0 -3px' }, { translate: '0 0' },
    ], { duration: 420, easing: 'ease-out' });
    later(160, () => { if (my === token) materialize(my, false); });
  }

  /** Pindah pulau saat hologram terbuka: panel berkedip padam, isinya diganti, lalu menyala lagi. */
  async function swap(render) {
    const my = ++token;
    halt();
    phase = 'opening';
    if (still) { render(); sfx.blip(2); phase = 'open'; return; }
    sfx.glitch();
    const out = play(panel, [
      { opacity: 1, transform: 'none', filter: 'none' },
      { opacity: 0.35, transform: 'skewX(10deg) scaleX(1.05)', filter: 'brightness(2.2) hue-rotate(35deg)', offset: 0.4 },
      { opacity: 0.8, transform: 'skewX(-6deg)', offset: 0.6 },
      { opacity: 0, transform: 'scale(1, 0.02)', filter: 'brightness(3)' },
    ], { duration: 220, easing: 'ease-in', fill: 'forwards' });
    if (!await done(out) || my !== token) return;
    render();
    out.cancel();
    materialize(my, true);
  }

  /** Tutup hologram. `to` = titik layar pulau tujuan pulang, atau null (piringan terbang ke atas). */
  async function hide(to) {
    if (phase === 'closed' || phase === 'closing') return;
    const wasOn = wrap.dataset.state === 'on';
    const start = where();
    const my = ++token;
    halt();
    phase = 'closing';
    wrap.inert = true;
    const finish = () => {
      if (my !== token) return;
      wrap.hidden = true;
      saucer.hidden = true;
      halt();
      delete wrap.dataset.state;
      saucer.classList.remove('beaming', 'flying');
      phase = 'closed';
    };

    if (still) {
      play(wrap, [{ opacity: 1 }, { opacity: 0 }], { duration: 180, fill: 'forwards' });
      done(play(saucer, [{ opacity: 1 }, { opacity: 0 }], { duration: 180, fill: 'forwards' })).then(ok => ok && finish());
      return;
    }

    let a = start;
    if (wasOn) {
      sfx.powerDown();
      play(panel, [
        { opacity: 1, transform: 'none', filter: 'none' },
        { opacity: 0.6, transform: 'scale(1.02, 0.98)', filter: 'brightness(1.8)', offset: 0.2 },
        { opacity: 1, offset: 0.3 },
        { opacity: 0.9, transform: 'scale(0.03, 1)', filter: 'brightness(2.5)', offset: 0.62 },
        { opacity: 0, transform: 'scale(0.03, 0)', filter: 'brightness(3)' },
      ], { duration: 460, easing: 'ease-in', fill: 'forwards' });
      const bm = play(beam, [
        { opacity: 1, transform: 'scaleY(1)' },
        { opacity: 0, transform: 'scaleY(0)' },
      ], { duration: 200, delay: 380, easing: 'ease-in', fill: 'forwards' });
      if (!await done(bm) || my !== token) return;
      saucer.classList.remove('beaming');
      a = park();
    } else {
      wrap.dataset.state = 'arriving';
    }

    a ||= park();
    const [, h] = size();
    const b = to || { x: a.x - 60, y: -h * 2 };
    const dur = clamp(480 + Math.hypot(b.x - a.x, b.y - a.y) * 0.5, 600, 1000);
    sfx.depart(0, dur / 1000);
    saucer.classList.add('flying');
    const fly = play(saucer, flight(a, b, {
      lift: 70,
      curve: easeIn,
      scale: u => 1 - 0.8 * u,
      alpha: u => u < 0.75 ? 1 : (1 - u) / 0.25,
    }), { duration: dur, easing: 'linear', fill: 'forwards' });
    if (await done(fly)) finish();
  }

  addEventListener('resize', () => { if (phase === 'open' || phase === 'opening') park(); });

  const syncSound = () => {
    soundBtn.setAttribute('aria-pressed', String(sfx.on));
    soundBtn.title = sfx.on ? L('Matikan efek suara', 'Turn sound effects off') : L('Nyalakan efek suara', 'Turn sound effects on');
  };
  soundBtn.addEventListener('click', () => { sfx.set(!sfx.on); syncSound(); sfx.blip(3); });
  syncSound();

  return { show, hide, get phase() { return phase; } };
}
