// Musik latar luar angkasa, disintesis dengan Web Audio: tidak ada file audio yang diunduh.
// Lapisannya: dengung rendah yang bernapas, akor pad yang berganti perlahan, denting bintang
// acak bergema panjang, dan desir angin kosmik. Sengaja pelan supaya tetap di latar.
// Mulai setelah pengunjung menekan tombol di layar pembuka (aturan autoplay browser).
const KEY = 'ipseus-music';
const VOLUME = 0.55;                 // kekerasan keseluruhan; turunkan kalau terasa terlalu menonjol

const hz = m => 440 * 2 ** ((m - 69) / 12);
// Am(sus2) → Fmaj9 → Cadd9 → Gsus2, nada MIDI. Semuanya cocok dengan dengung A dan E di bawahnya.
const CHORDS = [[45, 52, 59, 64], [41, 48, 55, 64], [48, 55, 62, 64], [43, 50, 57, 62]];
const STARS = [81, 84, 86, 88, 91, 93, 96, 98];   // pentatonik A minor, oktaf tinggi
const STEP = 16;                                   // detik per akor

// Gema ruang hampa: derau stereo yang meluruh dan makin redup di nada tinggi.
function impulse(ctx, secs) {
  const n = Math.round(ctx.sampleRate * secs), buf = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    let lp = 0;
    for (let i = 0; i < n; i++) {
      const k = i / n;
      lp += (Math.random() * 2 - 1 - lp) * (0.5 - 0.42 * k);
      d[i] = lp * (1 - k) ** 2.6;
    }
  }
  return buf;
}

/** Bangun lapisan musik pada `ctx` menuju `dest`. `fill(t)` menjadwalkan nada sampai detik ke-t. */
export function engine(ctx, dest) {
  const at0 = ctx.currentTime;
  const rand = (a, b) => a + Math.random() * (b - a);
  const lfo = (f, depth, param, type = 'sine') => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = f; g.gain.value = depth;
    o.connect(g).connect(param); o.start(at0);
  };

  const dry = ctx.createGain(); dry.gain.value = 0.55;
  const verb = ctx.createConvolver(); verb.buffer = impulse(ctx, 7);
  const wet = ctx.createGain(); wet.gain.value = 0.9;
  dry.connect(dest); verb.connect(wet).connect(dest);
  const send = (node, d = 1, w = 1) => {
    const a = ctx.createGain(), b = ctx.createGain();
    a.gain.value = d; b.gain.value = w;
    node.connect(a).connect(dry); node.connect(b).connect(verb);
  };

  // Dengung: A1 dan E2 dengan napas pelan, ditambah segitiga satu oktaf di atasnya supaya
  // tetap terdengar di speaker laptop yang tidak sanggup memutar nada sangat rendah.
  const drone = ctx.createGain(); drone.gain.value = 0.05;
  const droneLp = ctx.createBiquadFilter(); droneLp.type = 'lowpass'; droneLp.frequency.value = 420;
  drone.connect(droneLp); send(droneLp, 1, 0.5);
  lfo(0.07, 0.018, drone.gain);
  for (const [m, type, g, cents] of [[33, 'sine', 1, 0], [40, 'sine', 0.55, 3], [45, 'triangle', 0.35, -4]]) {
    const o = ctx.createOscillator(), v = ctx.createGain();
    o.type = type; o.frequency.value = hz(m); o.detune.value = cents; v.gain.value = g;
    o.connect(v).connect(drone); o.start(at0);
  }

  // Pad: dua gergaji sedikit sumbang per nada, dilembutkan filter yang membuka-menutup pelan.
  const pad = ctx.createGain(); pad.gain.value = 1;
  const padLp = ctx.createBiquadFilter(); padLp.type = 'lowpass'; padLp.frequency.value = 760; padLp.Q.value = 0.6;
  pad.connect(padLp); send(padLp, 0.8, 1);
  lfo(0.045, 320, padLp.frequency);

  function chord(notes, t) {
    const attack = 6, end = t + STEP - 2, release = 8;
    for (const m of notes) {
      const g = ctx.createGain(), lvl = m < 48 ? 0.016 : 0.011;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(lvl, t + attack);
      g.gain.setValueAtTime(lvl, end);
      g.gain.linearRampToValueAtTime(0, end + release);
      g.connect(pad);
      for (const cents of [-7, 6]) {
        const o = ctx.createOscillator();
        o.type = 'sawtooth'; o.frequency.value = hz(m); o.detune.value = cents + rand(-2, 2);
        o.connect(g); o.start(t); o.stop(end + release + 0.1);
      }
    }
  }

  // Denting bintang: nada tinggi yang meluruh panjang, dipantulkan gema tunda dan gema ruang.
  const delay = ctx.createDelay(2); delay.delayTime.value = 0.62;
  const fb = ctx.createGain(); fb.gain.value = 0.42;
  const dlLp = ctx.createBiquadFilter(); dlLp.type = 'lowpass'; dlLp.frequency.value = 2600;
  delay.connect(dlLp).connect(fb).connect(delay);
  const stars = ctx.createGain();
  stars.connect(delay); send(stars, 0.35, 1.3); send(dlLp, 0, 0.8);
  const pan = ctx.createStereoPanner ? () => { const p = ctx.createStereoPanner(); p.pan.value = rand(-0.8, 0.8); return p; } : () => ctx.createGain();

  function star(t) {
    const m = STARS[Math.floor(Math.random() * STARS.length)], decay = rand(2.5, 4.5), peak = rand(0.006, 0.012);
    const g = ctx.createGain(), p = pan();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    g.connect(p).connect(stars);
    for (const [mul, lvl] of [[1, 1], [2.01, 0.25]]) {
      const o = ctx.createOscillator(), v = ctx.createGain();
      o.frequency.value = hz(m) * mul; v.gain.value = lvl;
      o.connect(v).connect(g); o.start(t); o.stop(t + decay + 0.05);
    }
  }

  // Desir angin kosmik: derau yang disaring sempit dan pusatnya berkelana.
  const noise = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
  const nd = noise.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource(); src.buffer = noise; src.loop = true;
  const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 700; bp.Q.value = 2.2;
  const wind = ctx.createGain(); wind.gain.value = 0.014;
  src.connect(bp).connect(wind); send(wind, 0.5, 1);
  lfo(0.031, 420, bp.frequency);
  lfo(0.053, 0.008, wind.gain);
  src.start(at0);

  let nextChord = at0 + 0.1, nextStar = at0 + 4, i = 0;
  return {
    fill(until) {
      while (nextChord < until) { chord(CHORDS[i++ % CHORDS.length], nextChord); nextChord += STEP; }
      while (nextStar < until) { star(nextStar); nextStar += rand(2.2, 6.5); }
    },
  };
}

export function createMusic() {
  let ctx = null, master = null, song = null, timer = 0, started = false;
  let on = true;
  try { on = localStorage.getItem(KEY) !== 'off'; } catch {}

  const tick = () => song.fill(ctx.currentTime + 4);
  function fade(to, secs) {
    const t = ctx.currentTime;
    master.gain.cancelScheduledValues(t);
    master.gain.setValueAtTime(master.gain.value, t);
    master.gain.linearRampToValueAtTime(to, t + secs);
  }
  function play() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = 0;
      const comp = ctx.createDynamicsCompressor();
      master.connect(comp).connect(ctx.destination);
      song = engine(ctx, master);
    }
    ctx.resume();
    tick();
    clearInterval(timer);
    timer = setInterval(tick, 1000);
    fade(VOLUME, 5);
  }
  function pause(secs = 1.2) {
    if (!ctx) return;
    clearInterval(timer);
    fade(0, secs);
    setTimeout(() => { if (!on || document.hidden) ctx.suspend(); }, secs * 1000 + 50);
  }

  // Tab disembunyikan: musik ikut berhenti, dan lanjut saat pengunjung kembali.
  document.addEventListener('visibilitychange', () => {
    if (!started || !on) return;
    document.hidden ? pause(0.4) : play();
  });

  return {
    get on() { return on; },
    /** Panggil di dalam aksi pengunjung (klik atau tombol). */
    start() { started = true; if (on) play(); },
    set(value) {
      on = value;
      try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch {}
      if (on) { started = true; play(); } else pause();
    },
  };
}
