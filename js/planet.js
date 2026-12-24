import * as THREE from 'three';
import { NOISE, TONE } from './glsl.js';
import { REGIONS, toDirection } from './regions.js';

const WORLD_VERT = /* glsl */`
varying vec3 vW;
void main(){ vec4 w = modelMatrix*vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }
`;

const SURFACE = /* glsl */`
${NOISE}${TONE}
uniform samplerCube uAlbedo, uRelief, uClouds;
uniform mat3 uSpin, uCloudSpin;   // lokal -> dunia
uniform vec3 uSun;
uniform float uTime;
uniform vec3 uFocus;             // arah pulau yang disorot (lokal)
uniform float uFocusK, uFocusSize;
uniform vec3 uAir;               // warna udara siang hari, ciri tiap planet
varying vec3 vW;
void main(){
  vec3 N = normalize(vW), V = normalize(cameraPosition - vW), L = normalize(uSun - vW);
  vec3 d = N*uSpin;               // dunia -> lokal (transpose)
  vec4 al = textureCube(uAlbedo, d); vec3 base = al.rgb*al.rgb; float water = al.a;
  vec4 re = textureCube(uRelief, d);
  vec3 n = normalize(uSpin*(re.rgb*2.0 - 1.0));
  vec2 cl = textureCube(uClouds, N*uCloudSpin).rg; float cloud = cl.r;
  float shade = textureCube(uClouds, normalize(N + L*0.014)*uCloudSpin).r;

  float s = dot(N, L);                          // tinggi matahari: > 0 siang, < 0 malam
  float day = smoothstep(-0.10, 0.22, s);
  vec3 sun = mix(vec3(1.0, 0.36, 0.13), vec3(1.0, 0.96, 0.90), smoothstep(-0.02, 0.34, s))*1.75;
  // Cel shading seperti bangunan: dua nada utama (terang dan bayangan), sedikit gradasi agar bulatnya tetap terasa.
  float lam = max(dot(n, L), 0.0);
  float cel = 0.34 + 0.66*smoothstep(0.05, 0.14, lam) + 0.12*smoothstep(0.55, 0.62, lam);
  float lit = mix(lam, cel, 0.75)*smoothstep(-0.05, 0.05, s);
  float soft = max(s*0.94 + 0.06, 0.0);         // awan sedikit lebih lama kena cahaya

  vec3 col = base*(sun*lit*(1.0 - 0.45*shade) + vec3(0.10, 0.14, 0.22)*day);
  vec3 H = normalize(L + V);
  if (water > 0.01) {
    // Laut kartun: satu sorot putih bertepi tegas yang bergoyang, plus kilau kecil yang berkedip.
    vec3 p = d*40.0;
    vec3 wob = vec3(noise(p + vec3(0.0, uTime*0.30, 0.0)), noise(p + vec3(17.0, 5.0, -uTime*0.26)), noise(p + vec3(-uTime*0.28, 41.0, 3.0)));
    float nh = max(dot(normalize(N + uSpin*wob*0.06), H), 0.0);
    float spark = 0.0;
    if (nh > 0.8) spark = smoothstep(0.34, 0.38, noise(d*90.0 + vec3(0.0, uTime*0.6, 0.0)))*smoothstep(0.80, 0.95, nh);
    float glint = smoothstep(0.975, 0.98, nh)*0.45 + smoothstep(0.90, 0.92, nh)*0.08 + spark*0.35;
    col += water*sun*glint*smoothstep(0.0, 0.2, s)*(1.0 - cloud);
  }
  // Awan: putih bersih di tengah gumpalan, abu kebiruan di tepinya, dua nada seperti bangunan.
  float puff = 0.72 + 0.28*smoothstep(0.0, 0.6, cl.g);
  float cloudLit = mix(soft, 0.35 + 0.65*smoothstep(0.02, 0.12, soft), 0.75)*smoothstep(-0.04, 0.06, s);
  col = mix(col, mix(vec3(0.62, 0.70, 0.84), vec3(1.0), puff)*sun*cloudLit*0.78, cloud);

  // Sisi malam: cahaya bintang tipis dan lampu kota.
  float night = 1.0 - day;
  col += night*mix(base/(1.0 + 4.0*base.g)*vec3(0.085, 0.125, 0.21) + vec3(0.0006, 0.0012, 0.003), vec3(0.008, 0.012, 0.022), cloud*0.8);
  col += night*re.a*(1.0 - 0.85*cloud)*vec3(1.0, 0.60, 0.26)*1.15;

  // Sorotan pulau terpilih: cahaya keemasan berdenyut di laut sepanjang pantainya, daratannya sedikit lebih terang,
  // dan bagian planet lainnya sedikit diredupkan. Tepi pantai dibaca dari mip kecil tekstur (versi buram).
  if (uFocusK > 0.001) {
    float ang = acos(clamp(dot(d, uFocus), -1.0, 1.0));
    float region = (1.0 - smoothstep(uFocusSize*1.15, uFocusSize*1.45, ang))*(1.0 - smoothstep(0.84, 0.9, abs(d.y)));
    float F = uFocusK*region;
    float lod = log2(float(textureSize(uAlbedo, 0).x)) - 5.0;
    float near = 1.0 - textureLod(uAlbedo, d, lod).a;            // 0 di laut lepas, naik mendekati pantai
    float halo = water*smoothstep(0.03, 0.45, near);
    float pulse = 0.7 + 0.3*sin(uTime*3.0 - ang*45.0);
    vec3 gold = vec3(1.0, 0.72, 0.32);
    col *= 1.0 - 0.3*uFocusK*(1.0 - region);
    col += F*(1.0 - water)*(base*sun*lit*0.3 + gold*0.02);
    col += F*gold*halo*pulse*0.32;
  }

  // Udara di atas permukaan, menebal ke tepi planet.
  float edge = pow(1.0 - max(dot(N, V), 0.0), 3.2);
  vec3 air = mix(vec3(0.95, 0.33, 0.12), uAir, smoothstep(-0.05, 0.28, s));
  col = mix(col, air*0.9*smoothstep(-0.14, 0.45, s), clamp(edge*0.95 + 0.045, 0.0, 1.0)*smoothstep(-0.12, 0.12, s));
  float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = max(mix(vec3(lum), col, 1.25), 0.0);    // warna lebih hidup, serasi dengan bangunan
  gl_FragColor = vec4(tone(col), 1.0);
}
`;

const AIR = /* glsl */`
uniform vec3 uSun, uAir; uniform float uTop;
varying vec3 vW;
void main(){
  vec3 r = normalize(vW - cameraPosition);
  vec3 p = cameraPosition - r*dot(cameraPosition, r);   // titik sinar yang paling dekat ke planet
  float b = length(p), k = clamp((b - 1.0)/(uTop - 1.0), 0.0, 1.0);
  vec3 n = p/b, L = normalize(uSun - p);
  float s = dot(n, L);
  float density = exp(-k*5.0)*(1.0 - k)*(1.0 - k);
  float glow = smoothstep(-0.30, 0.40, s);
  float forward = pow(max(dot(r, L), 0.0), 7.0);        // matahari di belakang planet: tepi menyala
  vec3 c = mix(vec3(1.0, 0.42, 0.16), uAir*vec3(1.2, 1.1, 1.0), smoothstep(-0.12, 0.25, s));   // Ipseus: (0.24, 0.55, 1.0)
  c = c*glow*(0.95 + forward*1.6) + vec3(0.02, 0.04, 0.09);
  gl_FragColor = vec4(c*density, 1.0);
}
`;

const DAY_SECONDS = 420;      // satu putaran planet pada porosnya
const TILT = 0.36;

export class Planet {
  /** `regions` = pulau planet ini (bawaan: planet Ipseus), `air` = warna udara siang [r, g, b] linear. */
  constructor(tex, sun, { regions = REGIONS, air = [0.20, 0.50, 1.0] } = {}) {
    this.sun = sun;                       // THREE.Vector3, posisi matahari
    this.list = regions;
    this.group = new THREE.Group();
    this.angle = 0; this.cloudAngle = 0;
    this.quaternion = new THREE.Quaternion();
    this._tilt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), TILT);
    this._q = new THREE.Quaternion(); this._m = new THREE.Matrix4();
    this._y = new THREE.Vector3(0, 1, 0);
    this.extra = new THREE.Quaternion();  // putaran tambahan di luar poros harian (misalnya pada poros sebuah pulau)
    this._e = new THREE.Quaternion();

    this.uniforms = {
      uAlbedo: { value: tex.albedo }, uRelief: { value: tex.relief }, uClouds: { value: tex.clouds },
      uSpin: { value: new THREE.Matrix3() }, uCloudSpin: { value: new THREE.Matrix3() },
      uSun: { value: sun }, uTime: { value: 0 },
      uFocus: { value: new THREE.Vector3(0, 1, 0) }, uFocusK: { value: 0 }, uFocusSize: { value: 0.35 },
      uAir: { value: new THREE.Vector3(...air) },
    };
    this.group.add(new THREE.Mesh(
      new THREE.SphereGeometry(1, 160, 100),
      new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: WORLD_VERT, fragmentShader: SURFACE }),
    ));
    const top = 1.11;
    const shell = new THREE.Mesh(
      new THREE.SphereGeometry(top, 128, 80),
      new THREE.ShaderMaterial({
        uniforms: { uSun: { value: sun }, uTop: { value: top }, uAir: this.uniforms.uAir },
        vertexShader: WORLD_VERT, fragmentShader: AIR,
        side: THREE.BackSide, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
      }),
    );
    shell.renderOrder = 2;
    this.group.add(shell);
    this.update(0);
  }

  /** turning = false: planet berhenti berputar (misalnya saat panel info terbuka), awan dan laut tetap hidup. */
  update(dt, turning = true) {
    const step = dt * Math.PI * 2 / DAY_SECONDS;
    this.uniforms.uTime.value += dt;
    if (turning) this.angle += step;
    this.cloudAngle += step * (turning ? 1.25 : 0.25);
    const set = (angle, out) => {
      this._q.setFromAxisAngle(this._y, angle).premultiply(this._tilt).premultiply(this.extra);
      out.setFromMatrix4(this._m.makeRotationFromQuaternion(this._q));
    };
    set(this.cloudAngle, this.uniforms.uCloudSpin.value);
    set(this.angle, this.uniforms.uSpin.value);
    this.quaternion.copy(this._q);
  }

  /** Putar planet pada sumbu dunia `axis` (satuan) sebesar `angle` radian; berlaku di update berikutnya. */
  turnAbout(axis, angle) {
    this.extra.premultiply(this._e.setFromAxisAngle(axis, angle)).normalize();
  }

  // ---- Dipakai fase siang/malam ----

  /** Arah dunia (satuan) dari sebuah titik lat/lon di planet, mengikuti putaran planet. */
  directionOf(lat, lon) {
    return new THREE.Vector3(...toDirection(lat, lon)).applyQuaternion(this.quaternion);
  }

  /** Tinggi matahari di arah dunia itu: 1 tengah hari, 0 senja, -1 tengah malam. */
  daylight(direction) {
    return direction.dot(this._q2().copy(this.sun).sub(direction).normalize());
  }
  _q2() { return this._v || (this._v = new THREE.Vector3()); }

  /** Semua benua beserta posisi dan keadaan siang/malamnya saat ini. */
  regions() {
    return this.list.map(r => {
      const direction = this.directionOf(r.lat, r.lon), daylight = this.daylight(direction);
      return { ...r, direction, daylight, side: daylight >= 0 ? 'day' : 'night' };
    });
  }
}
