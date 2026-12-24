// Bangunan penanda di tengah tiap pulau: model low-poly dari bentuk dasar, tanpa file 3D.
// Diterangi dengan matahari yang sama seperti planet: separuh halus, separuh bertingkat seperti kartun,
// dan jendela atau lampunya menyala di sisi malam.
import * as THREE from 'three';
import { TONE } from './glsl.js';
import { REGIONS, ROUTES, toDirection } from './regions.js';
import { landHeight as ipseusLand } from './terrain.js';
import { MODELS } from './models.js';

export const SIZE = 0.1625;   // 1 satuan model = 0.1625 jari-jari planet

const VERT = /* glsl */`
varying vec3 vW;
void main(){ vec4 w = modelMatrix*vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }
`;

// Cahaya bersama: matahari jingga di dekat terminator, putih hangat di siang hari.
const LIGHT = /* glsl */`
uniform vec3 uSun;
varying vec3 vW;
vec3 N, V, L, sun; float s, day;
void light(){
  N = normalize(cross(dFdx(vW), dFdy(vW)));            // sisi rata ala low-poly
  V = normalize(cameraPosition - vW);
  if (dot(N, V) < 0.0) N = -N;
  L = normalize(uSun - vW);
  s = dot(normalize(vW), L);                           // siang atau malam di titik ini
  day = smoothstep(-0.08, 0.2, s);
  sun = mix(vec3(1.0, 0.42, 0.18), vec3(1.0, 0.95, 0.88), smoothstep(-0.02, 0.34, s))*1.6;
}
`;

const FRAG = /* glsl */`
${TONE}
${LIGHT}
uniform vec3 uColor, uGlow;
uniform float uGlowDay;
void main(){
  light();
  float lam = max(dot(N, L), 0.0);
  float toon = mix(lam, 0.34 + 0.66*smoothstep(0.05, 0.14, lam), 0.7);   // nada yang sama dengan planet
  vec3 col = uColor*(sun*toon*day + vec3(0.10, 0.14, 0.22)*day + vec3(0.012, 0.018, 0.035));
  col += pow(1.0 - max(dot(N, V), 0.0), 3.0)*vec3(0.25, 0.45, 0.8)*0.22*day;
  col += uGlow*mix(1.0, uGlowDay, day);
  gl_FragColor = vec4(tone(col), 1.0);
}
`;

// Papan nama bertekstur: hurufnya menyala seperti neon, lebih terang di malam hari.
const SIGN_VERT = /* glsl */`
varying vec3 vW; varying vec2 vUv;
void main(){ vUv = uv; vec4 w = modelMatrix*vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }
`;
const SIGN_FRAG = /* glsl */`
${TONE}
${LIGHT}
uniform sampler2D uMap;
varying vec2 vUv;
void main(){
  light();
  vec3 tex = texture2D(uMap, vUv).rgb;
  float lit = 0.45 + 0.55*smoothstep(0.05, 0.35, max(dot(N, L), 0.0));
  vec3 col = tex*(sun*lit*day*0.8 + vec3(0.10, 0.14, 0.22)*day + 0.02);
  col += tex*smoothstep(0.35, 0.7, tex.r)*mix(2.2, 0.35, day);
  gl_FragColor = vec4(tone(col), 1.0);
}
`;

// Cincin gelombang sinyal: aditif, memudar saat melebar.
const GLOW_VERT = 'void main(){ gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.0); }';
const GLOW_FRAG = 'uniform vec3 uColor; uniform float uK; void main(){ gl_FragColor = vec4(uColor*uK, 1.0); }';

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (top, bottom, h, n = 10) => new THREE.CylinderGeometry(top, bottom, h, n);
const cone = (r, h, n = 10) => new THREE.ConeGeometry(r, h, n);
const ico = r => new THREE.IcosahedronGeometry(r, 0);

/** Prisma segitiga (atap pelana): alas di y = 0, puncak di y = height, panjang ke arah z. */
function prism(width, height, depth) {
  const g = new THREE.CylinderGeometry(1, 1, depth, 3);
  g.rotateX(-Math.PI / 2);
  g.translate(0, 0.5, 0);
  g.scale(width / Math.sqrt(3), height / 1.5, 1);
  return g;
}

/** Limas terpancung (atap perisai): alas setengah-lebar bx × bz di y = 0, puncak tx × tz di y = h. */
function frustum(bx, bz, tx, tz, h) {
  const v = [[-bx, 0, -bz], [bx, 0, -bz], [bx, 0, bz], [-bx, 0, bz], [-tx, h, -tz], [tx, h, -tz], [tx, h, tz], [-tx, h, tz]];
  const index = [0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6];
  for (let a = 0; a < 4; a++) { const b = (a + 1) % 4; index.push(a, a + 4, b + 4, a, b + 4, b); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v.flat(), 3));
  g.setIndex(index);
  return g;
}

function add(parent, geometry, material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  parent.add(m);
  return m;
}

/** Tandai bagian yang bergerak, supaya tidak ikut digabung dengan bagian diam. */
const live = m => { m.userData.live = true; return m; };

const UP = new THREE.Vector3(0, 1, 0);
/** Batang lurus dari titik a ke titik b, untuk rangka menara. */
function strut(parent, material, a, b, t = 0.03) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
  const m = add(parent, box(t, A.distanceTo(B), t), material);
  m.position.copy(A).add(B).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(UP, B.sub(A).normalize());
  return m;
}

const plaza = (g, mat) => add(g, cyl(0.62, 0.7, 0.1, 12), mat('#d6cdb9'), 0, 0.05, 0);

/** Pohon sakura; mengembalikan titik asal kelopak yang berguguran. */
function sakura(g, mat, x, z, k = 1) {
  add(g, cyl(0.025 * k, 0.042 * k, 0.38 * k, 6), mat('#6b4a3a'), x, 0.1 + 0.19 * k, z);
  const pink = mat('#f2afc4'), light = mat('#f9cdd9');
  add(g, ico(0.18 * k), pink, x, 0.1 + 0.48 * k, z);
  add(g, ico(0.13 * k), light, x + 0.11 * k, 0.1 + 0.4 * k, z + 0.06 * k);
  add(g, ico(0.12 * k), light, x - 0.1 * k, 0.1 + 0.42 * k, z - 0.05 * k);
  return [x, 0.1 + 0.42 * k, z];
}

/** Kelopak sakura yang melayang turun dari pohon-pohon di `from`. */
function petals(g, mat, from, n = 7) {
  const pm = mat('#f6c1d1');
  const list = Array.from({ length: n }, (_, i) => ({
    m: live(add(g, new THREE.OctahedronGeometry(0.026, 0), pm)), from: from[i % from.length], off: i / n, seed: i * 1.7,
  }));
  return t => {
    for (const p of list) {
      const k = (t * 0.16 + p.off) % 1;
      const [x, y, z] = p.from;
      p.m.position.set(x + Math.sin(t * 1.3 + p.seed) * 0.09 + k * 0.18, y - k * (y - 0.12), z + Math.cos(t * 1.1 + p.seed) * 0.09);
      p.m.rotation.set(t * 2 + p.seed, t * 3, 0);
      p.m.scale.set(1, 0.35, 1).multiplyScalar(k < 0.9 ? 1 : (1 - k) * 10 + 0.001);
    }
  };
}

/** Tekstur papan nama, digambar di kanvas. */
function signTexture(text) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 160;
  const x = c.getContext('2d');
  x.fillStyle = '#16212e'; x.fillRect(0, 0, 512, 160);
  x.strokeStyle = '#ffd36b'; x.lineWidth = 7; x.strokeRect(12, 12, 488, 136);
  const font = size => `900 ${size}px "Arial Black", "Helvetica Neue", Arial, sans-serif`;
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#ffd36b';
  x.font = font(108);
  if ('letterSpacing' in x) x.letterSpacing = '8px';
  const w = x.measureText(text).width;
  if (w > 430) x.font = font(108 * 430 / w);
  x.fillText(text, 256, 86);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

// ---- Model. Tinggi kira-kira 1.2 sampai 2.6 satuan, bagian depan menghadap +z. ----

/** Profil: patung yang mengangkat obor. */
function statue(mat) {
  const g = new THREE.Group();
  const stone = mat('#e6dfcf'), bronze = mat('#4fa38c');
  plaza(g, mat);
  add(g, box(0.46, 0.5, 0.46), stone, 0, 0.35, 0);
  add(g, box(0.56, 0.07, 0.56), mat('#d0c6b2'), 0, 0.635, 0);
  add(g, cyl(0.1, 0.15, 0.36, 8), bronze, 0, 0.85, 0);
  add(g, cyl(0.15, 0.11, 0.3, 8), bronze, 0, 1.18, 0);
  add(g, ico(0.1), bronze, 0, 1.43, 0);
  add(g, box(0.07, 0.38, 0.07), bronze, 0.17, 1.42, 0, 0, 0, -0.35);
  add(g, box(0.07, 0.3, 0.07), bronze, -0.17, 1.1, 0, 0, 0, 0.2);
  add(g, cyl(0.05, 0.03, 0.1, 6), bronze, 0.25, 1.64, 0);
  const flame = live(add(g, new THREE.OctahedronGeometry(0.07, 0), mat('#ffb347', '#ff9a3c', 2.2, 0.8), 0.25, 1.76, 0));
  return {
    group: g, top: 1.9,
    tick(t) {
      const k = 1 + 0.16 * Math.sin(t * 11) + 0.08 * Math.sin(t * 23);
      flame.scale.set(0.9 * k, 1.25 * k, 0.9 * k);
      flame.rotation.y = t * 2;
    },
  };
}

/** Pengalaman: gedung pencakar langit dengan papan "OFFICE" di keempat sisi puncaknya. */
function office(mat, sun, region) {
  const g = new THREE.Group();
  const frame = mat('#e9eef3'), strip = mat('#34495e', '#ffd38a', 1.5, 0);
  plaza(g, mat);
  add(g, box(0.86, 0.18, 0.86), mat('#d8d0bf'), 0, 0.19, 0);
  const lobby = mat('#5b7d96', '#ffe2a8', 1.2, 0.1);
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2;
    add(g, box(0.34, 0.12, 0.01), lobby, Math.sin(a) * 0.431, 0.19, Math.cos(a) * 0.431, 0, a);
  }
  add(g, box(0.56, 1.5, 0.56), mat('#7fa6c4'), 0, 1.03, 0);
  for (let y = 0.36; y < 1.74; y += 0.13) add(g, box(0.572, 0.055, 0.572), strip, 0, y, 0);
  for (const x of [-0.255, 0.255]) for (const z of [-0.255, 0.255]) add(g, box(0.07, 1.5, 0.07), frame, x, 1.03, z);
  add(g, box(0.46, 0.12, 0.46), frame, 0, 1.84, 0);
  add(g, box(0.6, 0.22, 0.6), mat('#22303f'), 0, 2.01, 0);
  const signMat = new THREE.ShaderMaterial({
    uniforms: { uSun: sun, uMap: { value: signTexture(region?.sign || 'OFFICE') } },
    vertexShader: SIGN_VERT, fragmentShader: SIGN_FRAG,
  });
  const face = new THREE.PlaneGeometry(0.58, 0.18);
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2;
    add(g, face, signMat, Math.sin(a) * 0.302, 2.01, Math.cos(a) * 0.302, 0, a);
  }
  add(g, cyl(0.014, 0.022, 0.38, 6), mat('#6f7a86'), 0, 2.31, 0);
  const blink = live(add(g, ico(0.035), mat('#ff5a4d', '#ff3b30', 3, 1), 0, 2.53, 0));
  return { group: g, top: 2.6, tick(t) { blink.visible = t % 1.6 < 0.55; } };
}

/** Proyek: roket di landasan peluncuran, dengan stasiun antariksa melayang di atasnya. */
function station(mat) {
  const g = new THREE.Group();
  const white = mat('#f5f2ea'), red = mat('#e0533f'), steel = mat('#5b6672'), hull = mat('#dfe3e8');
  const glass = mat('#3b6f8a', '#8fe3ff', 1.3, 0.3);
  plaza(g, mat);

  // Landasan dan menara servis berangka.
  const px = 0.12, pz = 0.1, gx = px + 0.34, gw = 0.07, gh = 1.3;
  add(g, cyl(0.3, 0.34, 0.1, 12), mat('#8d96a2'), px, 0.15, pz);
  const corners = [[1, 1], [1, -1], [-1, -1], [-1, 1]];
  corners.forEach(([sx, sz], c) => {
    const [tx, tz] = corners[(c + 1) % 4];
    strut(g, red, [gx + sx * gw, 0.1, pz + sz * gw], [gx + sx * gw, 0.1 + gh, pz + sz * gw], 0.026);
    for (let y = 0.1; y < gh; y += 0.26) {
      strut(g, red, [gx + sx * gw, y + 0.26, pz + sz * gw], [gx + tx * gw, y + 0.26, pz + tz * gw], 0.016);
      strut(g, red, [gx + sx * gw, y, pz + sz * gw], [gx + tx * gw, y + 0.26, pz + tz * gw], 0.012);
    }
  });
  add(g, box(0.2, 0.03, 0.04), steel, px + 0.22, 0.72, pz);
  add(g, box(0.2, 0.03, 0.04), steel, px + 0.22, 1.04, pz);

  const ship = new THREE.Group();
  ship.position.set(px, 0.2, pz);
  add(ship, cyl(0.06, 0.09, 0.08, 10), steel, 0, 0.06, 0);
  add(ship, cyl(0.12, 0.12, 0.72, 12), white, 0, 0.46, 0);
  add(ship, cyl(0.123, 0.123, 0.07, 12), red, 0, 0.62, 0);
  add(ship, cone(0.12, 0.28, 12), red, 0, 0.96, 0);
  add(ship, cyl(0.045, 0.045, 0.02, 10), glass, 0, 0.72, 0.118, Math.PI / 2);
  for (let i = 0; i < 3; i++) {
    const a = i / 3 * Math.PI * 2 + 0.5;
    add(ship, box(0.02, 0.2, 0.13), red, Math.sin(a) * 0.15, 0.2, Math.cos(a) * 0.15, 0, a);
  }
  const flame = add(ship, cone(0.08, 0.3, 8), mat('#ffb347', '#ff8a2a', 3, 1), 0, -0.12, 0, Math.PI);
  g.add(ship);

  const smokeMat = mat('#ecebe7');
  const puffs = [0, 1, 2, 3, 4].map(() => live(add(g, ico(0.09), smokeMat)));

  // Stasiun: modul inti, rangka, empat panel surya, dan cincin hunian yang berputar.
  const sta = new THREE.Group();
  sta.position.set(-0.45, 2.15, -0.25);
  add(sta, cyl(0.075, 0.075, 0.5, 10), white, 0, 0, 0, Math.PI / 2);
  add(sta, cyl(0.06, 0.06, 0.3, 10), hull, 0, 0, 0, 0, 0, Math.PI / 2);
  add(sta, ico(0.09), hull);
  add(sta, box(0.035, 0.035, 0.9), steel);
  const panel = mat('#2f4f8f', '#5fa8ff', 0.25, 0.08);
  for (const z of [-0.36, 0.36]) for (const x of [-0.18, 0.18]) add(sta, box(0.26, 0.012, 0.15), panel, x, 0, z);
  const ring = new THREE.Group();
  add(ring, new THREE.TorusGeometry(0.2, 0.02, 6, 24), hull);
  add(ring, box(0.4, 0.016, 0.016), steel);
  add(ring, box(0.016, 0.4, 0.016), steel);
  sta.add(ring);
  const beacon = add(sta, ico(0.025), mat('#ff5a4d', '#ff3b30', 3, 1), 0.31, 0, 0.36);
  add(sta, ico(0.025), mat('#7dff9a', '#3bff6a', 2, 1), -0.31, 0, -0.36);
  g.add(sta);

  return {
    group: g, top: 2.4,
    tick(t) {
      sta.rotation.y = t * 0.12;
      sta.position.y = 2.15 + 0.05 * Math.sin(t * 0.8);
      ring.rotation.z = t * 0.7;
      beacon.visible = t % 1.4 < 0.5;

      // Siklus peluncuran 16 detik: diam, menyala, meluncur, lalu roket baru muncul di landasan.
      const p = t % 16;
      let lift = 0, scale = 1, fire = 0;
      if (p > 9 && p <= 10) fire = (p - 9) * 0.5;
      else if (p > 10 && p < 13) { const u = (p - 10) / 3; lift = 5 * u * u; fire = 1; }
      else if (p >= 13 && p < 15) scale = 0;
      else if (p >= 15) scale = p - 15;
      ship.position.y = 0.2 + lift;
      ship.visible = scale > 0.01;
      ship.scale.setScalar(Math.max(scale, 0.01));
      flame.visible = fire > 0;
      flame.scale.set(0.6 + 0.4 * fire, (0.5 + fire) * (1 + 0.3 * Math.sin(t * 19) + 0.15 * Math.sin(t * 31)), 0.6 + 0.4 * fire);
      const k = Math.min(Math.max((p - 9.6) / 3.8, 0), 1);
      puffs.forEach((m, i) => {
        const a = i / puffs.length * Math.PI * 2 + 0.4;
        const r = 0.18 + 0.4 * k;
        m.visible = k > 0 && k < 1;
        m.position.set(px + Math.cos(a) * r, 0.2 + 0.12 * k, pz + Math.sin(a) * r);
        m.scale.setScalar(Math.max(Math.sin(k * Math.PI) * 1.7, 0.01));
      });
    },
  };
}

/** Keahlian: dojo beratap irimoya, dengan lentera batu, panji nobori, dan pohon sakura. */
function dojo(mat) {
  const g = new THREE.Group();
  const wood = mat('#5a3a28'), wall = mat('#f3eee2'), tile = mat('#3d4652'), ridge = mat('#2c333c');
  const paper = mat('#efe3c8', '#ffcf86', 1.4, 0);
  plaza(g, mat);
  add(g, box(0.96, 0.12, 0.7), mat('#a49c8c'), 0, 0.16, 0);
  add(g, box(0.9, 0.04, 0.64), mat('#8a5a3b'), 0, 0.24, 0);
  add(g, box(0.74, 0.36, 0.48), wall, 0, 0.44, 0);
  for (const z of [0.245, -0.245]) {
    for (const x of [-0.27, -0.13, 0.13, 0.27]) add(g, box(0.12, 0.24, 0.012), paper, x, 0.42, z);
  }
  add(g, box(0.14, 0.28, 0.014), mat('#3b2a20', '#ffb35c', 0.9, 0), 0, 0.4, 0.247);
  for (const x of [-0.38, -0.2, 0.2, 0.38]) for (const z of [-0.26, 0.26]) add(g, box(0.045, 0.4, 0.045), wood, x, 0.45, z);
  add(g, box(0.8, 0.05, 0.54), wood, 0, 0.64, 0);
  add(g, box(0.22, 0.08, 0.015), mat('#c8a06a'), 0, 0.6, 0.28);

  // Atap bertingkat: tritisan lebar, perisai, lalu pelana dengan segitiga putih di kedua ujung.
  add(g, frustum(0.62, 0.46, 0.58, 0.42, 0.035), tile, 0, 0.665, 0);
  add(g, frustum(0.58, 0.42, 0.38, 0.25, 0.17), tile, 0, 0.7, 0);
  add(g, prism(0.42, 0.22, 0.7), wall, 0, 0.86, 0, 0, Math.PI / 2);
  add(g, prism(0.52, 0.28, 0.68), tile, 0, 0.86, 0, 0, Math.PI / 2);
  add(g, box(0.74, 0.045, 0.06), ridge, 0, 1.14, 0);
  for (const x of [-0.37, 0.37]) add(g, box(0.05, 0.09, 0.06), ridge, x, 1.18, 0);

  // Lentera batu di kiri dan kanan pintu.
  const stone = mat('#b9b2a3'), lamp = mat('#f5e6c0', '#ffc46b', 2, 0.15);
  for (const x of [-0.42, 0.42]) {
    add(g, cyl(0.04, 0.05, 0.05, 6), stone, x, 0.125, 0.42);
    add(g, cyl(0.018, 0.018, 0.13, 6), stone, x, 0.21, 0.42);
    add(g, box(0.07, 0.06, 0.07), lamp, x, 0.3, 0.42);
    add(g, frustum(0.065, 0.065, 0.01, 0.01, 0.06), stone, x, 0.33, 0.42);
  }

  const from = [sakura(g, mat, 0.5, -0.32)];
  add(g, cyl(0.01, 0.01, 0.92, 5), wood, -0.52, 0.56, 0.18);
  const banner = new THREE.Group();
  banner.position.set(-0.52, 0.72, 0.18);
  add(banner, box(0.13, 0.5, 0.012), mat('#c8372d'), 0.075, 0, 0);
  add(banner, box(0.132, 0.06, 0.014), wall, 0.075, 0.17, 0);
  g.add(banner);
  const fall = petals(g, mat, from, 6);
  return {
    group: g, top: 1.25,
    tick(t) { banner.rotation.y = 0.35 * Math.sin(t * 1.9) - 0.2; fall(t); },
  };
}

/** Pendidikan: gedung sekolah ala anime, tiga lantai, menara jam, pagar hijau di atap, gerbang, dan sakura. */
function school(mat) {
  const g = new THREE.Group();
  const wall = mat('#f2eee5'), trim = mat('#d5d0c6'), glass = mat('#6d8ea8', '#ffe2a8', 1.3, 0);
  const fence = mat('#5fa36a'), dark = mat('#2f3a44');
  add(g, box(1.9, 0.2, 1.24), mat('#d6cdb9'), 0, 0, 0);
  add(g, box(0.36, 0.012, 0.42), mat('#bdb5a5'), 0, 0.106, 0.36);

  const z0 = -0.2, D = 0.42, W = 1.6, F = 0.26;
  add(g, box(W, 3 * F, D), wall, 0, 0.1 + 1.5 * F, z0);
  for (let i = 0; i < 3; i++) {
    const y = 0.1 + F * i;
    add(g, box(W + 0.03, 0.025, D + 0.03), trim, 0, y + F, z0);
    for (const side of [1, -1]) {
      const z = z0 + side * (D / 2 + 0.004);
      add(g, box(W - 0.12, 0.12, 0.012), glass, 0, y + 0.14, z);
      for (let x = -W / 2 + 0.06; x <= W / 2 - 0.05; x += 0.12) add(g, box(0.018, 0.13, 0.02), wall, x, y + 0.14, z);
    }
  }
  add(g, box(W + 0.04, 0.04, D + 0.04), trim, 0, 0.1 + 3 * F + 0.02, z0);
  const fy = 0.1 + 3 * F + 0.04;
  for (const z of [z0 - D / 2, z0 + D / 2]) {
    for (const y of [0.05, 0.09]) add(g, box(W, 0.012, 0.012), fence, 0, fy + y, z);
    for (let x = -W / 2; x <= W / 2 + 0.01; x += 0.16) add(g, box(0.012, 0.09, 0.012), fence, x, fy + 0.045, z);
  }
  for (const x of [-W / 2, W / 2]) for (const y of [0.05, 0.09]) add(g, box(0.012, 0.012, D), fence, x, fy + y, z0);

  // Menara jam di tengah, menonjol ke depan.
  const td = D + 0.1, tz = z0 + 0.05, front = tz + td / 2;
  add(g, box(0.34, 3 * F + 0.34, td), mat('#f6f2ea'), 0, 0.1 + (3 * F + 0.34) / 2, tz);
  add(g, box(0.38, 0.04, td + 0.04), trim, 0, 0.1 + 3 * F + 0.36, tz);
  add(g, box(0.08, 0.42, 0.012), glass, 0, 0.56, front + 0.006);
  add(g, box(0.16, 0.18, 0.012), glass, 0, 0.19, front + 0.006);
  add(g, box(0.3, 0.025, 0.12), trim, 0, 0.31, front + 0.06);
  add(g, cyl(0.115, 0.115, 0.02, 20), dark, 0, 1.02, front + 0.01, Math.PI / 2);
  add(g, cyl(0.1, 0.1, 0.02, 20), mat('#fbf8f0', '#fff4d0', 0.6, 0), 0, 1.02, front + 0.016, Math.PI / 2);
  const hour = new THREE.Group(), minute = new THREE.Group();
  hour.position.set(0, 1.02, front + 0.03);
  minute.position.copy(hour.position);
  add(hour, box(0.016, 0.06, 0.008), dark, 0, 0.03, 0);
  add(minute, box(0.011, 0.085, 0.008), dark, 0, 0.0425, 0.004);
  g.add(hour, minute);

  // Gerbang sekolah dan sakura di halaman depan.
  for (const x of [-0.3, 0.3]) add(g, box(0.08, 0.24, 0.08), mat('#b8b2a6'), x, 0.22, 0.52);
  add(g, box(0.05, 0.09, 0.012), dark, -0.3, 0.24, 0.566);
  const from = [sakura(g, mat, -0.72, 0.4), sakura(g, mat, 0.72, 0.4, 0.9)];
  const fall = petals(g, mat, from, 8);
  return {
    group: g, top: 1.35, clear: 1.2,
    tick(t) { minute.rotation.z = -t * 0.6; hour.rotation.z = -1 - t * 0.05; fall(t); },
  };
}

/** Kontak: menara pemancar berangka merah-putih, dengan parabola dan gelombang sinyal. */
function radio(mat) {
  const g = new THREE.Group();
  const red = mat('#d6453a'), white = mat('#f2eee6'), grey = mat('#8d96a2');
  add(g, new THREE.DodecahedronGeometry(0.62, 0), mat('#8a8c84'), 0, -0.02, 0).scale.set(1, 0.2, 1);
  add(g, box(0.96, 0.08, 0.96), mat('#c9c3b6'), 0, 0.1, 0);

  const H = 2.0, N = 6, y0 = 0.14, w = y => 0.27 + (0.05 - 0.27) * (y - y0) / (H - y0);
  const corners = [[1, 1], [1, -1], [-1, -1], [-1, 1]];
  for (let i = 0; i < N; i++) {
    const ya = y0 + (H - y0) * i / N, yb = y0 + (H - y0) * (i + 1) / N, wa = w(ya), wb = w(yb);
    const m = i % 2 ? white : red;
    corners.forEach(([sx, sz], c) => {
      const [tx, tz] = corners[(c + 1) % 4];
      strut(g, m, [sx * wa, ya, sz * wa], [sx * wb, yb, sz * wb], 0.04);
      strut(g, m, [sx * wb, yb, sz * wb], [tx * wb, yb, tz * wb], 0.022);
      strut(g, m, [sx * wa, ya, sz * wa], [tx * wb, yb, tz * wb], 0.016);
      strut(g, m, [tx * wa, ya, tz * wa], [sx * wb, yb, sz * wb], 0.016);
    });
  }
  const py = 1.25, pw = w(py) + 0.07;
  add(g, box(pw * 2, 0.03, pw * 2), grey, 0, py, 0);
  // Dua parabola: satu menghadap depan (+z), satu ke samping (+x).
  add(g, cyl(0.13, 0.03, 0.06, 14), white, 0, 0.82, w(0.82) + 0.07, Math.PI / 2);
  add(g, cyl(0.012, 0.012, 0.1, 5), grey, 0, 0.82, w(0.82) + 0.14, Math.PI / 2);
  add(g, cyl(0.1, 0.025, 0.05, 14), white, pw + 0.03, py + 0.12, 0, 0, 0, -Math.PI / 2);
  add(g, box(0.22, 0.16, 0.16), mat('#e8e2d4'), 0, 0.22, -0.37);
  add(g, box(0.06, 0.1, 0.01), mat('#5b6b7c', '#ffcf7a', 1.4, 0), 0.05, 0.2, -0.285);
  add(g, cyl(0.014, 0.022, 0.4, 6), red, 0, H + 0.2, 0);
  const blink = live(add(g, ico(0.04), mat('#ff5a4d', '#ff3b30', 3, 1), 0, H + 0.43, 0));
  live(add(g, ico(0.03), mat('#ff5a4d', '#ff3b30', 2.4, 1), pw, py + 0.03, pw));

  const waves = [0, 1, 2].map(() => {
    const material = new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color('#8fe3ff') }, uK: { value: 0 } },
      vertexShader: GLOW_VERT, fragmentShader: GLOW_FRAG,
      blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
    });
    const m = live(add(g, new THREE.TorusGeometry(1, 0.025, 6, 40), material, 0, H + 0.3, 0, Math.PI / 2));
    m.renderOrder = 3;
    return m;
  });
  return {
    group: g, top: 2.5,
    tick(t, night) {
      blink.visible = t % 1.2 < 0.45;
      waves.forEach((m, i) => {
        const k = (t * 0.4 + i / 3) % 1;
        const r = 0.12 + 0.9 * k;
        m.scale.set(r, r, 1);
        m.material.uniforms.uK.value = Math.pow(1 - k, 1.6) * (0.35 + 0.6 * night) * Math.min(k * 8, 1);
      });
    },
  };
}

// ---- Bangunan pulau kecil. Ukurannya diperkecil lewat region.scale di createLandmarks. ----

/** Papan nama bertekstur untuk bangunan mana saja. */
function signMaterial(text, sun) {
  return new THREE.ShaderMaterial({
    uniforms: { uSun: sun, uMap: { value: signTexture(text) } },
    vertexShader: SIGN_VERT, fragmentShader: SIGN_FRAG,
  });
}

/** Bangun sekelompok benda di titik (x, z) dengan putaran ry, lalu lepas ke `parent` supaya tetap bisa digabung. */
function place(parent, x, z, ry, fill) {
  const t = new THREE.Group();
  fill(t);
  t.position.set(x, 0, z);
  t.rotation.y = ry;
  t.updateMatrix();
  for (const m of [...t.children]) { m.applyMatrix4(t.matrix); parent.add(m); }
}

/** Material cahaya aditif (sorot, kilau), terang di malam hari. */
function glowMaterial(color, k = 1) {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uK: { value: k } },
    vertexShader: GLOW_VERT, fragmentShader: GLOW_FRAG,
    blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
  });
}

/** Pencapaian: tugu batu berujung emas, podium juara bertuliskan angka-angka dari CV, dan piala emas berkilau. */
function trophy(mat, sun) {
  const g = new THREE.Group();
  const stone = mat('#f1ece0'), trim = mat('#c9a23f'), dark = mat('#2a2f3a');
  const gold = mat('#f2c14e', '#ffcf5a', 0.35, 0.04);
  plaza(g, mat);

  // Tugu di belakang podium.
  add(g, box(0.3, 0.08, 0.3), stone, 0, 0.14, -0.4);
  add(g, frustum(0.1, 0.1, 0.06, 0.06, 1.25), stone, 0, 0.18, -0.4);
  add(g, cone(0.085, 0.16, 4), gold, 0, 1.51, -0.4, 0, Math.PI / 4);

  // Podium juara: angka terbesar di tengah.
  const steps = [[0, 0.46, '500K+'], [-0.34, 0.32, '10K+'], [0.34, 0.22, '100+']];
  for (const [x, h, text] of steps) {
    add(g, box(0.32, h, 0.34), stone, x, 0.1 + h / 2, 0);
    add(g, box(0.34, 0.03, 0.36), trim, x, 0.1 + h, 0);
    add(g, new THREE.PlaneGeometry(0.28, 0.0875), signMaterial(text, sun), x, 0.1 + h * 0.55, 0.171);
  }

  // Piala di atas podium tengah.
  const y0 = 0.59;
  add(g, box(0.16, 0.05, 0.16), dark, 0, y0 + 0.025, 0);
  add(g, cyl(0.03, 0.05, 0.14, 8), gold, 0, y0 + 0.12, 0);
  add(g, cyl(0.06, 0.03, 0.04, 10), gold, 0, y0 + 0.21, 0);
  add(g, cyl(0.17, 0.07, 0.26, 12), gold, 0, y0 + 0.36, 0);
  add(g, cyl(0.15, 0.15, 0.012, 12), mat('#b8862c'), 0, y0 + 0.49, 0);
  for (const s of [-1, 1]) add(g, new THREE.TorusGeometry(0.075, 0.018, 6, 10, Math.PI), gold, s * 0.16, y0 + 0.38, 0, 0, 0, -s * Math.PI / 2);

  // Kilau emas yang mengitari piala.
  const sparkle = mat('#fff2b0', '#ffd36b', 2.6, 0.6);
  const sparks = [0, 1, 2, 3, 4].map(() => live(add(g, new THREE.OctahedronGeometry(0.03, 0), sparkle)));
  return {
    group: g, top: 1.62,
    tick(t) {
      sparks.forEach((m, i) => {
        const a = t * 0.9 + i / sparks.length * Math.PI * 2;
        m.position.set(Math.cos(a) * 0.3, y0 + 0.36 + 0.12 * Math.sin(t * 1.7 + i * 2), Math.sin(a) * 0.3);
        m.rotation.set(t * 2, t * 3 + i, 0);
        m.scale.setScalar(0.7 + 0.5 * Math.abs(Math.sin(t * 2.3 + i)));
      });
    },
  };
}

/** Pelabuhan: dermaga peti kemas dengan derek gantri yang bekerja, truk, dan mercusuar bersorot. */
function harbor(mat) {
  const g = new THREE.Group();
  const concrete = mat('#cfcac0'), orange = mat('#e0703a'), white = mat('#f2eee6'), red = mat('#d6453a');
  const steel = mat('#5b6672'), dark = mat('#2f3a44');
  const crates = ['#d6453a', '#2f6fb0', '#e0a030', '#3f8f5a', '#e9e4d8'].map(c => mat(c));
  add(g, cyl(0.66, 0.72, 0.1, 12), concrete, 0, 0.05, 0);
  add(g, box(1.0, 0.012, 0.03), mat('#f2c14e'), 0, 0.106, 0.3);

  // Lapangan peti kemas di belakang derek.
  const C = [0.22, 0.11, 0.11];
  [[-0.3, 3], [-0.06, 2], [0.18, 1], [0.42, 2]].forEach(([x, n], s) => {
    for (const z of [-0.36, -0.48]) {
      for (let i = 0; i < n - (z < -0.4 ? 1 : 0); i++) add(g, box(...C), crates[(s * 3 + i + (z < -0.4 ? 2 : 0)) % 5], x, 0.155 + i * 0.11, z);
    }
  });

  // Derek gantri: empat kaki, dua balok panjang, kabin operator.
  for (const x of [-0.4, 0.4]) for (const z of [-0.2, 0.2]) add(g, box(0.05, 0.76, 0.05), orange, x, 0.48, z);
  for (const z of [-0.2, 0.2]) {
    add(g, box(1.24, 0.05, 0.05), orange, 0, 0.88, z);
    add(g, box(0.8, 0.03, 0.03), orange, 0, 0.42, z);
  }
  for (const x of [-0.4, 0.4]) add(g, box(0.05, 0.05, 0.45), orange, x, 0.88, 0);
  add(g, box(0.12, 0.09, 0.14), white, 0.52, 0.8, 0);
  add(g, box(0.004, 0.05, 0.1), mat('#5b7d96', '#ffe2a8', 1.2, 0), 0.582, 0.81, 0);

  const trolley = live(add(g, box(0.12, 0.05, 0.46), steel, 0, 0.93, 0));
  const cable = live(add(g, box(0.008, 1, 0.008), dark, 0, 0.6, 0));
  const load = live(add(g, box(...C), mat('#2f6fb0'), 0, 0.4, 0));

  // Truk pengangkut di sisi kanan, di bawah derek.
  add(g, box(0.3, 0.04, 0.13), steel, 0.12, 0.15, 0.02);
  add(g, box(0.09, 0.11, 0.13), red, 0.31, 0.19, 0.02);
  add(g, box(0.004, 0.05, 0.1), mat('#5b7d96', '#ffe2a8', 1, 0), 0.357, 0.21, 0.02);
  for (const x of [0.02, 0.2, 0.31]) for (const z of [-0.05, 0.09]) add(g, cyl(0.028, 0.028, 0.02, 8), dark, x, 0.128, z, Math.PI / 2);

  // Mercusuar belang merah-putih di tepi dermaga.
  const lx = 0.46, lz = 0.44;
  for (let i = 0; i < 5; i++) {
    const r0 = 0.1 - i * 0.008, r1 = r0 - 0.008;
    add(g, cyl(r1, r0, 0.2, 10), i % 2 ? white : red, lx, 0.2 + i * 0.2, lz);
  }
  add(g, cyl(0.1, 0.1, 0.03, 10), dark, lx, 1.115, lz);
  add(g, cyl(0.055, 0.055, 0.1, 8), mat('#fff1c4', '#ffd98a', 2.6, 0.2), lx, 1.18, lz);
  add(g, cone(0.08, 0.1, 8), red, lx, 1.28, lz);
  const beam = new THREE.Group();
  beam.position.set(lx, 1.18, lz);
  const beamMat = glowMaterial('#ffe7a8', 0);
  for (const s of [-1, 1]) {
    const m = live(add(beam, box(0.9, 0.035, 0.035), beamMat, s * 0.48, 0, 0));
    m.renderOrder = 3;
  }
  g.add(beam);

  // Tonggak tambat di tepi depan.
  for (const x of [-0.42, -0.14, 0.14]) add(g, cyl(0.025, 0.03, 0.05, 6), dark, x, 0.125, 0.5);

  return {
    group: g, top: 1.4,
    tick(t, night) {
      beam.rotation.y = t * 1.1;
      beamMat.uniforms.uK.value = 0.12 + 0.75 * night;
      // Siklus 12 detik: turun di lapangan peti kemas, naik, geser ke truk, turun, naik, kembali.
      const p = (t % 12) / 12, ease = u => u * u * (3 - 2 * u);
      const xs = -0.3, xt = 0.12, lowS = 0.24, lowT = 0.23, high = 0.62;
      let x = xs, y = high;
      if (p < 0.15) y = high + (lowS - high) * ease(p / 0.15);
      else if (p < 0.3) y = lowS + (high - lowS) * ease((p - 0.15) / 0.15);
      else if (p < 0.5) x = xs + (xt - xs) * ease((p - 0.3) / 0.2);
      else if (p < 0.65) { x = xt; y = high + (lowT - high) * ease((p - 0.5) / 0.15); }
      else if (p < 0.8) { x = xt; y = lowT + (high - lowT) * ease((p - 0.65) / 0.15); }
      else x = xt + (xs - xt) * ease((p - 0.8) / 0.2);
      trolley.position.x = x;
      load.position.set(x, y, 0);
      const len = 0.9 - (y + 0.055);
      cable.position.set(x, y + 0.055 + len / 2, 0);
      cable.scale.y = len;
    },
  };
}

/** Kios pasar beratap kain belang, menghadap +z; dipakai juga sebagai dekorasi. */
function kiosk(g, mat, color) {
  const wood = mat('#8a6446');
  add(g, box(0.3, 0.14, 0.14), wood, 0, 0.07, 0.04);
  for (const x of [-0.14, 0.14]) for (const z of [-0.06, 0.12]) add(g, cyl(0.01, 0.01, 0.34, 4), wood, x, 0.17, z);
  const a = mat(color), b = mat('#f6efe0');
  for (let i = 0; i < 4; i++) add(g, box(0.08, 0.012, 0.28), i % 2 ? b : a, -0.12 + i * 0.08, 0.35, 0.04, 0.3);
  ['#e0533f', '#f2c14e', '#7bb661'].forEach((c, i) => add(g, ico(0.035), mat(c), -0.08 + i * 0.08, 0.17, 0.07));
}

/** Pasar Klien: gedung pasar beratap susun, kios-kios warna-warni, lampu untai, dan balon udara tertambat. */
function market(mat, sun) {
  const g = new THREE.Group();
  const wall = mat('#f3ead6'), roof = mat('#c8553d');
  plaza(g, mat);
  add(g, box(0.72, 0.34, 0.4), wall, 0, 0.27, -0.16);
  add(g, prism(0.52, 0.2, 0.84), roof, 0, 0.44, -0.16, 0, Math.PI / 2);
  add(g, box(0.34, 0.12, 0.22), wall, 0, 0.62, -0.16);
  add(g, prism(0.34, 0.13, 0.46), roof, 0, 0.68, -0.16, 0, Math.PI / 2);
  add(g, box(0.15, 0.2, 0.012), mat('#3b2a20', '#ffb35c', 0.9, 0), 0, 0.2, 0.046);
  add(g, new THREE.PlaneGeometry(0.34, 0.106), signMaterial('PASAR', sun), 0, 0.37, 0.047);

  // Empat kios di depan, menghadap keluar.
  const colors = ['#4a8fd6', '#e0533f', '#5fae7a', '#f2a65a'];
  [-1.35, -0.55, 0.55, 1.35].forEach((a, i) => {
    const x = Math.sin(a) * 0.48, z = Math.cos(a) * 0.48 - 0.04;
    place(g, x, z, a, t => kiosk(t, mat, colors[i]));
  });

  // Lampu untai di antara dua tiang.
  const pole = mat('#4a5560');
  for (const x of [-0.36, 0.36]) add(g, cyl(0.012, 0.016, 0.5, 5), pole, x, 0.35, 0.56);
  const bulbs = ['#ffd15c', '#ff8fb1', '#8fe3ff', '#b6f28a'].map(c => mat('#fff1c4', c, 2.2, 0.1));
  for (let i = 0; i <= 8; i++) {
    const u = i / 8, x = -0.36 + u * 0.72;
    add(g, ico(0.022), bulbs[i % 4], x, 0.58 - 0.1 * Math.sin(u * Math.PI), 0.56);
  }

  // Balon udara tertambat, naik turun pelan.
  const balloon = new THREE.Group();
  balloon.position.set(-0.4, 1.1, -0.42);
  add(balloon, new THREE.SphereGeometry(0.2, 10, 8), mat('#f2a65a'), 0, 0, 0).scale.set(1, 1.15, 1);
  add(balloon, cyl(0.205, 0.205, 0.07, 10), mat('#e0533f'), 0, 0.02, 0);
  add(balloon, cone(0.13, 0.16, 10), mat('#d98a45'), 0, -0.25, 0, Math.PI);
  add(balloon, box(0.08, 0.06, 0.08), mat('#8a6446'), 0, -0.38, 0);
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) strut(balloon, mat('#5a3d2e'), [sx * 0.035, -0.35, sz * 0.035], [sx * 0.08, -0.25, sz * 0.08], 0.006);
  const rope = add(balloon, box(0.006, 1, 0.006), mat('#5a3d2e'), 0, -0.41, 0);
  g.add(balloon);

  return {
    group: g, top: 1.45,
    tick(t) {
      const y = 1.1 + 0.05 * Math.sin(t * 0.9);
      balloon.position.y = y;
      balloon.rotation.y = t * 0.15;
      const len = y - 0.41 - 0.1;
      rope.scale.y = len;
      rope.position.y = -0.41 - len / 2;
    },
  };
}

/** Balai Tim: pendopo joglo tempat tim berkumpul, dengan meja bundar, laptop, dan papan kanban. */
function pavilion(mat) {
  const g = new THREE.Group();
  const stone = mat('#b9b2a3'), wood = mat('#7a4e33'), roof = mat('#6e3b2a'), ridge = mat('#4a271c');
  const dark = mat('#2f3a44');
  plaza(g, mat);
  add(g, box(0.92, 0.1, 0.92), stone, 0, 0.15, 0);
  add(g, box(0.34, 0.05, 0.12), stone, 0, 0.125, 0.52);
  for (const x of [-0.14, 0.14]) for (const z of [-0.14, 0.14]) add(g, box(0.05, 0.62, 0.05), wood, x, 0.51, z);
  for (const x of [-0.38, 0.38]) for (const z of [-0.38, 0.38]) add(g, box(0.045, 0.46, 0.045), wood, x, 0.43, z);

  // Atap joglo: tritisan landai, lalu bagian tengah yang tinggi dan curam.
  add(g, frustum(0.54, 0.54, 0.3, 0.3, 0.12), roof, 0, 0.66, 0);
  add(g, frustum(0.3, 0.3, 0.13, 0.025, 0.36), roof, 0, 0.78, 0);
  add(g, box(0.28, 0.03, 0.04), ridge, 0, 1.15, 0);
  for (const x of [-0.15, 0.15]) add(g, cone(0.025, 0.08, 5), ridge, x, 1.2, 0);

  // Meja bundar, empat bangku, dan laptop menyala.
  const top = mat('#c8a06a');
  add(g, cyl(0.15, 0.15, 0.03, 14), top, 0, 0.37, 0);
  add(g, cyl(0.03, 0.04, 0.17, 6), top, 0, 0.28, 0);
  const screen = mat('#3b4652', '#8fe3ff', 1.4, 0.2);
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + i * Math.PI / 2;
    add(g, cyl(0.045, 0.05, 0.1, 8), wood, Math.sin(a) * 0.25, 0.25, Math.cos(a) * 0.25);
    place(g, Math.sin(a) * 0.08, Math.cos(a) * 0.08, a + Math.PI, t => {
      add(t, box(0.08, 0.006, 0.055), dark, 0, 0.39, 0);
      add(t, box(0.08, 0.055, 0.006), screen, 0, 0.42, -0.028, -0.2);
    });
  }

  // Papan kanban: satu kartu berpindah dari "dikerjakan" ke "selesai".
  const board = new THREE.Group();
  board.position.set(0.62, 0, 0.3);
  board.rotation.y = -0.6;
  for (const x of [-0.17, 0.17]) add(board, box(0.02, 0.5, 0.02), dark, x, 0.25, 0);
  add(board, box(0.4, 0.26, 0.02), mat('#f6f6f2'), 0, 0.42, 0);
  for (const x of [-0.065, 0.065]) add(board, box(0.006, 0.24, 0.006), dark, x, 0.42, 0.012);
  const notes = ['#ffd15c', '#ff8fb1', '#b6f28a', '#8fd3ff'].map(c => mat(c));
  [[-0.13, 0.48, 0], [-0.13, 0.42, 1], [-0.13, 0.36, 3], [0, 0.48, 2], [0.13, 0.48, 1], [0.13, 0.42, 2]]
    .forEach(([x, y, c]) => add(board, box(0.05, 0.04, 0.006), notes[c], x, y, 0.014));
  const card = live(add(board, box(0.05, 0.04, 0.006), notes[0], 0, 0.36, 0.016));
  g.add(board);

  // Lampu gantung di tengah pendopo.
  const lamp = new THREE.Group();
  lamp.position.set(0, 0.8, 0);
  add(lamp, box(0.006, 0.18, 0.006), dark, 0, -0.09, 0);
  add(lamp, ico(0.035), mat('#fff1c4', '#ffcf7a', 2.4, 0.1), 0, -0.2, 0);
  g.add(lamp);

  return {
    group: g, top: 1.25,
    tick(t) {
      lamp.rotation.z = 0.12 * Math.sin(t * 1.3);
      lamp.rotation.x = 0.08 * Math.sin(t * 0.9);
      const p = (t % 10) / 10, u = Math.min(Math.max((p - 0.3) / 0.4, 0), 1);
      card.position.set(-0.13 + 0.26 * u * u * (3 - 2 * u), 0.36 + 0.05 * Math.sin(u * Math.PI), 0.016 + 0.02 * Math.sin(u * Math.PI));
    },
  };
}

/** Hobi: konsol PS5 berdiri, panel putih melengkung mengapit inti hitam, lampu biru, dan stik yang melayang. */
function ps5(mat) {
  const g = new THREE.Group();
  const white = mat('#f4f5f7'), black = mat('#1d2027'), blue = mat('#4da3ff', '#4da3ff', 2.4, 0.5);
  plaza(g, mat);
  add(g, cyl(0.3, 0.34, 0.06, 16), black, 0, 0.13, 0);
  const H = 1.5, y0 = 0.16;
  add(g, box(0.2, H - 0.06, 0.46), black, 0, y0 + (H - 0.06) / 2, -0.01);

  // Panel samping: siluet sayap yang melebar ke atas, sedikit miring keluar.
  const wing = new THREE.Shape();
  wing.moveTo(-0.27, 0);
  wing.lineTo(0.21, 0);
  wing.lineTo(0.24, 0.55);
  wing.quadraticCurveTo(0.3, 1.2, 0.34, 1.46);
  wing.lineTo(0.24, 1.6);
  wing.quadraticCurveTo(0.02, 1.48, -0.22, 1.58);
  wing.lineTo(-0.35, 1.5);
  wing.quadraticCurveTo(-0.3, 1.0, -0.27, 0);
  const panel = new THREE.ExtrudeGeometry(wing, { depth: 0.045, bevelEnabled: false, curveSegments: 4 });
  panel.rotateY(-Math.PI / 2);         // bentuk: x -> z model, tebal ke arah -x
  panel.translate(0.0225, 0, 0);
  for (const s of [-1, 1]) {
    add(g, panel, white, s * 0.125, y0, 0, 0, 0, -s * 0.05);
    add(g, box(0.012, H - 0.24, 0.012), blue, s * 0.104, y0 + 0.08 + (H - 0.24) / 2, 0.222);
  }
  add(g, box(0.06, 0.012, 0.004), blue, 0, y0 + 1.2, 0.222);
  add(g, box(0.1, 0.012, 0.004), mat('#0d0f14'), 0, y0 + 0.9, 0.222);

  // Stik yang melayang dan berputar pelan di depan konsol.
  const pad = new THREE.Group();
  pad.position.set(0.52, 0.85, 0.34);
  add(pad, box(0.34, 0.07, 0.15), white, 0, 0, 0);
  for (const s of [-1, 1]) add(pad, cyl(0.045, 0.06, 0.2, 8), white, s * 0.14, -0.04, -0.1, -1.9, 0, s * 0.25);
  add(pad, box(0.14, 0.012, 0.09), black, 0, 0.04, -0.005);
  add(pad, box(0.15, 0.008, 0.012), blue, 0, 0.042, 0.045);
  for (const s of [-1, 1]) add(pad, cyl(0.022, 0.022, 0.03, 8), black, s * 0.06, 0.05, -0.05);
  for (const s of [-1, 1]) add(pad, ico(0.016), black, s * 0.13, 0.045, 0.02);
  g.add(pad);

  return {
    group: g, top: 1.82,
    tick(t) {
      pad.position.y = 0.85 + 0.05 * Math.sin(t * 1.3);
      pad.rotation.set(0.55, -0.5 + 0.45 * Math.sin(t * 0.6), 0.08 * Math.sin(t * 1.1));
    },
  };
}

// ---- Dekorasi kecil di sekitar bangunan utama, bertema sama dengan pulaunya. ----
// Tiap fungsi membangun satu benda di titik asal (alas di y = 0), dalam satuan model yang sama.

const pickOf = rng => list => list[Math.floor(rng() * list.length)];

const PROPS = {
  tree(g, mat, pick) {
    add(g, cyl(0.04, 0.06, 0.3, 6), mat('#6b4a3a'), 0, 0.15, 0);
    add(g, ico(0.26), mat(pick(['#4f9e47', '#5cae4f', '#3f8a3c'])), 0, 0.5, 0);
    add(g, ico(0.17), mat('#6dbb5a'), 0.1, 0.66, 0.05);
  },
  bush(g, mat) { add(g, ico(0.16), mat('#5aa84c'), 0, 0.1, 0).scale.set(1.4, 0.8, 1.1); },
  flowers(g, mat, pick) {
    add(g, ico(0.14), mat('#5aa84c'), 0, 0.07, 0).scale.set(1.5, 0.6, 1.2);
    const c = mat(pick(['#ff8fb1', '#ffd15c', '#ffffff', '#c792ff']));
    for (let i = 0; i < 5; i++) add(g, ico(0.04), c, Math.cos(i * 1.3) * 0.13, 0.14, Math.sin(i * 1.3) * 0.1);
  },
  lamp(g, mat) {
    add(g, cyl(0.02, 0.028, 0.6, 5), mat('#4a5560'), 0, 0.3, 0);
    add(g, ico(0.06), mat('#fff1c4', '#ffcf7a', 2.2, 0.1), 0, 0.63, 0);
  },
  column(g, mat) {
    const stone = mat('#e6dfcf');
    add(g, box(0.24, 0.08, 0.24), stone, 0, 0.04, 0);
    add(g, cyl(0.07, 0.08, 0.6, 8), stone, 0, 0.38, 0);
    add(g, box(0.2, 0.06, 0.2), stone, 0, 0.71, 0);
  },
  pine(g, mat) {
    add(g, cyl(0.035, 0.05, 0.24, 5), mat('#5a3d2e'), 0, 0.12, 0);
    const green = mat('#2f6b43');
    add(g, cone(0.26, 0.4, 7), green, 0, 0.38, 0);
    add(g, cone(0.2, 0.34, 7), green, 0, 0.6, 0);
    add(g, cone(0.13, 0.28, 7), mat('#3a7d4f'), 0, 0.8, 0);
  },
  maple(g, mat, pick) {
    add(g, cyl(0.035, 0.05, 0.32, 5), mat('#5a3d2e'), 0, 0.16, 0);
    add(g, ico(0.25), mat(pick(['#d9542f', '#e57b2e', '#c43d32'])), 0, 0.5, 0);
    add(g, ico(0.16), mat('#f09a3a'), -0.1, 0.62, 0.06);
  },
  bamboo(g, mat, pick, rng) {
    const stem = mat('#7bb661'), leaf = mat('#5c9a48');
    for (let i = 0; i < 5; i++) {
      const x = (rng() - 0.5) * 0.24, z = (rng() - 0.5) * 0.24, h = 0.6 + rng() * 0.4;
      add(g, cyl(0.016, 0.02, h, 5), stem, x, h / 2, z);
      add(g, ico(0.07), leaf, x, h, z).scale.set(1, 0.5, 1);
    }
  },
  torii(g, mat) {
    const red = mat('#d2402f');
    for (const x of [-0.2, 0.2]) add(g, cyl(0.03, 0.035, 0.56, 6), red, x, 0.28, 0);
    add(g, box(0.6, 0.05, 0.07), mat('#2a2a2e'), 0, 0.6, 0);
    add(g, box(0.5, 0.035, 0.05), red, 0, 0.48, 0);
  },
  rock(g, mat) { add(g, new THREE.DodecahedronGeometry(0.15, 0), mat('#9a9688'), 0, 0.05, 0).scale.set(1.2, 0.6, 1); },
  stoneLamp(g, mat) {
    const stone = mat('#b9b2a3');
    add(g, cyl(0.06, 0.07, 0.06, 6), stone, 0, 0.03, 0);
    add(g, cyl(0.025, 0.025, 0.18, 6), stone, 0, 0.15, 0);
    add(g, box(0.1, 0.08, 0.1), mat('#f5e6c0', '#ffc46b', 2, 0.15), 0, 0.28, 0);
    add(g, frustum(0.09, 0.09, 0.015, 0.015, 0.08), stone, 0, 0.32, 0);
  },
  sakuraTree(g, mat) {
    add(g, cyl(0.035, 0.055, 0.34, 6), mat('#6b4a3a'), 0, 0.17, 0);
    add(g, ico(0.24), mat('#f2afc4'), 0, 0.48, 0);
    add(g, ico(0.16), mat('#f9cdd9'), 0.13, 0.42, 0.05);
    add(g, ico(0.15), mat('#f9cdd9'), -0.12, 0.44, -0.05);
  },
  house(g, mat, pick, rng, roof) {
    add(g, box(0.4, 0.26, 0.32), mat(pick(['#f3ede0', '#efe2c8', '#e8eef2'])), 0, 0.13, 0);
    add(g, prism(0.46, 0.18, 0.38), mat(roof || pick(['#c8553d', '#4a6fa5', '#5c8a4f', '#8a5a3b'])), 0, 0.26, 0, 0, Math.PI / 2);
    add(g, box(0.1, 0.09, 0.012), mat('#5b6b7c', '#ffcf7a', 1.4, 0), 0.08, 0.15, 0.163);
    add(g, box(0.07, 0.14, 0.012), mat('#7a5a44'), -0.1, 0.07, 0.163);
  },
  townhouse(g, mat, pick, rng) { PROPS.house(g, mat, pick, rng, '#4b5563'); },
  dishHouse(g, mat, pick, rng) {
    PROPS.house(g, mat, pick, rng);
    add(g, cyl(0.07, 0.015, 0.03, 10), mat('#f2eee6'), 0.12, 0.36, -0.05, -0.8);
  },
  block(g, mat, pick, rng) {
    const h = 0.55 + rng() * 1.0, w = 0.28 + rng() * 0.08;
    add(g, box(w, h, w), mat(pick(['#9fb8cc', '#d9cdb8', '#c9d3dc', '#e3a87f', '#b7c7a8'])), 0, h / 2, 0);
    const strip = mat('#34495e', '#ffd38a', 1.4, 0);
    for (let y = 0.12; y < h - 0.06; y += 0.13) add(g, box(w + 0.01, 0.045, w + 0.01), strip, 0, y, 0);
    add(g, box(w * 0.6, 0.06, w * 0.6), mat('#e9eef3'), 0, h + 0.03, 0);
  },
  tank(g, mat) {
    const white = mat('#f2eee6');
    add(g, cyl(0.16, 0.16, 0.36, 12), white, 0, 0.18, 0);
    add(g, new THREE.SphereGeometry(0.16, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2), white, 0, 0.36, 0);
    add(g, cyl(0.162, 0.162, 0.05, 12), mat('#e0533f'), 0, 0.26, 0);
  },
  dish(g, mat) {
    add(g, cyl(0.03, 0.05, 0.3, 6), mat('#8d96a2'), 0, 0.15, 0);
    add(g, cyl(0.22, 0.04, 0.07, 14), mat('#f2eee6'), 0, 0.36, 0, -0.8);
    add(g, cyl(0.01, 0.01, 0.16, 4), mat('#5b6672'), 0, 0.42, 0.06, -0.8);
  },
  hangar(g, mat) {
    const shell = new THREE.CylinderGeometry(0.26, 0.26, 0.62, 12, 1, false, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2);
    add(g, shell, mat('#c9ced6'));
    add(g, box(0.26, 0.17, 0.012), mat('#3b4652', '#8fe3ff', 0.9, 0), 0, 0.085, 0.312);
  },
  minirocket(g, mat) {
    add(g, cyl(0.14, 0.16, 0.05, 10), mat('#8d96a2'), 0, 0.025, 0);
    add(g, cyl(0.06, 0.06, 0.36, 10), mat('#f5f2ea'), 0, 0.23, 0);
    add(g, cone(0.06, 0.15, 10), mat('#e0533f'), 0, 0.485, 0);
    for (let i = 0; i < 3; i++) { const a = i * 2.094; add(g, box(0.012, 0.1, 0.07), mat('#e0533f'), Math.sin(a) * 0.07, 0.1, Math.cos(a) * 0.07, 0, a); }
  },
  mast(g, mat) {
    const red = mat('#d6453a'), white = mat('#f2eee6');
    for (let i = 0; i < 4; i++) add(g, cyl(0.022 - i * 0.003, 0.026 - i * 0.003, 0.3, 4), i % 2 ? white : red, 0, 0.15 + i * 0.3, 0);
    for (const y of [0.4, 0.75]) add(g, box(0.16, 0.02, 0.02), mat('#8d96a2'), 0, y, 0);
    add(g, ico(0.035), mat('#ff5a4d', '#ff3b30', 3, 1), 0, 1.22, 0);
  },
  pole(g, mat) {
    add(g, cyl(0.02, 0.026, 0.8, 5), mat('#7a5a44'), 0, 0.4, 0);
    add(g, box(0.3, 0.03, 0.03), mat('#7a5a44'), 0, 0.72, 0);
    for (const x of [-0.12, 0.12]) add(g, cyl(0.012, 0.012, 0.04, 5), mat('#e8eef2'), x, 0.755, 0);
  },

  // Pencapaian, Pelabuhan, Pasar Klien, Balai Tim.
  flag(g, mat, pick) {
    add(g, cyl(0.012, 0.016, 0.7, 5), mat('#8d96a2'), 0, 0.35, 0);
    add(g, box(0.2, 0.12, 0.01), mat(pick(['#d6453a', '#f2c14e', '#4a6fa5', '#5fae7a'])), 0.1, 0.62, 0);
    add(g, ico(0.02), mat('#f2c14e'), 0, 0.71, 0);
  },
  container(g, mat, pick, rng) {
    const n = 1 + Math.floor(rng() * 3);
    for (let i = 0; i < n; i++) add(g, box(0.42, 0.16, 0.17), mat(pick(['#d6453a', '#2f6fb0', '#e0a030', '#3f8f5a', '#e9e4d8'])), (i % 2) * 0.03, 0.08 + i * 0.16, 0);
  },
  palm(g, mat) {
    const trunk = mat('#8a6446'), leaf = mat('#4f9e47');
    for (let i = 0; i < 3; i++) add(g, cyl(0.03, 0.04, 0.21, 5), trunk, i * 0.035, 0.1 + i * 0.19, 0, 0, 0, -0.18);
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3;
      add(g, box(0.34, 0.015, 0.08), leaf, 0.08 + Math.cos(a) * 0.15, 0.6, Math.sin(a) * 0.15, 0, -a, -0.35);
    }
    add(g, ico(0.035), mat('#6b4a3a'), 0.1, 0.57, 0.03);
  },
  crate(g, mat, pick) {
    const wood = mat('#a07850');
    add(g, box(0.18, 0.12, 0.18), wood, 0, 0.06, 0);
    add(g, box(0.16, 0.1, 0.16), wood, 0.2, 0.05, 0.04);
    const fruit = mat(pick(['#e0533f', '#f2c14e', '#7bb661', '#f2a65a']));
    for (let i = 0; i < 4; i++) add(g, ico(0.035), fruit, -0.04 + (i % 2) * 0.08, 0.14, -0.04 + (i >> 1) * 0.08);
  },
  stall(g, mat, pick) { kiosk(g, mat, pick(['#4a8fd6', '#e0533f', '#5fae7a', '#f2a65a', '#b8a0dc'])); },
  umbrella(g, mat, pick) {
    add(g, cyl(0.01, 0.012, 0.5, 5), mat('#4a5560'), 0, 0.25, 0);
    add(g, cone(0.26, 0.1, 8), mat(pick(['#e0533f', '#f2c14e', '#4a8fd6', '#5fae7a'])), 0, 0.53, 0);
    add(g, cyl(0.12, 0.12, 0.02, 10), mat('#f3ead6'), 0, 0.2, 0);
  },
  bench(g, mat) {
    const wood = mat('#8a5a3b'), iron = mat('#3b4652');
    add(g, box(0.36, 0.03, 0.11), wood, 0, 0.14, 0);
    add(g, box(0.36, 0.08, 0.02), wood, 0, 0.22, -0.05);
    for (const x of [-0.15, 0.15]) add(g, box(0.02, 0.14, 0.1), iron, x, 0.07, 0);
  },

  // Hobi: game di HP, konsol, dan PC; lari, badminton, gym; anime dan Jepang; memotret lanskap.
  pad(g, mat) {
    const white = mat('#f4f5f7'), black = mat('#1d2027');
    add(g, cyl(0.1, 0.12, 0.2, 8), mat('#2a2f3a'), 0, 0.1, 0);
    add(g, box(0.28, 0.06, 0.13), white, 0, 0.25, 0, 0.4);
    for (const s of [-1, 1]) add(g, cyl(0.04, 0.05, 0.16, 6), white, s * 0.12, 0.22, -0.07, -1.6, 0, s * 0.25);
    add(g, box(0.12, 0.01, 0.07), black, 0, 0.285, 0.01, 0.4);
    add(g, box(0.13, 0.008, 0.01), mat('#4da3ff', '#4da3ff', 2.4, 0.5), 0, 0.29, 0.05, 0.4);
  },
  pcDesk(g, mat) {
    const desk = mat('#3b4652'), black = mat('#1d2027');
    add(g, box(0.48, 0.03, 0.22), desk, 0, 0.26, 0);
    for (const x of [-0.22, 0.22]) add(g, box(0.02, 0.25, 0.2), desk, x, 0.125, 0);
    add(g, box(0.32, 0.19, 0.02), black, 0, 0.42, -0.06);
    add(g, box(0.29, 0.16, 0.005), mat('#2a3b5c', '#7cc8ff', 1.6, 0.4), 0, 0.42, -0.048);
    add(g, box(0.03, 0.08, 0.03), black, 0, 0.31, -0.07);
    add(g, box(0.2, 0.01, 0.07), black, -0.04, 0.28, 0.05);
    add(g, box(0.11, 0.24, 0.22), black, 0.32, 0.12, 0);
    add(g, box(0.004, 0.2, 0.004), mat('#ff4fd8', '#ff4fd8', 2.6, 0.6), 0.32, 0.12, 0.112);
    add(g, box(0.004, 0.2, 0.004), mat('#4dffe1', '#4dffe1', 2.6, 0.6), 0.375, 0.12, 0.112);
  },
  phone(g, mat) {
    add(g, box(0.16, 0.05, 0.12), mat('#2a2f3a'), 0, 0.025, 0);
    add(g, box(0.2, 0.38, 0.03), mat('#1d2027'), 0, 0.24, 0, -0.18);
    add(g, box(0.17, 0.32, 0.006), mat('#3a2a5c', '#ff9a5c', 1.6, 0.4), 0, 0.245, 0.016, -0.18);
    add(g, box(0.06, 0.012, 0.004), mat('#0d0f14'), 0, 0.41, 0.0, -0.18);
  },
  badminton(g, mat) {
    const post = mat('#e8eef2'), net = mat('#dfe6ea');
    for (const x of [-0.3, 0.3]) add(g, cyl(0.012, 0.014, 0.34, 5), post, x, 0.17, 0);
    add(g, box(0.6, 0.12, 0.006), net, 0, 0.26, 0);
    add(g, box(0.6, 0.02, 0.01), mat('#ffffff'), 0, 0.33, 0);
    add(g, box(0.62, 0.006, 0.5), mat('#5fa36a'), 0, 0.003, 0);
    add(g, cone(0.03, 0.06, 8), mat('#ffffff'), 0.1, 0.5, 0.1, Math.PI);
    add(g, ico(0.016), mat('#f2c14e'), 0.1, 0.465, 0.1);
    const frame = mat('#d6453a');
    add(g, new THREE.TorusGeometry(0.06, 0.008, 4, 12), frame, -0.15, 0.012, 0.17, Math.PI / 2);
    add(g, box(0.012, 0.012, 0.13), frame, -0.15, 0.012, 0.29);
  },
  weights(g, mat) {
    const iron = mat('#2f3a44'), plate = mat('#1d2027'), red = mat('#d6453a');
    for (const x of [-0.2, 0.2]) add(g, box(0.03, 0.34, 0.03), iron, x, 0.17, 0);
    add(g, cyl(0.012, 0.012, 0.62, 6), mat('#b8bec6'), 0, 0.3, 0.03, 0, 0, Math.PI / 2);
    for (const x of [-0.26, 0.26]) add(g, cyl(0.09, 0.09, 0.03, 10), plate, x, 0.3, 0.03, 0, 0, Math.PI / 2);
    for (const z of [0.16, 0.24]) {
      add(g, cyl(0.01, 0.01, 0.12, 5), iron, 0.05, 0.03, z, 0, 0, Math.PI / 2);
      for (const x of [0, 0.1]) add(g, cyl(0.03, 0.03, 0.02, 8), red, x, 0.03, z, 0, 0, Math.PI / 2);
    }
  },
  track(g, mat) {
    add(g, cyl(0.24, 0.24, 0.02, 16), mat('#5fae5a'), 0, 0.01, 0).scale.set(1.45, 1, 1);
    add(g, new THREE.TorusGeometry(0.28, 0.05, 3, 24), mat('#c8553d'), 0, 0.012, 0, Math.PI / 2).scale.set(1.4, 1, 0.25);
    add(g, new THREE.TorusGeometry(0.28, 0.006, 3, 24), mat('#ffffff'), 0, 0.03, 0, Math.PI / 2).scale.set(1.4, 1, 1);
    add(g, box(0.06, 0.12, 0.03), mat('#4da3ff'), 0.36, 0.06, 0);   // sepatu lari
  },
  tripod(g, mat) {
    const leg = mat('#3b4652'), black = mat('#1d2027');
    for (let i = 0; i < 3; i++) {
      const a = i * Math.PI * 2 / 3;
      strut(g, leg, [0, 0.42, 0], [Math.sin(a) * 0.13, 0, Math.cos(a) * 0.13], 0.014);
    }
    add(g, box(0.15, 0.1, 0.07), black, 0, 0.48, 0);
    add(g, box(0.05, 0.03, 0.04), black, -0.04, 0.545, 0);
    add(g, cyl(0.035, 0.04, 0.08, 10), black, 0, 0.48, 0.07, Math.PI / 2);
    add(g, cyl(0.026, 0.026, 0.004, 10), mat('#3b6f8a', '#8fe3ff', 1, 0.2), 0, 0.48, 0.112, Math.PI / 2);
  },
  lantern(g, mat) {
    const wood = mat('#3b2a20');
    add(g, cyl(0.012, 0.016, 0.5, 5), wood, 0, 0.25, 0);
    add(g, box(0.16, 0.015, 0.015), wood, 0.06, 0.48, 0);
    add(g, cyl(0.06, 0.06, 0.13, 8), mat('#e0533f', '#ff7a4d', 1.8, 0.15), 0.12, 0.37, 0);
    for (const y of [0.3, 0.44]) add(g, cyl(0.045, 0.045, 0.015, 8), wood, 0.12, y, 0);
  },
  redTower(g, mat) {
    const red = mat('#e0533f'), white = mat('#f2eee6');
    const w = [0.2, 0.15, 0.1, 0.065, 0.04];
    for (let i = 0; i < 4; i++) add(g, frustum(w[i], w[i], w[i + 1], w[i + 1], 0.22), i % 2 ? white : red, 0, i * 0.22, 0);
    add(g, box(0.17, 0.05, 0.17), white, 0, 0.36, 0);
    add(g, cyl(0.008, 0.012, 0.24, 4), red, 0, 1.0, 0);
  },
};

// Komposisi tiap tema: [nama benda, bobot].
const THEMES = {
  statue: [['tree', 6], ['bush', 3], ['flowers', 3], ['lamp', 2], ['column', 1]],
  office: [['block', 9], ['tree', 2], ['lamp', 1]],
  station: [['tank', 3], ['dish', 3], ['hangar', 2], ['minirocket', 2], ['lamp', 1]],
  dojo: [['pine', 4], ['maple', 4], ['bamboo', 3], ['rock', 2], ['stoneLamp', 2], ['torii', 1]],
  school: [['sakuraTree', 6], ['townhouse', 4], ['bush', 2]],
  radio: [['mast', 3], ['pole', 3], ['dishHouse', 3], ['tree', 2]],
  trophy: [['flag', 4], ['flowers', 3], ['column', 2], ['lamp', 2], ['bush', 2]],
  harbor: [['container', 5], ['palm', 3], ['hangar', 1], ['lamp', 2], ['crate', 1]],
  market: [['stall', 4], ['umbrella', 3], ['crate', 3], ['tree', 2], ['lamp', 1]],
  pavilion: [['tree', 3], ['bench', 3], ['flowers', 2], ['lamp', 2], ['bush', 2]],
  console: [['sakuraTree', 4], ['tripod', 3], ['pad', 2], ['pcDesk', 2], ['phone', 2], ['badminton', 2],
    ['weights', 2], ['track', 1], ['torii', 1], ['lantern', 2], ['redTower', 1]],
};
// Tema yang tiap bendanya wajib muncul minimal sekali (semua hobi harus terlihat), dan diperbesar supaya terbaca.
const EVERY = new Set(['console']);
const PROP_SCALE = { console: 1.4 };

function mulberry(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Sebar benda-benda tema di daratan pulau (bukan laut, bukan puncak gunung), dalam bingkai lokal `anchor`.
 * Hasilnya digabung per material jadi beberapa mesh saja.
 */
function decorate(region, anchor, mat, seed, clear = 0.8, landHeight = ipseusLand) {
  const theme = THEMES[region.theme || region.landmark];
  const decor = new THREE.Group();
  if (!theme) return decor;
  const rng = mulberry(seed), pick = pickOf(rng);
  const total = theme.reduce((s, [, w]) => s + w, 0);
  const choose = () => { let r = rng() * total; for (const [name, w] of theme) if ((r -= w) < 0) return name; return theme[0][0]; };
  const placed = [], up = new THREE.Vector3(), q = new THREE.Quaternion(), spin = new THREE.Quaternion();
  const m4 = new THREE.Matrix4(), base = new THREE.Vector3(0, 0.998, 0), one = new THREE.Vector3();
  const k = region.scale || 1, first = EVERY.has(region.theme || region.landmark) ? theme.map(([name]) => name) : [];
  // Mulai sedikit di luar kaki bangunan utama, sampai dekat pantai.
  const near = (clear * SIZE + 0.025) * k, reach = region.size * 0.85;
  for (let tries = 0; placed.length < Math.round(26 * k) && tries < 900; tries++) {
    const th = near + Math.sqrt(rng()) * (reach - near), ph = rng() * Math.PI * 2;
    up.set(Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph));
    const h = landHeight(up.clone().applyQuaternion(anchor.quaternion).toArray());
    if (h < 0.045 || h > 0.5) continue;
    if (placed.some(p => p.angleTo(up) < 0.038 * (PROP_SCALE[region.landmark] || 1))) continue;
    placed.push(up.clone());
    const item = new THREE.Group();
    PROPS[first[placed.length - 1] ?? choose()](item, mat, pick, rng);
    q.setFromUnitVectors(UP, up).multiply(spin.setFromAxisAngle(UP, rng() * Math.PI * 2));
    m4.compose(up.clone().multiplyScalar(0.998).sub(base), q, one.setScalar(SIZE * (region.minor ? k : 1) * (PROP_SCALE[region.landmark] || 1) * (0.33 + rng() * 0.11)));   // dekorasi tetap kecil walau bangunan utama besar
    for (const mesh of [...item.children]) {
      mesh.updateMatrix();
      mesh.matrix.premultiply(m4).decompose(mesh.position, mesh.quaternion, mesh.scale);
      decor.add(mesh);
    }
  }
  flatten(decor);
  // Pulau sudah bisa diklik lewat bola planet; dekorasi tidak perlu diperiksa satu per satu oleh raycaster.
  decor.traverse(o => { if (o.isMesh) o.raycast = () => {}; });
  return decor;
}

const BUILD = { statue, office, station, dojo, school, radio, trophy, harbor, market, pavilion, console: ps5 };
// Bangunan planet proyek ada di js/models.js, memakai alat bantu yang sama.
export const KIT = { add, live, strut, plaza, box, cyl, cone, ico, prism, frustum, signMaterial, glowMaterial, flatten, PROPS, SIGN_VERT, SIGN_FRAG };

/** Gabungkan mesh diam bermaterial sama jadi satu, supaya rangka menara tidak memakan ratusan draw call. */
function flatten(group) {
  const byMat = new Map();
  for (const m of group.children) {
    if (!m.isMesh || m.userData.live || !m.material.userData.toon) continue;
    if (!byMat.has(m.material)) byMat.set(m.material, []);
    byMat.get(m.material).push(m);
  }
  const v = new THREE.Vector3();
  for (const [material, meshes] of byMat) {
    if (meshes.length < 2) continue;
    let nv = 0, ni = 0;
    for (const m of meshes) {
      const p = m.geometry.attributes.position;
      nv += p.count;
      ni += m.geometry.index ? m.geometry.index.count : p.count;
    }
    const pos = new Float32Array(nv * 3), idx = new Uint32Array(ni);
    let ov = 0, oi = 0;
    for (const m of meshes) {
      m.updateMatrix();
      const p = m.geometry.attributes.position, ix = m.geometry.index;
      for (let i = 0; i < p.count; i++) v.fromBufferAttribute(p, i).applyMatrix4(m.matrix).toArray(pos, (ov + i) * 3);
      const n = ix ? ix.count : p.count;
      for (let i = 0; i < n; i++) idx[oi + i] = ov + (ix ? ix.getX(i) : i);
      ov += p.count; oi += n;
      group.remove(m);
      m.geometry.dispose();
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geometry.setIndex(new THREE.BufferAttribute(idx, 1));
    group.add(new THREE.Mesh(geometry, material));
  }
}

/**
 * Pembuat material kartun bersama: mat(warna, cahaya, kekuatan, cahayaSiang). Material yang sama dipakai ulang,
 * supaya flatten() bisa menggabungkan mesh-nya. `sun` = uniform { value: posisi matahari }.
 */
export function toonMaterials(sun) {
  const mats = new Map();
  return (color, glow = '#000000', strength = 0, glowDay = 0) => {
    const key = `${color}${glow}${strength}${glowDay}`;
    if (!mats.has(key)) {
      const material = new THREE.ShaderMaterial({
        uniforms: {
          uSun: sun, uColor: { value: new THREE.Color(color) },
          uGlow: { value: new THREE.Color(glow).multiplyScalar(strength) }, uGlowDay: { value: glowDay },
        },
        vertexShader: VERT, fragmentShader: FRAG,
      });
      material.userData.toon = true;
      mats.set(key, material);
    }
    return mats.get(key);
  };
}

/**
 * Semua bangunan dalam satu grup yang ikut berputar bersama planet.
 * items[i] = { region, anchor, holder, dir (lokal), top, tick, pop }
 */
/** Planet lain: `regions`, `routes`, dan `land` (fungsi tinggi permukaan dari makeLandHeight). */
export function createLandmarks(sunPosition, { regions = REGIONS, routes = ROUTES, land = ipseusLand } = {}) {
  const sun = { value: sunPosition };
  const mat = toonMaterials(sun);

  const group = new THREE.Group();
  const items = regions.map((region, index) => {
    const built = (BUILD[region.landmark] || MODELS[region.landmark])(mat, sun, region);
    flatten(built.group);
    const dir = new THREE.Vector3(...toDirection(region.lat, region.lon));
    const anchor = new THREE.Group();
    anchor.position.copy(dir).multiplyScalar(0.998);
    anchor.quaternion.setFromUnitVectors(UP, dir);
    const holder = new THREE.Group();
    holder.scale.setScalar(SIZE);
    // Hadapkan bagian depan ke selatan (arah datangnya kamera saat pulau dibuka), lalu putar sedikit sesuai yaw.
    const south = new THREE.Vector3(...toDirection(region.lat - 1, region.lon)).sub(dir)
      .applyQuaternion(anchor.quaternion.clone().invert());
    built.group.rotation.y = Math.atan2(south.x, south.z) + (region.yaw || 0);
    const k = region.scale || 1;       // pulau kecil: bangunannya ikut kecil
    built.group.scale.setScalar(k);
    holder.add(built.group);
    anchor.add(holder, decorate(region, anchor, mat, 7 + index * 9973, built.clear, land));
    group.add(anchor);
    const item = { region, anchor, holder, dir, top: built.top * SIZE * k, tick: built.tick || (() => {}), launch: built.launch, reset: built.reset, pop: 1 };
    anchor.traverse(o => { o.userData.item = item; });
    return item;
  });

  const traffic = createTraffic(mat, items, routes, land);
  group.add(traffic.group);

  const world = new THREE.Vector3();
  return {
    group, items,
    /** Ikut putaran planet dan jalankan animasi kecil tiap bangunan. */
    update(t, planet) {
      group.quaternion.copy(planet.quaternion);
      group.updateMatrixWorld(true);
      for (const item of items) {
        item.anchor.getWorldPosition(world).normalize();
        const night = 1 - THREE.MathUtils.smoothstep(planet.daylight(world), -0.08, 0.2);
        item.tick(t, night);
      }
      traffic.update(t);
    },
  };
}

// ---- Lalu lintas antarpulau (ROUTES di js/regions.js). Satuan model sama, bagian depan menghadap +z. ----

const VEHICLES = {
  ship(g, mat) {
    const hull = mat('#2f3e55'), white = mat('#f2eee6');
    add(g, box(0.3, 0.14, 0.9), hull, 0, 0.03, 0);
    add(g, cone(0.15, 0.24, 4), hull, 0, 0.03, 0.56, Math.PI / 2, Math.PI / 4).scale.set(1, 1, 0.45);
    add(g, box(0.31, 0.03, 0.92), mat('#d6453a'), 0, -0.02, 0);
    ['#d6453a', '#e0a030', '#2f6fb0', '#3f8f5a', '#e9e4d8', '#2f6fb0'].forEach((c, i) => {
      add(g, box(0.12, 0.1, 0.2), mat(c), i % 2 ? 0.07 : -0.07, 0.15, -0.05 + Math.floor(i / 2) * 0.21);
    });
    add(g, box(0.26, 0.22, 0.14), white, 0, 0.21, -0.34);
    add(g, box(0.262, 0.04, 0.02), mat('#5b7d96', '#ffe2a8', 1.6, 0), 0, 0.27, -0.265);
    add(g, cyl(0.035, 0.04, 0.12, 8), mat('#d6453a'), 0, 0.37, -0.38);
  },
  sail(g, mat) {
    add(g, box(0.18, 0.08, 0.5), mat('#8a5a3b'), 0, 0.02, 0);
    add(g, cone(0.09, 0.16, 4), mat('#8a5a3b'), 0, 0.02, 0.32, Math.PI / 2, Math.PI / 4).scale.set(1, 1, 0.5);
    add(g, cyl(0.01, 0.012, 0.6, 5), mat('#5a3d2e'), 0, 0.36, 0.02);
    add(g, prism(0.36, 0.5, 0.015), mat('#f6efe0'), 0, 0.1, -0.04, 0, Math.PI / 2);
    add(g, prism(0.16, 0.22, 0.016), mat('#f2a65a'), 0, 0.1, -0.04, 0, Math.PI / 2);
    add(g, box(0.06, 0.06, 0.06), mat('#e0a030'), 0, 0.09, -0.16);
  },
  plane(g, mat) {
    add(g, cone(0.3, 0.9, 3), mat('#f7f7f2'), 0, 0, 0, Math.PI / 2).scale.set(1, 1, 0.22);
  },
  drone(g, mat) {
    const dark = mat('#2a2f3a'), grey = mat('#c9ced6');
    add(g, box(0.26, 0.08, 0.3), dark, 0, 0, 0);
    for (const a of [Math.PI / 4, -Math.PI / 4]) add(g, box(0.72, 0.03, 0.04), dark, 0, 0.02, 0, 0, a);
    for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      add(g, cyl(0.13, 0.13, 0.01, 12), grey, x * 0.25, 0.06, z * 0.25);
      add(g, ico(0.022), mat('#ff5a4d', z > 0 ? '#ffffff' : '#ff3b30', 2.4, 0.4), x * 0.25, -0.02, z * 0.25);
    }
    add(g, box(0.1, 0.08, 0.1), dark, 0, -0.08, 0.1);
    add(g, cyl(0.03, 0.03, 0.03, 8), mat('#3b6f8a', '#8fe3ff', 1, 0.3), 0, -0.08, 0.16, Math.PI / 2);
  },
  spark(g) {
    add(g, new THREE.OctahedronGeometry(0.5, 0), glowMaterial('#ffd36b', 0.9)).renderOrder = 3;
    add(g, new THREE.OctahedronGeometry(0.25, 0), glowMaterial('#fff6d8', 1)).renderOrder = 3;
  },
};
// Ukuran tiap kendaraan (dikali SIZE), dan lengkung terbangnya (jari-jari planet).
const VEHICLE_SIZE = { ship: 0.3, sail: 0.26, plane: 0.2, drone: 0.24, spark: 0.11 };
const ARC = { plane: 0.05, drone: 0.035, spark: 0.08 };

/**
 * Kapal dan perahu berlayar bolak-balik di dua jalur (pergi di kanan, pulang di kiri) dan mengecil
 * sampai hilang saat jalurnya masuk ke daratan, seolah merapat di pantai. Benda terbang melengkung
 * dari puncak bangunan ke puncak bangunan; bintang emas hanya satu arah, dari kantor ke tugu piala.
 */
function createTraffic(mat, items, routes, landHeight) {
  const group = new THREE.Group();
  const byId = new Map(items.map(i => [i.region.id, i]));
  const movers = [];
  const LANE = 0.035, SAMPLES = 160;

  for (const route of routes) {
    const A = byId.get(route.from), B = byId.get(route.to);
    if (!A || !B) continue;
    const a = A.dir.clone(), b = B.dir.clone();
    const omega = a.angleTo(b), side = new THREE.Vector3().crossVectors(a, b).normalize();
    const sea = route.kind === 'ship' || route.kind === 'sail';
    const h0 = sea ? 0 : A.top * 1.15, h1 = sea ? 0 : B.top * 1.15, arc = ARC[route.kind] || 0;   // terbang dari atas puncak bangunan

    /** Titik lintasan pada u (0 = from, 1 = to), di jalur lane. */
    const at = (u, lane, out) => {
      out.copy(a).multiplyScalar(Math.sin((1 - u) * omega)).addScaledVector(b, Math.sin(u * omega))
        .addScaledVector(side, lane * Math.sin(Math.PI * u) * Math.sin(omega)).normalize();
      return out.multiplyScalar(sea ? 0.999 : 1 + h0 + (h1 - h0) * u + arc * Math.sin(Math.PI * u));
    };
    // Kedalaman laut di sepanjang kedua jalur, dihitung sekali.
    const depth = sea ? [LANE, -LANE].map(lane => Array.from({ length: SAMPLES + 1 }, (_, i) =>
      landHeight(at(i / SAMPLES, lane, new THREE.Vector3()).normalize().toArray()))) : null;
    // Bagian laut tiap jalur, dari pantai asal ke pantai tujuan: kapal hanya berlayar di situ.
    const span = depth && depth.map(row => {
      const wet = row.map(h => h < -0.012), i0 = wet.indexOf(true), i1 = wet.lastIndexOf(true);
      return i0 < 0 ? [0, 1] : [Math.max(i0 - 2, 0) / SAMPLES, Math.min(i1 + 2, SAMPLES) / SAMPLES];
    });

    for (let i = 0; i < route.n; i++) {
      const g = new THREE.Group();
      VEHICLES[route.kind](g, mat);
      g.traverse(o => { if (o.isMesh) o.raycast = () => {}; });
      group.add(g);
      movers.push({ g, route, at, depth, span, sea, offset: i / route.n, size: SIZE * VEHICLE_SIZE[route.kind] });
    }
  }

  const p = new THREE.Vector3(), next = new THREE.Vector3(), up = new THREE.Vector3(), fwd = new THREE.Vector3();
  const x = new THREE.Vector3(), m = new THREE.Matrix4();
  return {
    group,
    update(t) {
      for (const v of movers) {
        const phase = (t / v.route.period + v.offset) % 1;
        let u, lane, grow = 1, dirSign = 1;
        if (v.route.kind === 'spark') {
          u = phase;
          lane = 0.01 * Math.sin(v.offset * 9);
          grow = Math.sin(Math.PI * u) ** 0.6;
        } else {
          const q = phase * 2, going = q < 1;
          u = going ? q : 2 - q;
          if (v.route.kind === 'drone') u = u * u * (3 - 2 * u);    // diam sebentar di atas tiap bangunan
          lane = going ? LANE : -LANE;
          dirSign = going ? 1 : -1;
          if (v.sea) {
            const [s0, s1] = v.span[going ? 0 : 1];
            u = s0 + (s1 - s0) * u;
            const row = v.depth[going ? 0 : 1], f = u * SAMPLES, i0 = Math.floor(f), i1 = Math.min(i0 + 1, SAMPLES);
            const h = row[i0] + (row[i1] - row[i0]) * (f - i0);
            grow = Math.min(Math.max((-h - 0.012) / 0.03, 0), 1);
          }
        }
        v.g.visible = grow > 0.01;
        if (!v.g.visible) continue;
        v.at(u, lane, p);
        v.at(Math.min(Math.max(u + 0.004 * dirSign, 0), 1), lane, next);
        fwd.subVectors(next, p);
        if (fwd.lengthSq() < 1e-12) continue;
        fwd.normalize();
        up.copy(p).normalize();
        up.addScaledVector(fwd, -up.dot(fwd)).normalize();
        x.crossVectors(up, fwd);
        m.makeBasis(x, up, fwd);
        v.g.quaternion.setFromRotationMatrix(m);
        if (v.sea) up.copy(p).normalize().multiplyScalar(0.0015 * Math.sin(t * 2.2 + v.offset * 7));
        else up.set(0, 0, 0);
        v.g.position.copy(p).add(up);
        v.g.scale.setScalar(v.size * grow);
      }
    },
  };
}
