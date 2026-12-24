// Bangunan penanda planet proyek (zanetc, Mitra62, Kantor Digital) dan roket besar untuk pulang ke Ipseus.
// Gaya dan satuannya sama dengan js/landmarks.js: low-poly dari bentuk dasar, bagian depan menghadap +z,
// tinggi kira-kira 1.2 sampai 3 satuan. KIT dibaca di dalam fungsi (impor melingkar dengan landmarks.js).
import * as THREE from 'three';
import { KIT } from './landmarks.js';

/** Tekstur kanvas untuk papan bertulisan bebas. draw(ctx, w, h) melukis isinya. */
function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function screenMaterial(sun, map) {
  return new THREE.ShaderMaterial({ uniforms: { uSun: sun, uMap: { value: map } }, vertexShader: KIT.SIGN_VERT, fragmentShader: KIT.SIGN_FRAG });
}

const BOLD = size => `900 ${size}px "Arial Black", "Helvetica Neue", Arial, sans-serif`;

/** Mitra62: menara kantor pusat dengan kubus logo 62 merah yang berputar di puncaknya. */
function hq62(mat, sun) {
  const { add, live, plaza, box, cyl, ico } = KIT;
  const g = new THREE.Group();
  const red = mat('#d33a35'), white = mat('#f4f1ec'), glass = mat('#41607a', '#ffd9a0', 1.3, 0.05);
  plaza(g, mat);
  // Podium bertingkat dan menara bergaris merah.
  add(g, box(0.92, 0.22, 0.8), white, 0, 0.21, 0);
  add(g, box(0.93, 0.05, 0.81), red, 0, 0.33, 0);
  add(g, box(0.5, 0.12, 0.012), glass, 0, 0.2, 0.401);
  add(g, box(0.58, 1.3, 0.5), white, -0.05, 1.0, -0.02);
  for (let y = 0.48; y < 1.6; y += 0.16) add(g, box(0.592, 0.07, 0.512), glass, -0.05, y, -0.02);
  add(g, box(0.16, 1.5, 0.52), red, 0.3, 1.1, -0.02);
  add(g, box(0.64, 0.06, 0.56), red, -0.05, 1.68, -0.02);
  add(g, cyl(0.03, 0.04, 0.22, 6), mat('#5d6773'), -0.05, 1.82, -0.02);

  // Kubus logo: tiap sisi bergambar logo 62 putih di atas merah.
  const logo = canvasTexture(256, 256, (x, w, h) => {
    x.fillStyle = '#d33a35'; x.fillRect(0, 0, w, h);
    x.strokeStyle = '#ffffff'; x.lineWidth = 10; x.strokeRect(14, 14, w - 28, h - 28);
    x.fillStyle = '#ffffff'; x.font = BOLD(130); x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText('62', w / 2, h / 2 + 8);
  });
  const cube = live(new THREE.Mesh(box(0.42, 0.42, 0.42), screenMaterial(sun, logo)));
  cube.position.set(-0.05, 2.18, -0.02);
  g.add(cube);
  const halo = live(add(g, new THREE.TorusGeometry(0.36, 0.014, 6, 32), KIT.glowMaterial('#ff6b5a', 0.8), -0.05, 2.18, -0.02, Math.PI / 2));
  halo.renderOrder = 3;
  const blink = live(add(g, ico(0.03), mat('#ff5a4d', '#ff3b30', 3, 1), 0.3, 1.9, -0.02));
  return {
    group: g, top: 2.5,
    tick(t) {
      cube.rotation.y = t * 0.6;
      cube.position.y = 2.18 + 0.04 * Math.sin(t * 1.4);
      halo.scale.setScalar(1 + 0.06 * Math.sin(t * 2.2));
      blink.visible = t % 1.4 < 0.5;
    },
  };
}

/** API: pusat data dengan deretan rak server berlampu kedip dan kipas pendingin di atap. */
function datacenter(mat) {
  const { add, live, plaza, box, cyl } = KIT;
  const g = new THREE.Group();
  const wall = mat('#e7ebef'), dark = mat('#1d2633'), trim = mat('#d33a35');
  plaza(g, mat);
  add(g, box(1.0, 0.62, 0.78), wall, 0, 0.41, 0);
  add(g, box(1.02, 0.05, 0.8), trim, 0, 0.74, 0);
  // Dinding depan terbuka: rak-rak server terlihat dari luar.
  add(g, box(0.86, 0.5, 0.012), dark, 0, 0.42, 0.392);
  const leds = [];
  const LED = ['#3bff8a', '#5fd0ff', '#ffcf5a'];
  for (let i = 0; i < 6; i++) {
    const x = -0.36 + i * 0.144;
    add(g, box(0.11, 0.44, 0.03), mat('#2b3646'), x, 0.42, 0.405);
    for (let r = 0; r < 5; r++) {
      const c = LED[(i + r) % 3];
      leds.push({ m: live(add(g, box(0.07, 0.022, 0.01), mat(c, c, 2.4, 0.7), x, 0.26 + r * 0.08, 0.423)), seed: i * 7 + r * 3 });
    }
  }
  // Unit pendingin dengan kipas yang berputar.
  const fans = [];
  for (const x of [-0.28, 0.08]) {
    add(g, box(0.3, 0.14, 0.3), mat('#b8c1cb'), x, 0.84, -0.12);
    fans.push(live(add(g, box(0.24, 0.012, 0.04), mat('#4b5663'), x, 0.92, -0.12)));
  }
  add(g, cyl(0.05, 0.05, 0.5, 8), mat('#9aa4af'), 0.38, 0.99, -0.2);
  // Antena data: tempat aplikasi member dan admin tersambung.
  add(g, cyl(0.012, 0.012, 0.6, 5), mat('#5d6773'), 0.38, 1.3, 0.2);
  const tip = live(add(g, KIT.ico(0.035), mat('#5fd0ff', '#5fd0ff', 3, 1), 0.38, 1.62, 0.2));
  return {
    group: g, top: 1.7,
    tick(t) {
      for (const l of leds) l.m.visible = Math.sin(t * (3 + (l.seed % 5)) + l.seed) > -0.3;
      fans.forEach((f, i) => { f.rotation.y = t * (9 + i * 2); });
      tip.visible = t % 1 < 0.6;
    },
  };
}

/** Kantor Digital: studio film beratap lengkung, papan klap di atas pintu, kamera, dan lampu sorot yang menyapu. */
function studio(mat) {
  const { add, live, plaza, box, cyl, cone } = KIT;
  const g = new THREE.Group();
  const wall = mat('#f1ece2'), roof = mat('#6c5ce7'), black = mat('#1e2230'), white = mat('#f6f6f6');
  plaza(g, mat);
  add(g, box(1.0, 0.56, 0.74), wall, 0, 0.38, 0);
  // Atap lengkung (setengah silinder) ala hanggar studio, memanjang ke arah x.
  const arch = add(g, new THREE.CylinderGeometry(0.37, 0.37, 1.04, 14, 1, false, -Math.PI / 2, Math.PI), roof, 0, 0.66, 0);
  arch.rotation.z = Math.PI / 2;
  add(g, box(0.36, 0.34, 0.012), mat('#2a3142', '#ffcf7a', 1.2, 0.05), 0, 0.27, 0.372);
  // Papan klap: badan hitam bergaris putih dan lengan yang menepuk.
  const clap = new THREE.Group();
  clap.position.set(0, 1.22, 0.12);
  add(clap, box(0.62, 0.36, 0.05), black, 0, 0, 0);
  for (let i = 0; i < 5; i++) add(clap, box(0.06, 0.37, 0.055), white, -0.24 + i * 0.12, 0, 0, 0, 0, 0.5);
  add(clap, cyl(0.02, 0.02, 0.22, 5), mat('#4b5563'), 0, -0.27, -0.02);
  const arm = live(new THREE.Group());
  arm.position.set(-0.31, 0.2, 0);
  add(arm, box(0.64, 0.08, 0.05), black, 0.32, 0.04, 0);
  for (let i = 0; i < 5; i++) add(arm, box(0.05, 0.085, 0.055), white, 0.08 + i * 0.12, 0.04, 0, 0, 0, -0.5);
  clap.add(arm);
  g.add(clap);
  // Kamera di tripod menghadap pintu.
  const cam = new THREE.Group();
  cam.position.set(0.52, 0, 0.5);
  for (let i = 0; i < 3; i++) {
    const a = i / 3 * Math.PI * 2;
    KIT.strut(cam, mat('#3a3f4b'), [Math.sin(a) * 0.12, 0.1, Math.cos(a) * 0.12], [0, 0.46, 0], 0.02);
  }
  add(cam, box(0.16, 0.14, 0.26), black, 0, 0.54, 0);
  add(cam, cyl(0.05, 0.06, 0.1, 10), mat('#2f6fb0', '#8fe3ff', 0.8, 0.2), 0, 0.54, 0.17, Math.PI / 2);
  for (const z of [-0.06, 0.08]) add(cam, cyl(0.07, 0.07, 0.03, 12), black, 0, 0.66, z, 0, 0, Math.PI / 2);
  cam.rotation.y = -2.4;
  g.add(cam);
  // Dua lampu sorot di atap.
  const lights = [-0.36, 0.36].map(x => {
    const s = live(new THREE.Group());
    s.position.set(x, 1.0, -0.15);
    add(s, cone(0.06, 0.14, 8), mat('#4b5563'), 0, 0, 0, Math.PI);
    const beam = add(s, new THREE.ConeGeometry(0.13, 0.7, 12, 1, true), KIT.glowMaterial('#ffe9a8', 0.18), 0, 0.42, 0, Math.PI);
    beam.renderOrder = 3;
    g.add(s);
    return { s, beam };
  });
  return {
    group: g, top: 1.5,
    tick(t, night) {
      const p = t % 3.2;
      arm.rotation.z = p < 2.6 ? 0.45 * Math.min(p / 0.6, 1) : Math.max(0, 0.45 * (1 - (p - 2.6) / 0.08));
      lights.forEach(({ s, beam }, i) => {
        s.rotation.set(0.35 * Math.sin(t * 0.7 + i * 2), 0, 0.5 * Math.sin(t * 0.9 + i));
        beam.material.uniforms.uK.value = 0.08 + 0.22 * night;
      });
    },
  };
}

/** Kantor Digital: papan reklame raksasa yang menayangkan jumlah penonton sungguhan (region.screen). */
function billboard(mat, sun, region) {
  const { add, live, plaza, box, cyl } = KIT;
  const g = new THREE.Group();
  const steel = mat('#4b5563'), frame = mat('#1b2232');
  plaza(g, mat);
  for (const x of [-0.42, 0.42]) add(g, cyl(0.05, 0.06, 1.3, 8), steel, x, 0.75, -0.05);
  add(g, box(1.24, 0.06, 0.08), steel, 0, 1.0, -0.05);
  add(g, box(1.36, 0.82, 0.1), frame, 0, 1.72, -0.05);
  const [big, small, tag] = region?.screen || ['—', 'PENONTON', ''];
  const map = canvasTexture(640, 384, (x, w, h) => {
    const grd = x.createLinearGradient(0, 0, w, h);
    grd.addColorStop(0, '#120c33'); grd.addColorStop(1, '#0a2a3a');
    x.fillStyle = grd; x.fillRect(0, 0, w, h);
    x.strokeStyle = '#ffb627'; x.lineWidth = 8; x.strokeRect(10, 10, w - 20, h - 20);
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillStyle = '#7ff3e1'; x.font = '700 40px "Arial", sans-serif';
    if ('letterSpacing' in x) x.letterSpacing = '6px';
    x.fillText(small, w / 2, 70);
    x.fillStyle = '#ffd36b'; x.font = BOLD(150);
    const m = x.measureText(big).width;
    if (m > w - 60) x.font = BOLD(150 * (w - 60) / m);
    x.fillText(big, w / 2, h / 2 + 18);
    x.fillStyle = '#c7d2fe'; x.font = '600 34px "Arial", sans-serif';
    x.fillText(tag, w / 2, h - 58);
  });
  add(g, new THREE.PlaneGeometry(1.26, 0.74), screenMaterial(sun, map), 0, 1.72, 0.002);
  // Deretan lampu kecil di bingkai yang menyala bergantian.
  const bulbs = [];
  for (let i = 0; i < 12; i++) bulbs.push(live(add(g, KIT.ico(0.022), mat('#ffd36b', '#ffb627', 2.6, 0.6), -0.6 + i * 0.109, 2.16, 0.0)));
  // Grafik batang kecil yang naik turun di depan tiang.
  const H = [0.3, 0.45, 0.62, 0.86];
  const bars = H.map((h, i) => live(add(g, box(0.09, 1, 0.09), mat(['#6c5ce7', '#3ef0d8', '#ffb627', '#ff6b9a'][i]), -0.2 + i * 0.13, 0.1, 0.42)));
  return {
    group: g, top: 2.2,
    tick(t) {
      bulbs.forEach((b, i) => { b.visible = (Math.floor(t * 4) + i) % 3 !== 0; });
      bars.forEach((b, i) => {
        const h = H[i] * (0.85 + 0.15 * Math.sin(t * 1.6 + i));
        b.scale.y = h; b.position.y = 0.1 + h / 2;
      });
    },
  };
}

/**
 * Roket besar di tepi pulau: tombol pulang ke planet Ipseus. Diam dengan uap tipis dan cincin suar
 * yang berdenyut; launch() menyalakan mesin dan roket meluncur.
 */
function bigrocket(mat, sun, region) {
  const { add, live, strut, box, cyl, cone, ico } = KIT;
  const g = new THREE.Group();
  const white = mat('#f5f2ea'), accent = mat(region?.accent || '#e0533f'), steel = mat('#5b6672'), dark = mat('#2a3140');
  const glass = mat('#3b6f8a', '#8fe3ff', 1.6, 0.4);
  // Landasan beton dan cincin lampu landasan.
  add(g, cyl(0.7, 0.78, 0.12, 16), mat('#9aa3ad'), 0, 0.06, 0);
  add(g, cyl(0.5, 0.5, 0.04, 16), mat('#d9d4c7'), 0, 0.14, 0);
  const pads = [];
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * Math.PI * 2;
    pads.push(live(add(g, ico(0.03), mat('#ffd36b', '#ffb627', 2.6, 0.5), Math.sin(a) * 0.62, 0.14, Math.cos(a) * 0.62)));
  }
  // Menara servis berangka di belakang roket.
  const gx = -0.42, gz = -0.12, gw = 0.08, gh = 2.4;
  const corners = [[1, 1], [1, -1], [-1, -1], [-1, 1]];
  corners.forEach(([sx, sz], c) => {
    const [tx, tz] = corners[(c + 1) % 4];
    strut(g, accent, [gx + sx * gw, 0.12, gz + sz * gw], [gx + sx * gw, gh, gz + sz * gw], 0.03);
    for (let y = 0.12; y < gh - 0.2; y += 0.3) {
      strut(g, accent, [gx + sx * gw, y + 0.3, gz + sz * gw], [gx + tx * gw, y + 0.3, gz + tz * gw], 0.016);
      strut(g, accent, [gx + sx * gw, y, gz + sz * gw], [gx + tx * gw, y + 0.3, gz + tz * gw], 0.012);
    }
  });
  // Lengan penyangga: berayun menjauh saat peluncuran.
  const arms = [1.4, 2.05].map(y => {
    const a = live(new THREE.Group());
    a.position.set(gx + gw, y, gz);
    add(a, box(0.26, 0.04, 0.05), steel, 0.13, 0, 0);
    g.add(a);
    return a;
  });

  const ship = live(new THREE.Group());
  ship.position.set(0.04, 0.16, -0.06);
  add(ship, cyl(0.1, 0.14, 0.14, 12), dark, 0, 0.07, 0);
  add(ship, cyl(0.2, 0.2, 1.55, 16), white, 0, 0.92, 0);
  add(ship, cyl(0.203, 0.203, 0.1, 16), accent, 0, 0.5, 0);
  add(ship, cyl(0.203, 0.203, 0.06, 16), accent, 0, 1.45, 0);
  add(ship, cyl(0.2, 0.16, 0.22, 16), white, 0, 1.81, 0);
  add(ship, cone(0.16, 0.5, 16), accent, 0, 2.17, 0);
  for (const y of [1.05, 1.25]) add(ship, cyl(0.055, 0.055, 0.02, 12), glass, 0, y, 0.198, Math.PI / 2);
  for (let i = 0; i < 4; i++) {
    const a = i / 4 * Math.PI * 2 + Math.PI / 4;
    add(ship, box(0.03, 0.42, 0.2), accent, Math.sin(a) * 0.26, 0.3, Math.cos(a) * 0.26, 0, a);
  }
  const flame = add(ship, cone(0.13, 0.5, 10), mat('#ffb347', '#ff8a2a', 3, 1), 0, -0.22, 0, Math.PI);
  const core = add(ship, cone(0.07, 0.32, 8), mat('#fff3c4', '#fff1b0', 3.2, 1), 0, -0.13, 0, Math.PI);
  // Suar di puncak: berkedip supaya roket terbaca sebagai tombol.
  const beacon = add(ship, ico(0.045), mat('#7dff9a', '#3bff6a', 3, 1), 0, 2.47, 0);
  g.add(ship);
  const ring = live(add(g, new THREE.TorusGeometry(0.66, 0.02, 6, 40), KIT.glowMaterial('#7dff9a', 0.6), 0, 0.17, 0, Math.PI / 2));
  ring.renderOrder = 3;
  const smokeMat = mat('#ecebe7');
  const puffs = Array.from({ length: 7 }, () => live(add(g, ico(0.11), smokeMat)));

  let now = 0, start = -1;
  return {
    group: g, top: 2.6, clear: 1.1,
    launch() { start = now; },
    reset() { start = -1; },
    tick(t) {
      now = t;
      const k = start < 0 ? -1 : t - start;           // detik sejak tombol ditekan
      beacon.visible = k >= 0 || t % 1.2 < 0.7;
      const pulse = 0.5 + 0.5 * Math.sin(t * 3);
      ring.material.uniforms.uK.value = k >= 0 ? 0 : 0.25 + 0.45 * pulse;
      ring.scale.setScalar(1 + 0.05 * pulse);
      pads.forEach((p, i) => { p.visible = (Math.floor(t * 5) + i) % 2 === 0; });
      let lift = 0, fire = 0.12 + 0.04 * Math.sin(t * 9), shake = 0;
      if (k >= 0) {
        fire = Math.min(1, 0.2 + k * 2);
        lift = k < 0.35 ? 0 : 3.2 * (k - 0.35) ** 2;
        shake = k < 0.4 ? 0.006 : 0;
        for (const a of arms) a.rotation.y = Math.min(k * 3, 1) * 1.2;
      } else for (const a of arms) a.rotation.y = 0;
      ship.position.set(0.04 + Math.sin(t * 60) * shake, 0.16 + lift, -0.06);
      flame.scale.set(0.6 + 0.6 * fire, (0.3 + fire * 1.4) * (1 + 0.25 * Math.sin(t * 23)), 0.6 + 0.6 * fire);
      core.scale.copy(flame.scale);
      // Uap tipis saat diam, kepulan tebal saat meluncur.
      puffs.forEach((m, i) => {
        const a = i / puffs.length * Math.PI * 2 + 0.3;
        const u = k >= 0 ? Math.min(k / 1.4, 1) : ((t * 0.25 + i / puffs.length) % 1);
        const r = k >= 0 ? 0.25 + 0.9 * u : 0.12 + 0.15 * u;
        m.visible = k < 0 || u < 1;
        m.position.set(Math.cos(a) * r + 0.04, 0.2 + (k >= 0 ? 0.15 * u : 0.4 * u), Math.sin(a) * r - 0.06);
        m.scale.setScalar(Math.max(Math.sin(u * Math.PI) * (k >= 0 ? 2.2 : 0.6), 0.01));
      });
    },
  };
}

/**
 * zanetc: kantor kecil dua lantai berwarna merek (krem, teal gelap, oranye) di dalam kubah kaca.
 * Papan nama "zanetc..." di atap, balon chat melayang (klien cukup bercerita), dan papan status tiket
 * di halaman depan yang lampunya menyala bergiliran: diterima, diagnosis, usulan, dibuat, masa coba, aktif.
 */
function zanetchq(mat, sun) {
  const { add, live, box, cyl, cone, ico } = KIT;
  const g = new THREE.Group();
  const cream = mat('#f4efe4'), teal = mat('#173238'), orange = mat('#e8772e'), steel = mat('#5d6a72');
  const warm = mat('#3f5f6a', '#ffd9a0', 1.4, 0.08), lit = mat('#2c4a52', '#ffb067', 1.6, 0.12);
  // Pelataran batu dan anak tangga.
  add(g, cyl(0.78, 0.84, 0.08, 18), mat('#e2d8c4'), 0, 0.04, 0);
  add(g, box(0.36, 0.04, 0.14), mat('#d3c7af'), 0, 0.1, 0.46);
  // Lantai dasar: dinding krem, kaca lebar yang hangat, pintu, dan kanopi oranye.
  add(g, box(1.1, 0.6, 0.78), cream, 0, 0.38, 0);
  add(g, box(0.34, 0.4, 0.012), warm, -0.3, 0.33, 0.391);
  add(g, box(0.24, 0.4, 0.012), warm, 0.34, 0.33, 0.391);
  add(g, box(0.2, 0.36, 0.014), teal, 0.02, 0.26, 0.392);
  add(g, box(0.42, 0.035, 0.2), orange, 0.02, 0.5, 0.48);
  // Lantai atas: teal gelap dengan jendela memanjang, sedikit menjorok ke depan.
  add(g, box(1.02, 0.5, 0.74), teal, -0.02, 0.93, 0.03);
  add(g, box(0.86, 0.2, 0.012), lit, -0.06, 0.95, 0.401);
  for (const x of [-0.52, 0.5]) add(g, box(0.012, 0.2, 0.5), lit, x, 0.95, 0.02);
  // Sirip oranye tegak di sisi kanan, ciri khas "etc".
  add(g, box(0.12, 1.16, 0.82), orange, 0.56, 0.66, 0);
  add(g, box(1.16, 0.05, 0.84), cream, 0, 1.2, 0.01);
  // Papan nama di atap: dua muka (depan dan belakang), di atas dua tiang.
  const sign = screenMaterial(sun, canvasTexture(640, 200, (x, w, h) => {
    x.fillStyle = '#173238';
    x.beginPath(); x.roundRect(6, 6, w - 12, h - 12, 34); x.fill();
    x.strokeStyle = '#e8772e'; x.lineWidth = 6; x.stroke();
    x.font = BOLD(118); x.textBaseline = 'middle';
    const a = x.measureText('zan').width, b = x.measureText('etc').width, dots = 74;
    const left = (w - a - b - dots) / 2;
    x.fillStyle = '#f6f1e6'; x.fillText('zan', left, h / 2 - 4);
    x.fillStyle = '#e8772e'; x.fillText('etc', left + a, h / 2 - 4);
    for (let i = 0; i < 3; i++) { x.beginPath(); x.arc(left + a + b + 16 + i * 22, h / 2 + 34, 8, 0, Math.PI * 2); x.fill(); }
  }));
  for (const x of [-0.3, 0.3]) add(g, box(0.04, 0.2, 0.04), steel, x, 1.32, 0.12);
  const face = new THREE.PlaneGeometry(0.9, 0.28);
  add(g, box(0.92, 0.3, 0.03), teal, 0, 1.52, 0.12);
  add(g, face, sign, 0, 1.52, 0.1365);
  add(g, face, sign, 0, 1.52, 0.1035, 0, Math.PI);
  // Server kecil di atap: sistem klien berjalan di server zanetc sendiri.
  add(g, box(0.2, 0.26, 0.18), mat('#2a3138'), -0.32, 1.36, -0.2);
  const led = live(add(g, ico(0.022), mat('#7dff9a', '#3bff6a', 3, 0.8), -0.32, 1.44, -0.105));

  // Papan status tiket di halaman depan: enam lampu, menyala satu per satu seperti tiket yang berjalan.
  const board = new THREE.Group();
  board.position.set(-0.58, 0, 0.62);
  board.rotation.y = 0.35;
  add(board, cyl(0.025, 0.03, 0.44, 6), steel, 0, 0.3, 0);
  add(board, box(0.6, 0.18, 0.05), teal, 0, 0.58, 0);
  add(board, box(0.6, 0.025, 0.055), orange, 0, 0.68, 0);
  const on = mat('#ffc078', '#ff8a2a', 2.6, 0.7), off = mat('#53656b');
  const lamps = Array.from({ length: 6 }, (_, i) => live(add(board, ico(0.034), off, -0.225 + i * 0.09, 0.57, 0.035)));
  g.add(board);

  // Balon chat melayang di atas atap, berisi tiga titik oranye seperti logo.
  const chat = live(new THREE.Group());
  chat.position.set(0.28, 1.86, 0.05);
  add(chat, box(0.42, 0.24, 0.1), cream, 0, 0, 0);
  add(chat, box(0.36, 0.3, 0.1), cream, 0, 0, 0);
  add(chat, cone(0.06, 0.12, 4), cream, -0.12, -0.17, 0, Math.PI, 0, -0.3);
  for (let i = 0; i < 3; i++) add(chat, ico(0.032), orange, -0.09 + i * 0.09, 0, 0.055);
  g.add(chat);

  return {
    group: g, top: 2.12, clear: 1.1,
    tick(t) {
      // Sembilan ketukan: enam tahap menyala satu per satu, semua menyala sebentar, lalu padam dan mulai lagi.
      const step = Math.floor(t * 1.4) % 9;
      lamps.forEach((m, i) => { m.material = (step < 6 ? i <= step : step < 8) ? on : off; });
      led.visible = t % 1.1 < 0.6;
      chat.position.y = 1.86 + Math.sin(t * 1.6) * 0.05;
      chat.rotation.y = Math.sin(t * 0.7) * 0.5;
    },
  };
}

export const MODELS = { hq62, datacenter, studio, billboard, bigrocket, zanetchq };
