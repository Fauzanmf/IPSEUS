// Pulau yang bisa diklik: label nama di atas bangunan, sorotan saat kursor lewat,
// kamera terbang ke pulau, dan panel info yang diisi dari file .env.
import * as THREE from 'three';
import { entries } from './env.js';
import { SIZE } from './landmarks.js';
import { createHolo } from './holo.js';
import { L } from './i18n.js';

const $ = id => document.getElementById(id);
const VIEW = 0.5;
const TURNTABLE = Math.PI * 2 / 40;    // satu putaran pada poros pulau tiap 40 detik
const AWAY = 0.12;                     // rad; kamera digeser sejauh ini dari pulau = hologram ditutup
const ZOOM_OUT = 0.2;                  // jarak kamera; scroll keluar sejauh ini (±2 putaran roda) = hologram ditutup
const X = new THREE.Vector3(1, 0, 0);
const narrow = matchMedia('(max-width: 759px)');   // sama dengan batas di css/style.css

export class Islands {
  /**
   * pins    wadah label pulau (bawaan #pins); tiap planet punya wadah sendiri
   * holo    hologram bersama (satu piringan untuk semua planet)
   * onAction(item)  pulau dengan region.action (roket pulang) diklik
   * onGalaxy()      tombol "Jelajahi planet proyek" di panel pulau Proyek
   * intercept(x, y) ketukan di kanvas: true = sudah ditangani benda lain (bulan CV), pulau tidak dibuka
   */
  constructor({ camera, canvas, orbit, planet, landmarks, env, still, pins = $('pins'), holo, onAction = () => {}, onGalaxy = () => {}, intercept = () => false }) {
    Object.assign(this, { camera, canvas, orbit, planet, landmarks, env, still, onAction, onGalaxy, intercept });
    this.box = pins;
    this.active = true;          // hanya planet yang sedang dikunjungi yang menanggapi kursor dan tombol
    this.items = landmarks.items;
    this.open = null;            // pulau yang panelnya terbuka
    this.hover = null;
    this.lit = null;             // pulau yang sedang disorot di permukaan planet
    this.litK = 0;
    this.pinHover = null;
    this.mouse = null;
    this.shift = new THREE.Vector2();
    this.wantShift = new THREE.Vector2();
    this.ray = new THREE.Raycaster();
    this.ndc = new THREE.Vector2();
    this.v = new THREE.Vector3(); this.n = new THREE.Vector3(); this.c = new THREE.Vector3();
    this.inv = new THREE.Quaternion();
    this.panel = $('holo');      // bingkai hologram: panel, sorot cahaya, dan tempat piringan mendarat
    this.holo = holo || createHolo(still);
    this.pins = new Map();

    this.buildPins();
    this.bindPointer();
    $('info-close').addEventListener('click', () => this.close());
    addEventListener('keydown', e => { if (e.key === 'Escape' && this.open && this.active) this.close(); });
    narrow.addEventListener('change', () => this.measure());
    addEventListener('resize', () => this.measure());
  }

  buildPins() {
    const box = this.box;
    for (const item of this.items) {
      const pin = document.createElement('button');
      pin.type = 'button';
      pin.className = item.region.action ? 'pin action' : item.region.minor ? 'pin minor' : 'pin';
      pin.style.setProperty('--tint', item.region.low);
      if (item.region.action) pin.setAttribute('aria-label', item.region.heading);
      else {
        pin.setAttribute('aria-label', L(`Buka pulau ${item.region.title}`, `Open the ${item.region.title} island`));
        pin.setAttribute('aria-controls', 'info');
        pin.setAttribute('aria-expanded', 'false');
      }
      // Label hologram yang selalu menghadap layar.
      const side = document.createElement('span');
      side.className = 'side';
      side.setAttribute('aria-hidden', 'true');
      const dot = document.createElement('span');
      dot.className = 'dot';
      side.append(dot, item.region.title);
      pin.append(side);
      pin.addEventListener('click', () => this.show(item));
      pin.addEventListener('pointerenter', () => { this.pinHover = item; });
      pin.addEventListener('pointerleave', () => { this.pinHover = null; });
      box.append(pin);
      this.pins.set(item, pin);
    }
  }

  /** Klik = tekan dan lepas tanpa menggeser. Menggeser tetap memutar planet. */
  bindPointer() {
    const c = this.canvas;
    let down = null;
    c.addEventListener('pointerdown', e => {
      if (!this.active) return;
      down = e.isPrimary && !e.button ? { x: e.clientX, y: e.clientY, t: e.timeStamp, id: e.pointerId } : null;
    });
    c.addEventListener('pointerup', e => {
      if (!this.active || !down || e.pointerId !== down.id) return;
      const tap = Math.hypot(e.clientX - down.x, e.clientY - down.y) < 6 && e.timeStamp - down.t < 450;
      down = null;
      if (!tap || this.intercept(e.clientX, e.clientY)) return;
      const item = this.pick(e.clientX, e.clientY);
      if (item) this.show(item);
      else if (this.open) this.close();
    });
    c.addEventListener('pointermove', e => { if (this.active) this.mouse = e.pointerType === 'mouse' ? { x: e.clientX, y: e.clientY } : null; });
    c.addEventListener('pointerleave', () => { this.mouse = null; });
  }

  /** Pulau di bawah titik layar: kena bangunannya, atau kena daratan di sekitarnya. */
  pick(x, y) {
    const r = this.canvas.getBoundingClientRect();
    this.ndc.set((x - r.left) / r.width * 2 - 1, -(y - r.top) / r.height * 2 + 1);
    this.ray.setFromCamera(this.ndc, this.camera);
    const { origin: o, direction: d } = this.ray.ray;
    const b = o.dot(d), disc = b * b - (o.lengthSq() - 1);
    // Planet biasa = bola berjari-jari 1. Planet berbentuk lain (pulau melayang, js/islet.js) mengukur badannya sendiri.
    const tPlanet = this.planet.hit ? this.planet.hit(this.ray) : disc > 0 ? -b - Math.sqrt(disc) : Infinity;
    const hit = this.ray.intersectObject(this.landmarks.group, true)[0];
    if (hit && hit.distance < tPlanet + 0.002) return hit.object.userData.item;
    if (tPlanet === Infinity) return null;
    const p = this.ray.ray.at(tPlanet, this.v).applyQuaternion(this.inv.copy(this.planet.quaternion).invert());
    let best = null, bestAngle = Infinity;
    for (const item of this.items) {
      const a = p.angleTo(item.dir);
      if (a < item.region.size * 0.8 && a < bestAngle) { best = item; bestAngle = a; }
    }
    return best;
  }

  show(item) {
    if (item.region.action) { if (this.open) this.close(); this.onAction(item); return; }
    if (item === this.open) return;
    if (!this.open) this.backDist = this.orbit.wantDist;
    this.spinK = 0;
    const previous = this.open;
    this.open = item;
    // Piringan lepas landas dari pulau, lalu memancarkan hologram berisi cerita pulau ini.
    this.holo.show(this.screenOf(item), () => this.render(item.region));
    document.body.classList.add('reading');
    $('hint').classList.add('gone');
    if (previous) this.pins.get(previous).setAttribute('aria-expanded', 'false');
    this.pins.get(item).setAttribute('aria-expanded', 'true');
    this.flyTo(item);
    requestAnimationFrame(() => this.measure());   // fokus pindah ke judul saat hologram terbentuk (holo.js)
  }

  close() {
    const item = this.open;
    if (!item) return;
    const hadFocus = this.panel.contains(document.activeElement);
    this.open = null;
    this.holo.hide(this.screenOf(item));     // hologram ditarik, piringan pulang ke pulaunya
    document.body.classList.remove('reading');
    this.pins.get(item).setAttribute('aria-expanded', 'false');
    this.wantShift.set(0, 0);
    this.orbit.wantTilt = 0;
    this.orbit.wantDist = Math.min(this.backDist ?? this.orbit.max, this.orbit.max);
    if (hadFocus) this.pins.get(item).focus({ preventScroll: true });
  }

  /**
   * Kamera turun ke sisi pulau lalu menengadah ke bangunannya: terlihat dari samping-atas (3/4),
   * bukan dari atas. Sudut `drop` memindahkan kamera, `tilt` mengarahkan pandangan ke bangunan.
   */
  flyTo(item) {
    const dir = item.anchor.getWorldPosition(this.v);
    const ground = dir.length();         // 1 di permukaan planet; lebih kecil di pulau melayang
    dir.normalize();
    // region.drop: kamera turun lebih rendah, misalnya untuk melihat gedung di dalam kubah dari samping.
    const drop = item.region.drop ?? 0.5, dist = Math.min(this.orbit.max, narrow.matches ? 2.43 : 1.94);   // tinggi kamera ikut bangunan (+30%)
    // Bingkai pulau: z = arah pulau, y (atas layar) = membelakangi bagian depan bangunan,
    // jadi kamera yang turun ke bawah selalu berdiri di depan bangunan, berapa pun putaran kamera sebelumnya.
    // VIEW memutar sudut pandang sedikit dari depan, supaya bangunan terlihat tiga perempat.
    const front = item.holder.children[0].getWorldDirection(this.n).applyAxisAngle(dir, VIEW);
    const up = front.clone().negate().projectOnPlane(dir).normalize();
    const side = new THREE.Vector3().crossVectors(up, dir);
    const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(side, up, dir));
    q.multiply(new THREE.Quaternion().setFromAxisAngle(X, drop));
    this.orbit.flyTo(q);
    this.orbit.wantDist = dist;
    this.settled = null;      // diisi saat kamera berhenti terbang; menggeser jauh dari situ menutup hologram
    this.openDist = dist;
    // Di bingkai pulau: pulau di (0, 0, 1), kamera di bawahnya.
    const cam = new THREE.Vector3(0, -Math.sin(drop), Math.cos(drop)).multiplyScalar(dist);
    const ahead = cam.clone().negate().normalize();
    const toMark = new THREE.Vector3(0, 0, ground + item.top * 0.5).sub(cam).normalize();
    this.orbit.wantTilt = ahead.angleTo(toMark);
  }

  /** Titik layar puncak bangunan pulau, atau null kalau pulau berada di balik planet. */
  screenOf(item) {
    const ground = item.anchor.getWorldPosition(this.n);
    if (this.c.copy(this.camera.position).sub(ground).normalize().dot(ground.normalize()) < 0.05) return null;
    const p = item.anchor.localToWorld(this.v.set(0, item.top * item.pop, 0)).project(this.camera);
    const r = this.canvas.getBoundingClientRect();
    return { x: r.left + (p.x + 1) / 2 * r.width, y: r.top + (1 - p.y) / 2 * r.height };
  }

  /** Geser gambar planet supaya tidak tertutup panel (ke kiri di layar lebar, ke atas di ponsel). */
  measure() {
    if (!this.open) return;
    // Di ponsel hologram memenuhi layar dan tembus pandang: pulau tetap di tengah, terlihat di baliknya.
    if (narrow.matches) { this.wantShift.set(0, 0); return; }
    const r = this.panel.getBoundingClientRect();
    this.wantShift.set((innerWidth - r.left) / 2, 0);
  }

  render(region) {
    $('info-kicker').textContent = `${region.mark} · ${L(`Pulau ${region.title}`, `${region.title} island`)}`;
    $('info-title').textContent = region.heading;
    const rows = region.rows || entries(this.env.vars, region.env);
    $('info-list').replaceChildren(...rows.map(([label, value, opt = {}]) => {
      const asChips = region.chips || opt.chips;
      const row = document.createElement('div');
      const dt = document.createElement('dt'), dd = document.createElement('dd');
      dt.textContent = label;
      // Pulau ber-entry: semua baris memakai pola bertingkat yang sama, walau isinya satu baris.
      // Pulau lain: hanya nilai yang punya baris baru.
      const entry = !asChips && (region.entry || value.includes('\n'));
      if (entry) row.className = `entry ${region.entry || 'role'}`;
      dd.append(asChips ? chips(value) : entry ? detail(value, region.entry, label) : linkify(value, label));
      row.append(dt, dd);
      return row;
    }));
    const empty = $('info-empty');
    empty.hidden = rows.length > 0;
    if (!rows.length) {
      const code = document.createElement('code');
      code.textContent = `${region.env}_...`;
      empty.replaceChildren(L('Belum ada isi. Tambahkan baris ', 'Nothing here yet. Add a '), code, L(' di file .env.', ' line to the .env file.'));
    }
    $('info-note').hidden = !!region.rows || this.env.source !== '.env.example';
    this.renderCta(region);
  }

  /**
   * Tombol panel: "Jelajahi planet proyek" (pulau Proyek) di paling atas, selebar panel;
   * "Buka situs" (planet proyek) di bawah isi panel.
   */
  renderCta(region) {
    const top = $('info-top'), box = $('info-cta'), first = [], out = [];
    if (region.galaxy) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'cta primary';
      b.innerHTML = '<svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="4.2" fill="currentColor"/><ellipse cx="10" cy="10" rx="8.6" ry="3" fill="none" stroke="currentColor" stroke-width="1.4" transform="rotate(-20 10 10)"/></svg>';
      b.append(L('Jelajahi planet proyek', 'Explore the project planets'));
      b.addEventListener('click', () => this.onGalaxy());
      first.push(b);
    }
    if (region.link) {
      const a = document.createElement('a');
      a.className = 'cta';
      a.href = region.link;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.textContent = `${L('Buka', 'Open')} ${region.link.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '')}`;
      a.insertAdjacentHTML('beforeend', '<svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3h7v7M13 3 4 12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>');
      out.push(a);
    }
    top.replaceChildren(...first);
    top.hidden = !first.length;
    box.replaceChildren(...out);
    box.hidden = !out.length;
  }

  /** Pindah planet: matikan atau nyalakan tanggapan kursor, label, dan sorotan planet ini. */
  setActive(on) {
    this.active = on;
    this.box.hidden = !on;
    if (!on) { this.mouse = null; this.pinHover = null; this.hover = null; this.canvas.classList.remove('point'); }
  }

  update(dt) {
    if (!this.active) return;
    const camera = this.camera, w = this.canvas.clientWidth, h = this.canvas.clientHeight;

    // Pergeseran gambar karena panel.
    this.shift.lerp(this.wantShift, this.still ? 1 : 1 - Math.exp(-6 * dt));
    if (this.shift.lengthSq() > 0.25) camera.setViewOffset(w, h, this.shift.x, this.shift.y, w, h);
    else if (camera.view?.enabled) camera.clearViewOffset();

    if (this.open) {
      // Menjauh dari pulau (scroll keluar, atau planet digeser) = menutup hologram, seperti tombol tutup.
      // Patokannya posisi kamera saat terbang selesai (atau saat penerbangan dihentikan dengan sentuhan).
      const o = this.orbit;
      if (!o.fly && !this.settled) this.settled = o.q.clone();
      if (this.settled && (o.q.angleTo(this.settled) > AWAY || o.wantDist > this.openDist + ZOOM_OUT)) this.close();
    }
    if (this.open && !this.still) {
      // Planet berputar pelan pada poros yang menembus pulau: pulau diam di tempat, bangunannya berputar.
      this.spinK = Math.min(1, this.spinK + dt / 2.5);
      const axis = this.open.anchor.getWorldPosition(this.c).normalize();
      this.planet.turnAbout(axis, dt * TURNTABLE * this.spinK * this.spinK);
    }

    // Kursor di atas pulau.
    const over = this.mouse && !this.orbit.pointers.size ? this.pick(this.mouse.x, this.mouse.y) : null;
    this.canvas.classList.toggle('point', !!over);
    this.hover = over || this.pinHover;

    // Sorotan pulau: penuh saat panelnya terbuka, tipis saat kursor lewat. Pindah pulau = padam dulu, lalu menyala lagi.
    const want = this.open || this.hover;
    let goal = !want ? 0 : want === this.open ? 1 : 0.45;
    if (want !== this.lit) { goal = 0; if (this.litK < 0.03) this.lit = want; }
    this.litK += (goal - this.litK) * (this.still ? 1 : 1 - Math.exp(-7 * dt));
    const u = this.planet.uniforms;
    if (this.lit) { u.uFocus.value.copy(this.lit.dir); u.uFocusSize.value = this.lit.region.size; }
    u.uFocusK.value = this.lit ? this.litK : 0;

    const k = this.still ? 1 : 1 - Math.exp(-10 * dt);
    for (const item of this.items) {
      const hot = item === this.hover || item === this.open;
      item.pop += ((hot ? 1.22 : 1) - item.pop) * k;
      item.holder.scale.setScalar(SIZE * item.pop);

      // Label mengikuti puncak bangunan, memudar saat pulau berada di balik planet.
      const pin = this.pins.get(item);
      const ground = item.anchor.getWorldPosition(this.n);
      const facing = this.c.copy(camera.position).sub(ground).normalize().dot(ground.normalize());
      const alpha = THREE.MathUtils.smoothstep(facing, 0.02, 0.25);
      const top = item.anchor.localToWorld(this.v.set(0, item.top * item.pop + 0.012, 0)).project(camera);
      pin.style.transform = `translate3d(${((top.x + 1) / 2 * w).toFixed(1)}px,${((1 - top.y) / 2 * h).toFixed(1)}px,0) translate(-50%,calc(-100% - 8px))`;
      pin.style.opacity = alpha.toFixed(3);
      pin.classList.toggle('away', alpha < 0.05);
      pin.classList.toggle('hot', hot);
    }
  }
}

// Baris berlabel nama layanan: nomor atau nama pengguna saja sudah cukup, tautannya dibuat di sini.
const SOCIAL = {
  whatsapp:  { test: /^\+?[\d\s()-]{8,}$/, url: v => `https://wa.me/${v.replace(/\D/g, '')}` },
  instagram: { test: /^@?[\w.]+$/,          url: v => `https://www.instagram.com/${v.replace(/^@/, '')}/` },
};

function linkify(value, label = '') {
  const a = document.createElement('a');
  const social = SOCIAL[label.toLowerCase()];
  if (social?.test.test(value)) {
    a.href = social.url(value);
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
  } else if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
    a.href = `mailto:${value}`;
  } else if (/^https?:\/\/\S+$/i.test(value)) {
    a.href = value;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    value = value.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '');
  } else if (/^\+?[\d\s()-]{8,}$/.test(value)) {
    a.href = `tel:${value.replace(/[^\d+]/g, '')}`;
  } else {
    return document.createTextNode(value);
  }
  a.textContent = value;
  return a;
}

const BULLET = /^[•\-*–]\s+/;
const ICON = {
  place: '<path d="M8 14.5s4.5-4.2 4.5-8a4.5 4.5 0 0 0-9 0c0 3.8 4.5 8 4.5 8z" fill="none" stroke="currentColor" stroke-width="1.4"/><circle cx="8" cy="6.5" r="1.6" fill="currentColor"/>',
  remote: '<circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M2 8h12M8 2c2 2.2 2 9.8 0 12M8 2c-2 2.2-2 9.8 0 12" fill="none" stroke="currentColor" stroke-width="1.2"/>',
  time: '<rect x="2" y="3" width="12" height="11" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M2 6.5h12M5 1.5v3M11 1.5v3" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>',
};

/**
 * Entri bertingkat dari teks beberapa baris. Pola tetap per pulau supaya tiap entri sejajar:
 *   role    baris biasa pertama -> nama tempat, baris " · " -> lokasi dan periode berikon
 *   project baris biasa pertama -> deskripsi,   baris " · " -> daftar teknologi
 *   keduanya: baris diawali • - * -> daftar poin, baris biasa berikutnya -> paragraf
 */
function detail(value, kind = 'role', label = '') {
  const frag = document.createDocumentFragment();
  let list = null, lead = false;
  const add = (tag, cls, ...kids) => { const el = document.createElement(tag); el.className = cls; el.append(...kids); frag.append(el); return el; };
  for (const raw of value.split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    if (BULLET.test(line)) {
      list ||= add('ul', 'points');
      const li = document.createElement('li');
      li.append(linkify(line.replace(BULLET, '')));
      list.append(li);
      continue;
    }
    list = null;
    const parts = line.split(' · ').map(s => s.trim()).filter(Boolean);
    if (kind === 'project' && parts.length > 1) {
      const ul = add('ul', 'stack');
      for (const part of parts) { const li = document.createElement('li'); li.textContent = part; ul.append(li); }
    } else if (kind === 'role' && (parts.length > 1 || (line.length < 48 && /\b(19|20)\d{2}\b/.test(line)))) {
      const meta = add('p', 'meta');
      for (const part of parts) {
        const type = /\b(19|20)\d{2}\b|sekarang|present/i.test(part) ? 'time' : /remote|online/i.test(part) ? 'remote' : 'place';
        const span = document.createElement('span');
        span.className = type;
        if (type === 'time' && /sekarang|present/i.test(part)) span.classList.add('now');
        span.innerHTML = `<svg width="13" height="13" viewBox="0 0 16 16" aria-hidden="true">${ICON[type]}</svg>`;
        span.append(part);
        meta.append(span);
      }
    } else {
      add('p', lead ? 'text' : kind === 'project' ? 'desc' : 'org', linkify(line, lead ? '' : label));
      lead = true;
    }
  }
  return frag;
}

function chips(value) {
  const list = document.createElement('ul');
  list.className = 'chips';
  for (const part of value.split(',').map(s => s.trim()).filter(Boolean)) {
    const li = document.createElement('li');
    li.textContent = part;
    list.append(li);
  }
  return list;
}
