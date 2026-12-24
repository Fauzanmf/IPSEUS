// Bulan CV: satelit kecil yang mengorbit planet Ipseus. Label "CV" di atasnya (dan bulannya sendiri)
// mengunduh CV dalam bentuk PDF. Bulan low-poly berkawah, diterangi matahari yang sama dengan planet,
// dengan cincin orbit tipis bergaya hologram. Disembunyikan selama hologram pulau terbuka,
// supaya tidak lewat di antara kamera dan bangunan.
import * as THREE from 'three';
import { TONE } from './glsl.js';
import { L } from './i18n.js';

export const CV_FILE = 'files/CV_Fauzan_M_Fajri_Frontend_2026.pdf';

const R = 0.085;          // jari-jari bulan (jari-jari planet = 1)
const PERIOD = 52;        // detik untuk satu putaran orbit
const TILT = 0.36;        // kemiringan bidang orbit (rad)
const START = 2.2;        // sudut awal orbit

const VERT = /* glsl */`
attribute vec3 color;
varying vec3 vW, vC;
void main(){ vC = color; vec4 w = modelMatrix*vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }
`;
const FRAG = /* glsl */`
${TONE}
uniform vec3 uSun;
uniform float uHot;
varying vec3 vW, vC;
void main(){
  vec3 N = normalize(cross(dFdx(vW), dFdy(vW)));       // sisi rata ala low-poly, sama dengan bangunan
  vec3 V = normalize(cameraPosition - vW);
  if (dot(N, V) < 0.0) N = -N;
  vec3 Ld = normalize(uSun - vW);
  float lam = max(dot(N, Ld), 0.0);
  float toon = mix(lam, 0.34 + 0.66*smoothstep(0.05, 0.14, lam), 0.7);
  vec3 col = vC*(vec3(1.0, 0.95, 0.88)*1.6*toon + vec3(0.16, 0.2, 0.3));
  // Pinggiran bercahaya tosca: tetap terlihat di sisi malam, makin terang saat disorot.
  float rim = pow(1.0 - max(dot(N, V), 0.0), 2.2);
  col += rim*vec3(0.24, 0.94, 0.85)*(0.35 + 0.65*uHot);
  gl_FragColor = vec4(tone(col), 1.0);
}
`;

/** Bola low-poly dengan warna per sisi: dataran abu-abu dan beberapa kawah lebih gelap. */
function moonGeometry() {
  const geo = new THREE.IcosahedronGeometry(R, 2);     // sudah non-indexed: tiap sisi punya titik sendiri
  const pos = geo.attributes.position, colors = new Float32Array(pos.count * 3);
  const craters = [[0.7, 0.3, 0.6], [-0.5, 0.6, 0.4], [0.1, -0.8, 0.5], [-0.6, -0.3, -0.7], [0.4, 0.5, -0.8]]
    .map(v => new THREE.Vector3(...v).normalize());
  const c = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3();
  const base = new THREE.Color('#d9dce6'), dark = new THREE.Color('#8f96a8'), shade = new THREE.Color();
  for (let i = 0; i < pos.count; i += 3) {
    a.fromBufferAttribute(pos, i); b.fromBufferAttribute(pos, i + 1); d.fromBufferAttribute(pos, i + 2);
    c.copy(a).add(b).add(d).normalize();
    const near = Math.max(...craters.map(k => c.dot(k)));
    const k = THREE.MathUtils.smoothstep(near, 0.9, 0.97);
    const grain = 0.94 + 0.06 * Math.sin(i * 12.9898) ** 2;      // sedikit beda tiap sisi
    shade.copy(base).lerp(dark, k).multiplyScalar(grain);
    for (let j = 0; j < 3; j++) shade.toArray(colors, (i + j) * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

/**
 * sun     posisi matahari (Vector3, ruang dunia)
 * pins    wadah label pulau Ipseus: label CV ikut tersembunyi saat pengunjung di planet proyek
 */
export function createMoon({ sun, camera, canvas, pins, still }) {
  const group = new THREE.Group();
  const uniforms = { uSun: { value: sun }, uHot: { value: 0 } };
  const ball = new THREE.Mesh(moonGeometry(), new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG }));
  group.add(ball);

  // Cincin orbit: garis tosca tipis, tertutup planet di bagian belakangnya.
  const ringPts = [];
  for (let i = 0; i < 160; i++) { const t = i / 160 * Math.PI * 2; ringPts.push(new THREE.Vector3(Math.cos(t), 0, Math.sin(t))); }
  const ring = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(ringPts),
    new THREE.LineBasicMaterial({ color: '#3ef0d8', transparent: true, opacity: 0.16, depthWrite: false }));
  const plane = new THREE.Group();
  plane.rotation.set(TILT, 0, 0.18);
  plane.add(ring);
  group.add(plane);

  // Label "CV": tautan unduhan, bergaya sama dengan label pulau.
  const pin = document.createElement('a');
  pin.className = 'pin moon';
  pin.href = CV_FILE;
  pin.download = CV_FILE.split('/').pop();
  pin.setAttribute('aria-label', L('Unduh CV (PDF)', 'Download CV (PDF)'));
  pin.title = L('Unduh CV (PDF)', 'Download CV (PDF)');
  const side = document.createElement('span');
  side.className = 'side';
  side.setAttribute('aria-hidden', 'true');
  side.innerHTML = '<span class="dot"></span>My CV';
  pin.append(side);
  pins.append(pin);

  let angle = START, radius = 1.5, hover = false, pinHover = false, pop = 1, show = 1;
  const at = new THREE.Vector3(), v = new THREE.Vector3(), up = new THREE.Vector3(), toCam = new THREE.Vector3();
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), sphere = new THREE.Sphere();
  pin.addEventListener('pointerenter', () => { pinHover = true; });
  pin.addEventListener('pointerleave', () => { pinHover = false; });

  /** Bulan tertutup planet dari sudut pandang kamera? */
  function behind() {
    toCam.copy(camera.position).sub(at);
    const len = toCam.length();
    toCam.divideScalar(len);
    const b = at.dot(toCam), disc = b * b - (at.lengthSq() - 1);
    if (disc <= 0) return false;
    const t = -b - Math.sqrt(disc);
    return t > 0 && t < len;
  }

  /** Titik layar ini mengenai bulan (bukan planet di depannya)? */
  function under(x, y) {
    if (show < 0.5 || !group.visible) return false;
    const r = canvas.getBoundingClientRect();
    ndc.set((x - r.left) / r.width * 2 - 1, -(y - r.top) / r.height * 2 + 1);
    ray.setFromCamera(ndc, camera);
    if (!ray.ray.intersectsSphere(sphere.set(at, R * 1.8))) return false;
    const o = ray.ray.origin, d = ray.ray.direction;
    const b = o.dot(d), disc = b * b - (o.lengthSq() - 1);
    const tPlanet = disc > 0 ? -b - Math.sqrt(disc) : Infinity;
    return at.distanceTo(o) < tPlanet + R;
  }

  canvas.addEventListener('pointermove', e => {
    hover = e.pointerType === 'mouse' && under(e.clientX, e.clientY);
    canvas.classList.toggle('moon-hover', hover);
  });
  canvas.addEventListener('pointerleave', () => { hover = false; canvas.classList.remove('moon-hover'); });

  return {
    group, pin,
    /** Ketukan di kanvas: kena bulan = unduh CV. Dipanggil oleh Islands sebelum memilih pulau. */
    tap(x, y) {
      if (!under(x, y)) return false;
      pin.click();
      return true;
    },
    /** reading = hologram pulau sedang terbuka. */
    update(dt, reading) {
      if (!still) angle += dt * Math.PI * 2 / PERIOD;
      radius = camera.aspect < 1 ? 1.3 : 1.5;        // layar tegak lebih sempit: orbit lebih dekat
      plane.scale.setScalar(radius);
      at.set(Math.cos(angle) * radius, 0, Math.sin(angle) * radius).applyEuler(plane.rotation);
      ball.position.copy(at);
      ball.rotation.y = angle * 3;

      const k = still ? 1 : 1 - Math.exp(-6 * dt);
      show += ((reading ? 0 : 1) - show) * k;
      const hot = hover || pinHover;
      pop += ((hot ? 1.3 : 1) - pop) * k;
      uniforms.uHot.value += ((hot ? 1 : 0) - uniforms.uHot.value) * k;
      ball.scale.setScalar(pop * Math.max(show, 0.001));
      ring.material.opacity = 0.16 * show;
      group.visible = show > 0.01;

      // Label mengikuti puncak bulan (arah atas layar), memudar saat bulan di balik planet atau hologram terbuka.
      const w = canvas.clientWidth, h = canvas.clientHeight;
      up.set(0, 1, 0).applyQuaternion(camera.quaternion);
      const top = v.copy(at).addScaledVector(up, R * pop * 1.15).project(camera);
      const alpha = (behind() ? 0 : 1) * show * (top.z < 1 ? 1 : 0);
      pin.style.transform = `translate3d(${((top.x + 1) / 2 * w).toFixed(1)}px,${((1 - top.y) / 2 * h).toFixed(1)}px,0) translate(-50%,calc(-100% - 8px))`;
      pin.style.opacity = alpha.toFixed(3);
      pin.classList.toggle('away', alpha < 0.05);
      pin.classList.toggle('hot', hot);
    },
  };
}
