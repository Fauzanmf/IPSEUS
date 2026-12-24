// Efek suara hologram, disintesis dengan Web Audio: tidak ada file audio yang diunduh.
// Suara baru dibuat setelah pengunjung mengeklik (aturan autoplay browser), dan bisa dimatikan.
const KEY = 'ipseus-sound';

let shared = null;

/** Satu instance untuk seluruh situs: tombol bisu di hologram juga membisukan suara lorong cahaya. */
export function createSfx() {
  if (shared) return shared;
  let ctx = null, out = null, noise = null;
  let on = true;
  try { on = localStorage.getItem(KEY) !== 'off'; } catch {}

  function ready() {
    if (!on) return false;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      const comp = ctx.createDynamicsCompressor();
      out = ctx.createGain();
      out.gain.value = 0.6;
      out.connect(comp).connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume();
    return true;
  }

  // Selubung volume: naik dalam `attack` detik, lalu meluruh selama `dur` detik.
  function amp(at, attack, dur, peak) {
    const g = ctx.createGain(), t = ctx.currentTime + at;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + dur);
    g.connect(out);
    return { g, t, end: t + attack + dur + 0.05 };
  }

  // Nilai bergerak melewati beberapa titik dengan jarak waktu sama.
  function sweep(param, pts, t, dur) {
    param.setValueAtTime(pts[0], t);
    pts.slice(1).forEach((v, i) => param.exponentialRampToValueAtTime(v, t + dur * (i + 1) / (pts.length - 1)));
  }

  function tone({ at = 0, type = 'sine', f = [440], dur = 0.2, attack = 0.01, peak = 0.1, wobble = 0, rate = 8, filter }) {
    const { g, t, end } = amp(at, attack, dur, peak);
    const o = ctx.createOscillator();
    o.type = type;
    sweep(o.frequency, f, t, attack + dur);
    let node = o;
    if (filter) {
      const bq = ctx.createBiquadFilter();
      bq.type = filter.type || 'lowpass';
      bq.Q.value = filter.q ?? 1;
      sweep(bq.frequency, filter.f, t, attack + dur);
      o.connect(bq);
      node = bq;
    }
    node.connect(g);
    if (wobble) {
      const lfo = ctx.createOscillator(), depth = ctx.createGain();
      lfo.frequency.value = rate;
      depth.gain.value = wobble;
      lfo.connect(depth).connect(o.frequency);
      lfo.start(t); lfo.stop(end);
    }
    o.start(t); o.stop(end);
  }

  function hiss({ at = 0, dur = 0.3, attack = 0.02, peak = 0.1, type = 'bandpass', f = [1000], q = 1 }) {
    const { g, t, end } = amp(at, attack, dur, peak);
    const src = ctx.createBufferSource();
    src.buffer = noise;
    src.loop = true;
    const bq = ctx.createBiquadFilter();
    bq.type = type;
    bq.Q.value = q;
    sweep(bq.frequency, f, t, attack + dur);
    src.connect(bq).connect(g);
    src.start(t, Math.random()); src.stop(end);
  }

  const sounds = {
    /** Piringan lepas landas dari pulau: desir angin dan dengung naik-turun khas piring terbang. */
    launch(d = 0.9) {
      hiss({ dur: d, attack: 0.25, peak: 0.16, f: [300, 2400, 600], q: 1.4 });
      tone({ f: [240, 640, 380], dur: d, attack: 0.15, peak: 0.07, wobble: 28, rate: 11 });
      tone({ type: 'triangle', f: [120, 320, 190], dur: d, attack: 0.15, peak: 0.05, wobble: 14, rate: 11 });
    },
    /** Piringan mendarat di tepi layar. */
    land() {
      tone({ f: [190, 60], dur: 0.22, attack: 0.005, peak: 0.25 });
      hiss({ dur: 0.08, attack: 0.003, peak: 0.07, type: 'highpass', f: [2500] });
    },
    /** Cahaya memancar dan hologram terbentuk. */
    project() {
      tone({ type: 'sawtooth', f: [110, 1500], dur: 0.5, attack: 0.04, peak: 0.05, filter: { f: [500, 5000] } });
      for (let i = 0; i < 7; i++) tone({ at: 0.14 + i * 0.045, f: [2000 + Math.random() * 2200], dur: 0.07, attack: 0.004, peak: 0.03 });
      tone({ at: 0.42, f: [880], dur: 0.7, attack: 0.03, peak: 0.04 });
      tone({ at: 0.42, f: [1320], dur: 0.7, attack: 0.03, peak: 0.022 });
      hiss({ dur: 0.6, attack: 0.1, peak: 0.035, type: 'highpass', f: [5000, 8000] });
    },
    /** Satu baris data muncul. */
    blip(i = 0) {
      tone({ type: 'square', f: [1200 + i * 140], dur: 0.04, attack: 0.002, peak: 0.02 });
    },
    /** Hologram berganti isi (pulau lain diklik). */
    glitch() {
      tone({ type: 'square', f: [95, 70], dur: 0.12, attack: 0.003, peak: 0.05 });
      hiss({ dur: 0.14, attack: 0.005, peak: 0.08, f: [3200, 1200], q: 3 });
      tone({ at: 0.2, type: 'sawtooth', f: [400, 1800], dur: 0.25, attack: 0.02, peak: 0.035, filter: { f: [1500, 5000] } });
    },
    /** Hologram ditarik kembali ke piringan. */
    powerDown() {
      tone({ type: 'sawtooth', f: [1500, 120], dur: 0.45, attack: 0.01, peak: 0.05, filter: { f: [5000, 400] } });
      tone({ at: 0.05, f: [880, 440], dur: 0.35, attack: 0.01, peak: 0.03 });
    },
    /** Masuk lorong cahaya: desir yang terus naik, dengung rendah, dan denging tinggi. */
    warp(d = 1.7) {
      hiss({ dur: d, attack: d * 0.7, peak: 0.2, f: [180, 900, 5200], q: 0.9 });
      hiss({ at: 0.15, dur: d, attack: d * 0.6, peak: 0.07, type: 'highpass', f: [2500, 9000] });
      tone({ type: 'sawtooth', f: [55, 110, 440], dur: d, attack: d * 0.5, peak: 0.05, filter: { f: [200, 1600, 3800] } });
      tone({ f: [880, 1760, 3520], dur: d * 0.9, attack: d * 0.6, peak: 0.018, wobble: 40, rate: 7 });
    },
    /** Berhenti mendadak di planet tujuan. */
    arrive() {
      tone({ f: [150, 42], dur: 0.5, attack: 0.004, peak: 0.32 });
      hiss({ dur: 0.35, attack: 0.003, peak: 0.12, f: [3000, 400], q: 0.8 });
      for (let i = 0; i < 5; i++) tone({ at: 0.08 + i * 0.05, f: [1400 + i * 380], dur: 0.25, attack: 0.004, peak: 0.02 });
    },
    /** Piringan terbang pulang ke pulaunya. */
    depart(at = 0, d = 0.8) {
      hiss({ at, dur: d, attack: 0.1, peak: 0.13, f: [700, 2600, 400], q: 1.4 });
      tone({ at, f: [520, 760, 200], dur: d, attack: 0.08, peak: 0.06, wobble: 30, rate: 12 });
    },
  };

  const api = {
    get on() { return on; },
    set(value) {
      on = value;
      try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch {}
      if (!on && ctx) ctx.suspend();
    },
  };
  for (const [name, play] of Object.entries(sounds)) api[name] = (...args) => { if (ready()) play(...args); };
  shared = api;
  return api;
}
