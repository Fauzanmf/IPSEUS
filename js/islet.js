// Planet mini berbentuk pulau melayang: separuh bawah bongkahan tanah dan batu, separuh atas kubah kaca
// berisi satu gedung. Dipakai planet proyek yang cukup satu bangunan (zanetc) sebagai pengganti bola Planet.
//
// Bentuknya meniru antarmuka Planet (js/planet.js) supaya Orbit, Islands, landmarks, dan perjalanan antarplanet
// tetap jalan: group, list, angle, quaternion, uniforms (sorotan), update(), turnAbout(), directionOf(),
// daylight(), regions(). Tambahannya:
//   hit(raycaster)   jarak ke badan pulau (rumput, batu, kubah), pengganti bola berjari-jari 1 saat memilih pulau
//   seat(landmarks)  memindahkan bangunan dari permukaan bola ke atas rumput: region.seat = [jarak, arah] dari
//                    tengah pulau (arah dalam radian, 0 = depan +z), region.yaw = putaran bangunan
// Satuannya sama dengan planet biasa (jari-jari planet = 1), jadi pulau ini memang tampil lebih kecil.
import * as THREE from 'three';
import { toonMaterials, KIT } from './landmarks.js';
import { toDirection } from './regions.js';

const GROUND = 0.08;          // tinggi rumput: titik pijak bangunan
const RIM = 0.92;             // jari-jari tepi pulau
const DOME = 0.62;            // jari-jari kubah kaca
const DEPTH = 1.0;            // dalamnya bongkahan di bawah rumput
const DAY_SECONDS = 150;      // satu putaran pulau pada porosnya
const TILT = 0.1;

/** Gerigi tepi yang sama untuk semua lapisan: hanya bergantung pada arah dan tinggi, jadi sambungannya pas. */
const wobble = (a, y) => 1 + 0.045 * Math.sin(3 * a + 1.7) + 0.03 * Math.sin(7 * a + y * 9) + 0.02 * Math.sin(13 * a - y * 5);

/** Lapisan tanah atau batu: tabung miring dari jari-jari rTop (di yTop) ke rBot (di yBot), tepinya bergerigi. */
function band(rTop, rBot, yTop, yBot, rows = 2, seg = 18) {
  const g = new THREE.CylinderGeometry(rTop, rBot, yTop - yBot, seg, rows, true);
  g.translate(0, (yTop + yBot) / 2, 0);
  const p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const k = wobble(Math.atan2(v.x, v.z), v.y);
    p.setXYZ(i, v.x * k, v.y, v.z * k);
  }
  return g;
}

/** Piringan rumput setinggi y; rough = 1 mengikuti gerigi tepi pulau, 0 bundar rapi. */
function disc(r, y, seg = 18, rough = 1) {
  const g = new THREE.CircleGeometry(r, seg);
  g.rotateX(-Math.PI / 2);
  g.translate(0, y, 0);
  const p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 1; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const k = 1 + (wobble(Math.atan2(v.x, v.z), GROUND) - 1) * rough;
    p.setXYZ(i, v.x * k, v.y, v.z * k);
  }
  return g;
}

function mulberry(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Kaca kubah: hampir bening di tengah, menebal di tepi (fresnel), rangka garis lintang dan bujur,
// kilau matahari bertepi tegas, dan dua garis pantulan miring ala kartun yang mengikuti arah pandang.
const GLASS_VERT = /* glsl */`
varying vec3 vW, vN, vP;
void main(){
  vP = position;
  vec4 w = modelMatrix*vec4(position, 1.0); vW = w.xyz;
  vN = normalize(mat3(modelMatrix)*normal);
  gl_Position = projectionMatrix*viewMatrix*w;
}
`;
const GLASS_FRAG = /* glsl */`
uniform vec3 uSun; uniform float uR, uK;
varying vec3 vW, vN, vP;
float grid(float x){ float w = fwidth(x)*1.2; float d = abs(fract(x + 0.5) - 0.5); return 1.0 - smoothstep(w*0.5, w*1.5, d); }
void main(){
  vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(cameraPosition - vW), L = normalize(uSun - vW), H = normalize(L + V);
  float day = smoothstep(-0.12, 0.25, dot(normalize(vW), L));
  float fres = pow(1.0 - abs(dot(N, V)), 3.0);
  vec3 p = vP/uR;
  float cap = smoothstep(0.86, 0.97, p.y);
  float frame = max(grid(atan(p.z, p.x)/6.2831853*14.0)*(1.0 - cap), grid(asin(clamp(p.y, 0.0, 1.0))/1.5707963*4.0));
  float spec = smoothstep(0.9993, 0.9997, dot(N, H));
  vec3 nv = normalize((viewMatrix*vec4(N, 0.0)).xyz);
  float d = nv.x*0.72 + nv.y*0.69;
  float streak = gl_FrontFacing ? (smoothstep(0.3, 0.32, d) - smoothstep(0.42, 0.44, d)) + 0.7*(smoothstep(0.5, 0.51, d) - smoothstep(0.55, 0.56, d)) : 0.0;
  float light = 0.3 + 0.85*day;
  vec3 c1 = vec3(0.68, 0.9, 1.0)*light + vec3(0.25, 0.6, 1.0)*0.12*(1.0 - day) + vec3(1.0, 0.62, 0.3)*uK*0.6;
  float a1 = 0.05 + 0.5*fres + uK*fres*0.35;
  vec3 c2 = vec3(0.9, 0.95, 1.0)*light; float a2 = 0.5*frame*(gl_FrontFacing ? 1.0 : 0.6);
  vec3 c3 = vec3(1.0, 0.98, 0.94); float a3 = clamp(spec*day + streak*0.32*light, 0.0, 1.0);
  float a = 1.0 - (1.0 - a1)*(1.0 - a2)*(1.0 - a3);
  vec3 col = (c1*a1 + c2*a2 + c3*a3)/max(a1 + a2 + a3, 1e-3);
  gl_FragColor = vec4(col, a);
}
`;

export class Islet {
  /** `regions` = bangunan pulau ini; `colors` menimpa warna bawaan (rumput, tepi, tanah, batu, jalan). */
  constructor(sun, { regions = [], colors = {} } = {}) {
    const c = { lawn: '#5fb84f', rim: '#b9b76a', dirt: '#7a4a2a', rock: '#6b5646', deep: '#4a3d36', path: '#eadfc8', ...colors };
    this.sun = sun;
    this.list = regions;
    this.group = new THREE.Group();
    this.body = new THREE.Group();          // ikut berputar bersama pulau
    this.group.add(this.body);
    this.angle = 0; this.cloudAngle = 0;
    this.quaternion = new THREE.Quaternion();
    this._tilt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), TILT);
    this._y = new THREE.Vector3(0, 1, 0);
    this._q = new THREE.Quaternion();
    this.extra = new THREE.Quaternion();
    this._e = new THREE.Quaternion();
    this._v = new THREE.Vector3();
    // Diisi oleh Islands: arah, ukuran, dan kekuatan sorotan. Di sini dipakai untuk pendar jingga di kaca.
    this.uniforms = {
      uTime: { value: 0 }, uFocus: { value: new THREE.Vector3(0, 1, 0) }, uFocusK: { value: 0 }, uFocusSize: { value: 1 },
    };
    const sunU = { value: sun };
    const mat = toonMaterials(sunU);
    const { add, flatten, PROPS, ico, cyl, box } = KIT;
    const rng = mulberry(62), pick = list => list[Math.floor(rng() * list.length)];
    const door = (regions.find(r => r.action)?.seat?.[1]) ?? 0.75;   // pintu kubah menghadap roket

    // ---- Bongkahan: rumput di atas, lalu tanah, batu, dan ujung batu gelap yang meruncing ----
    const land = new THREE.Group();
    add(land, disc(RIM, GROUND), mat(c.rim));
    add(land, disc(DOME + 0.01, GROUND + 0.002, 32, 0), mat(c.lawn));
    add(land, band(RIM, RIM * 0.96, GROUND, GROUND - 0.13), mat(c.dirt));
    add(land, band(RIM * 0.96, RIM * 0.66, GROUND - 0.13, GROUND - 0.48, 3), mat(c.rock));
    add(land, band(RIM * 0.66, 0.03, GROUND - 0.48, GROUND - DEPTH, 4, 14), mat(c.deep));
    // Batu yang menggantung di bawah pulau.
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * Math.PI * 2 + 0.4, r = 0.36 + rng() * 0.1, h = 0.16 + rng() * 0.16;
      add(land, new THREE.ConeGeometry(0.07 + rng() * 0.04, h, 5), mat(c.deep), Math.sin(a) * r, GROUND - 0.5 - h / 2, Math.cos(a) * r, Math.PI, rng() * 3);
    }
    // Rumput yang menjuntai dari tepi.
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * Math.PI * 2 + rng() * 0.3, r = RIM * wobble(a, GROUND) - 0.01, h = 0.05 + rng() * 0.07;
      add(land, new THREE.ConeGeometry(0.018, h, 4), mat(c.lawn), Math.sin(a) * r, GROUND - 0.012 - h / 2, Math.cos(a) * r, Math.PI);
    }
    flatten(land);
    this.solid = land.children.filter(o => o.isMesh);   // badan pulau yang bisa diklik (ditambah kaca kubah di bawah)
    this.body.add(land);

    // ---- Taman di dalam kubah: batu pijakan, pohon, semak, bunga, lampu, kolam, bangku ----
    const garden = new THREE.Group();
    const at = (fill, x, z, k = 0.2, ry = rng() * Math.PI * 2) => {
      const t = new THREE.Group();
      fill(t, mat, pick, rng);
      t.position.set(x, GROUND, z);
      t.rotation.y = ry;
      t.scale.setScalar(k);
      t.updateMatrix();
      for (const m of [...t.children]) { m.applyMatrix4(t.matrix); garden.add(m); }
    };
    // Batu pijakan dari depan gedung, berbelok ke pintu kubah, lalu keluar ke landasan roket.
    const stone = mat(c.path);
    for (let i = 0; i < 9; i++) {
      const u = i / 8, r = 0.2 + u * 0.5, a = door * Math.min(1, 0.25 + u * 1.1);
      add(garden, cyl(0.028, 0.03, 0.012, 7), stone, Math.sin(a) * r, GROUND + 0.006, Math.cos(a) * r);
    }
    const inside = [
      ['tree', -0.38, 0.14, 0.24], ['tree', -0.28, -0.34, 0.22], ['tree', 0.34, -0.3, 0.24], ['tree', -0.46, -0.1, 0.18],
      ['bush', 0.16, 0.38, 0.22], ['bush', -0.18, 0.42, 0.2], ['bush', 0.44, 0.08, 0.2], ['bush', 0.05, -0.46, 0.22],
      ['flowers', -0.08, 0.3, 0.2], ['flowers', 0.28, 0.42, 0.18], ['flowers', -0.42, 0.3, 0.2], ['flowers', 0.46, -0.12, 0.18],
      ['lamp', 0.14, 0.24, 0.26], ['lamp', 0.42, 0.34, 0.26], ['bench', -0.3, 0.28, 0.3, -0.6], ['pine', 0.2, -0.48, 0.2],
    ];
    for (const [name, x, z, k, ry] of inside) at(PROPS[name], x, z, k, ry);
    // Kolam kecil di belakang kiri, berbingkai batu.
    add(garden, cyl(0.11, 0.11, 0.008, 14), mat('#5cc6e8', '#8fe3ff', 0.35, 0.05), -0.12, GROUND + 0.006, -0.3).scale.set(1.3, 1, 0.9);
    add(garden, cyl(0.125, 0.125, 0.006, 14), mat('#d8ccb3'), -0.12, GROUND + 0.003, -0.3).scale.set(1.3, 1, 0.9);
    // Di luar kubah: batu, cemara, dan semak di tepi pulau yang kering. Jalur ke roket dibiarkan lapang.
    for (let i = 0; i < 14; i++) {
      const a = rng() * Math.PI * 2;
      if (Math.abs(Math.atan2(Math.sin(a - door), Math.cos(a - door))) < 0.5) continue;
      const r = DOME + 0.07 + rng() * (RIM - DOME - 0.13);
      if (rng() < 0.45) add(garden, ico(0.03 + rng() * 0.025), mat(pick(['#9b9186', '#857a70', '#b2a898'])), Math.sin(a) * r, GROUND + 0.01, Math.cos(a) * r);
      else at(PROPS[pick(['pine', 'bush', 'flowers'])], Math.sin(a) * r, Math.cos(a) * r, 0.17 + rng() * 0.05);
    }
    flatten(garden);
    garden.traverse(o => { if (o.isMesh) o.raycast = () => {}; });
    this.body.add(garden);

    // ---- Kubah kaca: cincin dasar logam, pintu berbingkai, lalu kaca sisi belakang dan sisi depan ----
    const frame = new THREE.Group();
    const metal = mat('#c7d1da');
    add(frame, new THREE.TorusGeometry(DOME, 0.014, 6, 64), metal, 0, GROUND + 0.006, 0, Math.PI / 2);
    const gate = new THREE.Group();
    gate.position.set(Math.sin(door) * DOME, GROUND, Math.cos(door) * DOME);
    gate.rotation.y = door;
    add(gate, box(0.016, 0.14, 0.03), metal, -0.05, 0.07, 0);
    add(gate, box(0.016, 0.14, 0.03), metal, 0.05, 0.07, 0);
    add(gate, box(0.12, 0.018, 0.03), metal, 0, 0.145, 0);
    add(gate, box(0.084, 0.13, 0.006), mat('#9fd6ee', '#bfefff', 0.25, 0.05), 0, 0.068, 0);
    gate.updateMatrix();
    for (const m of [...gate.children]) { m.applyMatrix4(gate.matrix); frame.add(m); }
    flatten(frame);
    frame.traverse(o => { if (o.isMesh) o.raycast = () => {}; });
    this.body.add(frame);

    this.glass = { uSun: sunU, uR: { value: DOME }, uK: { value: 0 } };
    const half = new THREE.SphereGeometry(DOME, 56, 20, 0, Math.PI * 2, 0, Math.PI / 2);
    for (const [side, order] of [[THREE.BackSide, 4], [THREE.FrontSide, 5]]) {
      const m = new THREE.Mesh(half, new THREE.ShaderMaterial({
        uniforms: this.glass, vertexShader: GLASS_VERT, fragmentShader: GLASS_FRAG,
        transparent: true, depthWrite: false, side,
      }));
      m.position.y = GROUND;
      m.renderOrder = order;
      this.body.add(m);
      if (side === THREE.FrontSide) this.solid.push(m);
    }

    // ---- Bongkah kecil yang ikut melayang di sekeliling pulau ----
    this.debris = [];
    for (let i = 0; i < 7; i++) {
      const chunk = new THREE.Group();
      const s = 0.035 + rng() * 0.035;
      add(chunk, new THREE.ConeGeometry(s, s * 2.2, 5), mat(c.rock), 0, -s * 1.1, 0, Math.PI);
      add(chunk, cyl(s, s * 0.95, s * 0.4, 5), mat(c.dirt), 0, 0, 0);
      add(chunk, cyl(s * 1.02, s * 1.02, s * 0.18, 5), mat(c.rim), 0, s * 0.25, 0);
      if (rng() < 0.4) add(chunk, ico(s * 0.7), mat(c.lawn), 0, s * 0.8, 0);
      chunk.traverse(o => { if (o.isMesh) o.raycast = () => {}; });
      chunk.userData.float = {
        a: i / 7 * Math.PI * 2 + rng() * 0.5, r: RIM + 0.12 + rng() * 0.22, y: GROUND - 0.2 - rng() * 0.55,
        phase: rng() * 6, speed: 0.04 + rng() * 0.05,
      };
      this.body.add(chunk);
      this.debris.push(chunk);
    }
    this.update(0);
  }

  /** turning = false: pulau berhenti berputar (panel info terbuka); bongkah kecil tetap melayang. */
  update(dt, turning = true) {
    const t = (this.uniforms.uTime.value += dt);
    if (turning) this.angle += dt * Math.PI * 2 / DAY_SECONDS;
    this._q.setFromAxisAngle(this._y, this.angle).premultiply(this._tilt).premultiply(this.extra);
    this.quaternion.copy(this._q);
    this.body.quaternion.copy(this._q);
    for (const d of this.debris) {
      const u = d.userData.float, a = u.a + t * u.speed;
      d.position.set(Math.sin(a) * u.r, u.y + Math.sin(t * 0.9 + u.phase) * 0.025, Math.cos(a) * u.r);
      d.rotation.y = t * 0.3 + u.phase;
    }
    // Gedung disorot (kursor lewat atau panel terbuka): kaca kubah berpendar jingga di tepinya.
    this.glass.uK.value = this.uniforms.uFocusK.value;
  }

  turnAbout(axis, angle) {
    this.extra.premultiply(this._e.setFromAxisAngle(axis, angle)).normalize();
  }

  directionOf(lat, lon) {
    return new THREE.Vector3(...toDirection(lat, lon)).applyQuaternion(this.quaternion);
  }

  daylight(direction) {
    return direction.dot(this._v.copy(this.sun).sub(direction).normalize());
  }

  regions() {
    return this.list.map(r => {
      const direction = this.directionOf(r.lat, r.lon), daylight = this.daylight(direction);
      return { ...r, direction, daylight, side: daylight >= 0 ? 'day' : 'night' };
    });
  }

  /** Jarak sinar ke badan pulau (rumput, tanah, batu, atau kaca kubah); Infinity kalau meleset. */
  hit(raycaster) {
    this.group.updateMatrixWorld(true);
    return raycaster.intersectObjects(this.solid, false)[0]?.distance ?? Infinity;
  }

  /** Pindahkan bangunan dari permukaan bola (createLandmarks) ke atas rumput pulau ini. */
  seat(landmarks) {
    for (const item of landmarks.items) {
      const [r, a] = item.region.seat || [0, 0];
      item.anchor.position.set(Math.sin(a) * r, GROUND, Math.cos(a) * r);
      item.anchor.quaternion.identity();
      item.dir.copy(item.anchor.position).normalize();
      item.holder.children[0].rotation.y = item.region.yaw || 0;
    }
    landmarks.group.updateMatrixWorld(true);
  }
}
