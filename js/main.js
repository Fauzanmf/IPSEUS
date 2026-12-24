import * as THREE from 'three';
import { bakeTextures } from './bake.js';
import { Planet } from './planet.js';
import { Islet } from './islet.js';
import { createSky, createSun } from './space.js';
import { Orbit } from './orbit.js';
import { createLandmarks } from './landmarks.js';
import { Islands } from './islands.js';
import { loadEnv } from './env.js';
import { L, ENV_FILES } from './i18n.js';
import { createMoon } from './moon.js';
import { createIntro } from './intro.js';
import { createMusic } from './music.js';
import { createHolo } from './holo.js';
import { createSfx } from './sfx.js';
import { makeLandHeight } from './terrain.js';
import { createWarp } from './warp.js';
import { createGalaxy } from './galaxy.js';
import { projectList } from './projects.js';

const $ = id => document.getElementById(id);
const canvas = $('space'), status = $('status');
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const intro = createIntro(still);
const small = Math.min(screen.width, screen.height) < 700;

// Musik latar: mulai saat pengunjung masuk dari layar pembuka, bisa dimatikan dari pojok kanan atas.
const music = createMusic(), musicBtn = $('music');
const syncMusic = () => {
  musicBtn.setAttribute('aria-pressed', String(music.on));
  musicBtn.title = music.on ? L('Matikan musik latar', 'Turn background music off') : L('Nyalakan musik latar', 'Turn background music on');
};
musicBtn.addEventListener('click', () => { music.set(!music.on); syncMusic(); });
syncMusic();

// Arti kata Ipseus: muncul saat judul disorot atau difokus, Escape menyembunyikannya.
const brand = $('brand');
addEventListener('keydown', e => { if (e.key === 'Escape') brand.classList.add('quiet'); });
brand.addEventListener('pointerleave', () => brand.classList.remove('quiet'));
brand.addEventListener('focusout', () => brand.classList.remove('quiet'));

const SUN = new THREE.Vector3(-9.6, 4.0, -7.4);   // tetap di ruang; planet dan kamera yang bergerak
const SUN_DIR = SUN.clone().normalize();
const FOV = 50;

// Perjalanan antarplanet (detik): kamera menjauh cepat, masuk lorong cahaya, kilat, lalu berhenti mendadak.
const OUT = 0.95, TUNNEL = 0.55, FLARE = 0.25, IN = 0.9;

async function start() {
  const env = loadEnv(ENV_FILES);          // isi pulau, diunduh bersamaan dengan pembentukan planet
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  canvas.addEventListener('webglcontextlost', () => location.reload());

  const query = new URLSearchParams(location.search);     // ?size=512 tekstur ringan, ?paused untuk uji
  const tex = await bakeTextures(renderer, +query.get('size') || (small ? 1024 : 1536), k => intro.progress(k));

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.05, 2000);
  const planet = new Planet(tex, SUN);
  const sky = createSky(tex.sky, small ? 7000 : 12000);
  const sun = createSun(SUN, 1.15);
  const landmarks = createLandmarks(SUN);
  const moon = createMoon({ sun: SUN, camera, canvas, pins: $('pins'), still });   // bulan CV, mengunduh CV saat diklik
  const homeGroup = new THREE.Group();
  homeGroup.add(planet.group, landmarks.group, moon.group);
  scene.add(sky.group, homeGroup, sun.group);
  planet.angle = 2.5; planet.cloudAngle = 0.6;

  const orbit = new Orbit(camera, canvas, still);
  orbit.onGrab = () => { $('hint').classList.add('gone'); };
  const holo = createHolo(still);          // satu piringan hologram untuk semua planet
  const sfx = createSfx();
  const envData = await env;
  let galaxy = null;
  const islands = new Islands({ camera, canvas, orbit, planet, landmarks, env: envData, still, holo,
    onGalaxy: () => galaxy?.open(document.activeElement), intercept: (x, y) => moon.tap(x, y) });

  // ---- Planet: Ipseus, dan planet proyek yang dibentuk saat pertama kali disorot atau dikunjungi ----
  const home = { id: 'ipseus', planet, landmarks, islands, group: homeGroup, project: null };
  let world = home;
  const built = new Map();
  /** Bentuk planet proyek sekali saja: tekstur permukaan, bangunan, label, dan pulau yang bisa diklik. */
  function prepare(p) {
    if (!built.has(p.id)) built.set(p.id, (async () => {
      let pl, lm;
      if (p.islet) {
        // Pulau melayang berkubah kaca (js/islet.js): tanpa tekstur permukaan, bangunannya dipindah ke atas rumput.
        pl = new Islet(SUN, { regions: p.regions, colors: p.islet.colors });
        lm = createLandmarks(SUN, { regions: p.regions, routes: p.routes || [], land: () => 0.1 });
        pl.seat(lm);
      } else {
        const surface = await bakeTextures(renderer, small ? 768 : 1024, undefined,
          { regions: p.regions, seed: p.seed, palette: p.palette, only: ['albedo', 'relief'] });
        pl = new Planet({ ...surface, clouds: tex.clouds }, SUN, { regions: p.regions, air: p.air });
        lm = createLandmarks(SUN, { regions: p.regions, routes: p.routes, land: makeLandHeight(p.regions, p.seed) });
      }
      pl.angle = 0.3; pl.cloudAngle = 1.4; pl.update(0);
      const box = document.createElement('div');
      box.className = 'pins';
      box.setAttribute('role', 'group');
      box.setAttribute('aria-label', L(`Pulau planet ${p.name}`, `${p.name} planet islands`));
      $('pins').after(box);
      const isl = new Islands({ camera, canvas, orbit, planet: pl, landmarks: lm, env: envData, still, holo, pins: box,
        onAction: item => goHome(item) });
      isl.setActive(false);
      const group = new THREE.Group();
      group.add(pl.group, lm.group);
      scene.add(group);
      lm.update(0, pl);
      // Kompilasi shader sekarang, supaya tidak tersendat saat planet ini pertama kali tampil.
      const shown = world.group.visible;
      world.group.visible = false;
      renderer.compile(scene, camera);
      world.group.visible = shown;
      group.visible = false;
      return { id: p.id, project: p, planet: pl, landmarks: lm, islands: isl, group };
    })());
    return built.get(p.id);
  }

  const projects = projectList();
  galaxy = createGalaxy({
    projects,
    onPrefetch: p => { prepare(p); },
    onVisit: p => travel(prepare(p), p.color, p.regions[0].id),
  });

  let ratio = Math.min(devicePixelRatio || 1, 2);
  function resize() {
    const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1;
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    sky.uniforms.uPx.value = ratio;
    const half = Math.tan(FOV * Math.PI / 360) * Math.min(1, camera.aspect);
    orbit.fit(1 / Math.sin(Math.atan(half * (camera.aspect < 1 ? 0.84 : 0.67))));
  }
  new ResizeObserver(resize).observe(canvas);
  resize();

  // Orientasi kamera yang berjarak `angle` dari arah matahari. Matahari ada di kiri layar,
  // atau di atas planet kalau layarnya tegak.
  function viewAt(angle) {
    const tall = camera.aspect < 1, phi = tall ? 1.25 : 2.80;
    const side = new THREE.Vector3(0, 1, 0).cross(SUN_DIR).normalize();
    const z = SUN_DIR.clone().applyAxisAngle(side, angle);
    const toSun = SUN_DIR.clone().addScaledVector(z, -SUN_DIR.dot(z)).normalize();
    const t = z.clone().cross(toSun);
    const x = toSun.clone().multiplyScalar(Math.cos(phi)).addScaledVector(t, -Math.sin(phi));
    const y = toSun.clone().multiplyScalar(Math.sin(phi)).addScaledVector(t, Math.cos(phi));
    return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
  }
  // Sudut paling terang yang masih menampilkan matahari di dalam layar (matahari terbit).
  function sunriseAngle() {
    const edge = Math.atan(Math.tan(FOV * Math.PI / 360) * Math.max(1, camera.aspect)) * (camera.aspect < 1 ? 0.68 : 0.80);
    const D = SUN.length();
    let a = Math.PI;
    while (a > 1.6 && Math.atan2(D * Math.sin(a), orbit.max - D * Math.cos(a)) < edge) a -= 0.01;
    return a;
  }
  /** Kamera menghadap pulau `dir` (arah dunia) dari sisi yang disinari matahari, utara di atas. */
  function faceView(dir) {
    const z = dir.clone().multiplyScalar(0.82).addScaledVector(SUN_DIR, 0.5).normalize();
    const y = new THREE.Vector3(0, 1, 0).addScaledVector(z, -z.y).normalize();
    const x = new THREE.Vector3().crossVectors(y, z);
    return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
  }
  const goto = angle => { if (trip) return; orbit.flyTo(viewAt(angle)); $('hint').classList.add('gone'); };
  const DAY = 0.7, HALF = 1.42;

  // Sisi yang sedang dilihat. Fase siang/malam cukup mendengarkan event 'sidechange'.
  const view = new THREE.Vector3();
  let side = '';
  function updateSide() {
    const s = view.copy(camera.position).normalize().dot(SUN_DIR);
    const next = s > 0.04 ? 'day' : s < -0.04 ? 'night' : side || 'day';
    if (next === side) return;
    side = next;
    document.documentElement.dataset.side = side;
    $('to-day').setAttribute('aria-pressed', side === 'day');
    $('to-night').setAttribute('aria-pressed', side === 'night');
    dispatchEvent(new CustomEvent('sidechange', { detail: { side, regions: world.planet.regions() } }));
  }
  $('to-day').onclick = () => goto(DAY);
  $('to-night').onclick = () => goto(sunriseAngle());

  // ---- Perjalanan antarplanet ----
  const warp = createWarp();
  const HINT = $('hint').textContent;
  let trip = null;

  /** Berangkat ke planet `next` (objek planet, atau janji yang menghasilkannya). */
  function travel(next, tint, focus) {
    if (trip) return;
    world.islands.close();
    galaxy.close(false);
    world.islands.setActive(false);
    document.body.classList.add('warping');
    $('hint').classList.add('gone');
    warp.tint(tint);
    sfx.warp(OUT + TUNNEL);
    trip = { phase: 'out', t: 0, d0: orbit.dist, next: null, focus };
    Promise.resolve(next).then(w => { if (trip) trip.next = w; }, err => {
      console.error(err);
      if (trip) trip.next = home;
    });
  }

  /** Pulang dari roket: roket meluncur dulu, lalu kamera menyusul masuk lorong cahaya. */
  function goHome(item) {
    if (trip) return;
    item.launch?.();
    world.islands.setActive(false);
    const leaving = world;
    setTimeout(() => {
      travel(home, '#8fe3ff', 'proyek');
      setTimeout(() => leaving.landmarks.items.forEach(i => i.reset?.()), (OUT + TUNNEL + FLARE + 0.2) * 1000);
    }, still ? 0 : 900);
  }

  /** Tukar planet di puncak kilatan: planet lama disembunyikan, kamera sudah menghadap pulau tujuan. */
  function enter(next, focus) {
    world.group.visible = false;
    world.islands.setActive(false);
    world = next;
    world.group.visible = true;
    const pl = world.planet;
    const region = pl.list.find(r => r.id === focus) || pl.list[0];
    // Putar planet pada porosnya sampai pulau tujuan disinari matahari pagi (tidak tepat tengah hari,
    // supaya bayangan bangunan dan garis kontur tetap terlihat).
    let best = pl.angle, score = -Infinity;
    for (let i = 0; i < 120; i++) {
      pl.angle = i / 120 * Math.PI * 2;
      pl.update(0);
      const s = -Math.abs(pl.directionOf(region.lat, region.lon).dot(SUN_DIR) - 0.8);
      if (s > score) { score = s; best = pl.angle; }
    }
    pl.angle = best;
    pl.update(0);
    orbit.fly = null;
    orbit.spin.set(0, 0, 0);
    orbit.q.copy(faceView(pl.directionOf(region.lat, region.lon)));
    orbit.tilt = orbit.wantTilt = 0;
    side = '';
    // Judul di pojok kiri atas: Ipseus, atau nama planet proyek dengan tautan ke situsnya.
    const p = world.project;
    brand.hidden = !!p;
    $('world').hidden = !p;
    document.documentElement.dataset.world = world.id;
    if (p) {
      $('world-name').textContent = `Planet ${p.name}`;
      const link = $('world-link');
      link.href = p.url;
      link.textContent = `${p.url.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '')} ↗`;
      link.setAttribute('aria-label', L(`Buka ${p.name} di tab baru`, `Open ${p.name} in a new tab`));
    }
    $('hint').textContent = p ? p.hint || L('Klik pulau untuk membaca proyeknya. Roket di tepi pulau utama membawa Anda pulang.', 'Click an island to read about the project. The rocket beside the main island takes you home.') : HINT;
    $('travel').textContent = p ? L(`Tiba di planet ${p.name}.`, `Arrived at planet ${p.name}.`) : L('Kembali di planet Ipseus.', 'Back on planet Ipseus.');
  }

  function voyage(dt) {
    const T = trip, u = warp.uniforms;
    T.t += dt;
    if (T.phase === 'out') {
      // Menjauh: kamera mundur makin cepat dari planet A, sudut pandang melebar, bintang mulai memanjang.
      const k = still ? 1 : Math.min(T.t / OUT, 1), e = k * k * k;
      orbit.dist = orbit.wantDist = T.d0 + 46 * e;
      camera.fov = FOV + 22 * k * k;
      u.uK.value = still ? 0 : Math.min(1, k * 1.5);
      u.uSpeed.value = 0.06 + 0.94 * k * k;
      if (k === 1) { T.phase = 'tunnel'; T.t = 0; }
    } else if (T.phase === 'tunnel') {
      // Melaju: planet A terus mengecil di kejauhan sementara garis cahaya melesat lewat.
      u.uK.value = still ? 0 : 1;
      u.uSpeed.value = 1;
      orbit.dist = orbit.wantDist = T.d0 + 46 + 70 * T.t;
      camera.fov = FOV + 22;
      if (T.next && (still || T.t > TUNNEL)) { T.phase = 'flare'; T.t = 0; }
    } else if (T.phase === 'flare') {
      const k = still ? 1 : Math.min(T.t / FLARE, 1);
      // Cahaya lembut di tengah menutupi planet A yang tinggal setitik, lalu planet berganti.
      u.uFlash.value = k * k;
      orbit.dist = orbit.wantDist += 70 * dt;
      if (k === 1) {
        enter(T.next, T.focus);
        T.dest = orbit.max;
        T.phase = 'in'; T.t = 0;
        sfx.arrive();
      }
    } else {
      // Tiba: planet B membesar dari kejauhan, kamera melesat masuk lalu berhenti mendadak dengan hentakan kecil.
      const k = still ? 1 : Math.min(T.t / IN, 1);
      const stop = Math.exp(-8 * k);
      const jolt = -0.03 * Math.sin(k * Math.PI * 3) * Math.exp(-5 * k);
      orbit.dist = orbit.wantDist = T.dest * (1 + 3 * stop + jolt);
      camera.fov = FOV + 22 * Math.exp(-9 * k);
      u.uFlash.value = Math.max(0, 1 - k * 4) ** 2;
      u.uK.value = still ? 0 : Math.exp(-5 * k);
      u.uSpeed.value = Math.exp(-5 * k);
      if (k === 1) {
        trip = null;
        orbit.dist = orbit.wantDist = T.dest;
        camera.fov = FOV;
        u.uK.value = u.uFlash.value = u.uSpeed.value = 0;
        world.islands.setActive(true);
        document.body.classList.remove('warping');
        $('hint').classList.remove('gone');
        // Fokus: judul planet proyek, atau label pulau Proyek saat pulang (tempat pengunjung berangkat).
        const back = world.project ? null : islands.items.find(i => i.region.galaxy);
        (back ? islands.pins.get(back) : $('world-name')).focus({ preventScroll: true });
      }
    }
    camera.updateProjectionMatrix();
  }

  let last = 0, clock = 0, slow = 0, frames = 0;
  function step(dt) {
    clock += dt;
    const { planet: pl, landmarks: lm, islands: isl } = world;
    if (!still) pl.update(dt, !isl.open);   // berhenti berputar selama panel info terbuka
    lm.update(still ? 0 : clock, pl);
    if (trip) voyage(dt);
    orbit.update(dt);
    isl.update(dt);
    if (world === home) moon.update(dt, !!isl.open);
    sun.update(still ? 0 : clock, camera);
    sky.uniforms.uTime.value = still ? 0 : clock;
    updateSide();
    renderer.render(scene, camera);
    warp.render(renderer, dt);
  }
  function frame(now) {
    const raw = last ? (now - last) / 1000 : 0.016;
    last = now;
    step(Math.min(raw, 0.05));
    // Perangkat lambat: turunkan resolusi, bukan kelancaran.
    if (raw < 0.5) { slow += raw; frames++; }
    if (frames === 60) {
      if (slow / frames > 0.03 && ratio > 0.8) { ratio = Math.max(ratio * 0.8, 0.75); resize(); }
      slow = frames = 0;
    }
  }
  planet.update(0);
  window.ipseus = {
    planet, orbit, camera, step, renderer, islands, projects,
    get world() { return world; },
    visit: id => { const p = projects.find(x => x.id === id); if (p) travel(prepare(p), p.color, p.regions[0].id); },
    home: () => travel(home, '#8fe3ff', 'proyek'),
    galaxy: () => galaxy.open(),
  };
  step(0);                         // kompilasi shader selagi layar pembuka masih tampil

  // Planet baru tampil setelah pengunjung menekan tombol di layar pembuka.
  await intro.finish();
  music.start();                   // masih di dalam aksi pengunjung, jadi browser mengizinkan suara
  // Pembuka: matahari terbit di balik planet, lalu kamera bergeser ke batas siang dan malam.
  orbit.q.copy(viewAt(still ? HALF : sunriseAngle()));
  if (!still) orbit.flyTo(viewAt(HALF), 7);
  step(0);
  if (!query.has('paused')) renderer.setAnimationLoop(frame);
}

start().catch(err => {
  console.error(err);
  intro.fail();
  document.body.classList.add('failed');
  status.textContent = L('Planet 3D tidak bisa ditampilkan. Aktifkan akselerasi grafis (WebGL 2) di browser ini, lalu muat ulang.', 'The 3D planet cannot be shown. Turn on hardware acceleration (WebGL 2) in this browser, then reload.');
});
