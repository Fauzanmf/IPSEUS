import * as THREE from 'three';

// Kamera mengitari planet memakai quaternion: bebas ke segala arah, tanpa terkunci di kutub.
// Karena yang bergerak adalah kameranya, planet, matahari, dan bintang ikut bergeser bersama.
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
const FRICTION = 1.5;      // makin besar makin cepat berhenti
const MIN = 1.55;

export class Orbit {
  constructor(camera, el, still) {
    Object.assign(this, { camera, el, still });
    this.q = new THREE.Quaternion();
    this.spin = new THREE.Vector3();          // kecepatan sudut (rad/detik) pada sumbu layar
    this.max = 4; this.dist = 4; this.wantDist = 4;
    this.fly = null;
    this.tilt = 0; this.wantTilt = 0;         // kamera menengadah (rad), dipakai saat melihat satu pulau
    this.pointers = new Map();
    this._t = new THREE.Quaternion();
    this.onGrab = () => {};

    el.addEventListener('pointerdown', e => this.down(e));
    el.addEventListener('pointermove', e => this.move(e));
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, e => this.up(e));
    el.addEventListener('wheel', e => {
      e.preventDefault();
      this.zoom(Math.exp(THREE.MathUtils.clamp(e.deltaY * (e.deltaMode ? 16 : 1), -120, 120) * 0.0016));
    }, { passive: false });
    el.addEventListener('keydown', e => this.key(e));
  }

  /** Radian per piksel supaya titik di bawah jari tetap menempel di jari. */
  get perPixel() {
    return 2 * Math.tan(this.camera.fov * Math.PI / 360) * (this.dist - 1) / this.el.clientHeight;
  }

  turn(x, y, z) {
    this.q.multiply(this._t.setFromAxisAngle(Y, y)).multiply(this._t.setFromAxisAngle(X, x));
    if (z) this.q.multiply(this._t.setFromAxisAngle(Z, z));
    this.q.normalize();
  }

  zoom(f) { this.wantDist = THREE.MathUtils.clamp(1 + (this.wantDist - 1) * f, MIN, this.max); }

  /** Batas zoom terjauh selalu memperlihatkan seluruh planet. */
  fit(max) {
    const full = this.wantDist >= this.max - 0.01;
    this.max = max;
    if (full) this.wantDist = this.dist = max;
    else this.wantDist = Math.min(this.wantDist, max);
  }

  down(e) {
    if (e.button) return;
    try { this.el.setPointerCapture(e.pointerId); } catch {}
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    this.fly = null;
    this.spin.set(0, 0, 0);
    this.last = e.timeStamp;
    this.el.classList.add('held');
    this.onGrab();
  }

  move(e) {
    const p = this.pointers.get(e.pointerId);
    if (!p) return;
    const pts = [...this.pointers.values()], n = Math.min(pts.length, 2);
    const other = pts.find(o => o !== p);
    const dx = (e.clientX - p.x) / n, dy = (e.clientY - p.y) / n;
    let twist = 0;
    if (other && n === 2) {
      const ax = p.x - other.x, ay = p.y - other.y, bx = e.clientX - other.x, by = e.clientY - other.y;
      const la = Math.hypot(ax, ay), lb = Math.hypot(bx, by);
      if (la > 10 && lb > 10) {
        this.zoom(la / lb);
        this.dist = this.wantDist;
        twist = Math.atan2(ax * by - ay * bx, ax * bx + ay * by);
      }
    }
    p.x = e.clientX; p.y = e.clientY;
    const k = this.perPixel, x = -dy * k, y = -dx * k;
    this.turn(x, y, twist);
    // Kecepatan lemparan: rata-rata bergerak dari gerakan terakhir.
    const dt = Math.max((e.timeStamp - this.last) / 1000, 0.004), w = Math.min(dt * 18, 1);
    this.last = e.timeStamp;
    this.spin.x += (x / dt - this.spin.x) * w;
    this.spin.y += (y / dt - this.spin.y) * w;
    this.spin.z += (twist / dt - this.spin.z) * w;
  }

  up(e) {
    if (!this.pointers.delete(e.pointerId) || this.pointers.size) return;
    this.el.classList.remove('held');
    if (e.timeStamp - this.last > 90 || this.still) this.spin.set(0, 0, 0);   // ditahan dulu: tidak meluncur
    this.spin.clampLength(0, 3.5);
  }

  key(e) {
    const s = 0.55, map = {
      ArrowLeft: [0, -s, 0], ArrowRight: [0, s, 0], ArrowUp: [-s, 0, 0], ArrowDown: [s, 0, 0],
      q: [0, 0, -s], e: [0, 0, s],
    };
    const v = map[e.key];
    if (v) {
      this.fly = null;
      if (this.still) this.turn(v[0] / 4, v[1] / 4, v[2] / 4);
      else { this.spin.x += v[0]; this.spin.y += v[1]; this.spin.z += v[2]; this.spin.clampLength(0, 2.4); }
    }
    else if (e.key === '+' || e.key === '=') this.zoom(0.8);
    else if (e.key === '-') this.zoom(1.25);
    else return;
    e.preventDefault();
    this.onGrab();
  }

  /** Terbang mulus ke orientasi kamera lain. */
  flyTo(to, time = 1.2 + this.q.angleTo(to) * 0.7) {
    this.spin.set(0, 0, 0);
    if (this.still) { this.q.copy(to); return; }
    this.fly = { from: this.q.clone(), to, t: 0, time };
  }

  update(dt) {
    if (this.fly) {
      const f = this.fly;
      f.t = Math.min(f.t + dt / f.time, 1);
      const k = f.t < 0.5 ? 4 * f.t ** 3 : 1 - (2 - 2 * f.t) ** 3 / 2;
      this.q.slerpQuaternions(f.from, f.to, k);
      if (f.t === 1) this.fly = null;
    } else if (!this.pointers.size && this.spin.lengthSq() > 1e-7) {
      this.turn(this.spin.x * dt, this.spin.y * dt, this.spin.z * dt);
      this.spin.multiplyScalar(Math.exp(-FRICTION * dt));
    }
    this.dist += (this.wantDist - this.dist) * (1 - Math.exp(-9 * dt));
    this.tilt = this.still ? this.wantTilt : this.tilt + (this.wantTilt - this.tilt) * (1 - Math.exp(-3 * dt));
    this.camera.quaternion.copy(this.q).multiply(this._t.setFromAxisAngle(X, this.tilt));
    this.camera.position.set(0, 0, this.dist).applyQuaternion(this.q);
    this.camera.updateMatrixWorld();
  }
}
