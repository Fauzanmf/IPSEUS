import * as THREE from 'three';
import { bakeTextures } from './bake.js';
import { Planet } from './planet.js';
import { createSky, createSun } from './space.js';
import { Orbit } from './orbit.js';

const $ = id => document.getElementById(id);
const canvas = $('space'), status = $('status');
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = Math.min(screen.width, screen.height) < 700;

const SUN = new THREE.Vector3(-9.6, 4.0, -7.4);   // tetap di ruang; planet dan kamera yang bergerak
const SUN_DIR = SUN.clone().normalize();

async function start() {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  canvas.addEventListener('webglcontextlost', () => location.reload());

  const query = new URLSearchParams(location.search);     // ?size=512 tekstur ringan, ?paused untuk uji
  const tex = await bakeTextures(renderer, +query.get('size') || (small ? 1024 : 1536), k => {
    $('bar').value = k;
    status.textContent = `Membentuk planet ${Math.round(k * 100)}%`;
  });

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1, 0.05, 2000);
  const planet = new Planet(tex, SUN);
  const sky = createSky(tex.sky, small ? 7000 : 12000);
  const sun = createSun(SUN, 1.15);
  scene.add(sky.group, planet.group, sun.group);
  planet.angle = 2.5; planet.cloudAngle = 0.6;

  const orbit = new Orbit(camera, canvas, still);
  orbit.onGrab = () => { $('hint').classList.add('gone'); };

  let ratio = Math.min(devicePixelRatio || 1, 2);
  function resize() {
    const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1;
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    sky.uniforms.uPx.value = ratio;
    const half = Math.tan(camera.fov * Math.PI / 360) * Math.min(1, camera.aspect);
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
    const edge = Math.atan(Math.tan(camera.fov * Math.PI / 360) * Math.max(1, camera.aspect)) * (camera.aspect < 1 ? 0.68 : 0.80);
    const D = SUN.length();
    let a = Math.PI;
    while (a > 1.6 && Math.atan2(D * Math.sin(a), orbit.max - D * Math.cos(a)) < edge) a -= 0.01;
    return a;
  }
  const goto = angle => { orbit.flyTo(viewAt(angle)); $('hint').classList.add('gone'); };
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
    dispatchEvent(new CustomEvent('sidechange', { detail: { side, regions: planet.regions() } }));
  }
  $('to-day').onclick = () => goto(DAY);
  $('to-night').onclick = () => goto(sunriseAngle());

  // Pembuka: matahari terbit di balik planet, lalu kamera bergeser ke batas siang dan malam.
  orbit.q.copy(viewAt(still ? HALF : sunriseAngle()));
  if (!still) orbit.flyTo(viewAt(HALF), 7);

  let last = 0, clock = 0, slow = 0, frames = 0;
  function step(dt) {
    clock += dt;
    if (!still) planet.update(dt);
    orbit.update(dt);
    sun.update(still ? 0 : clock, camera);
    sky.uniforms.uTime.value = still ? 0 : clock;
    updateSide();
    renderer.render(scene, camera);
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
  window.ipseus = { planet, orbit, camera, step, renderer };
  step(0);
  document.body.classList.add('ready');
  status.textContent = 'Planet siap';
  if (!query.has('paused')) renderer.setAnimationLoop(frame);
}

start().catch(err => {
  console.error(err);
  document.body.classList.add('failed');
  status.textContent = 'Planet 3D tidak bisa ditampilkan. Aktifkan akselerasi grafis (WebGL 2) di browser ini, lalu muat ulang.';
});
