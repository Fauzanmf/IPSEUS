import * as THREE from 'three';
import { TONE } from './glsl.js';
import { REGIONS, toDirection } from './regions.js';

const WORLD_VERT = /* glsl */`
varying vec3 vW;
void main(){ vec4 w = modelMatrix*vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }
`;

const SURFACE = /* glsl */`
${TONE}
uniform samplerCube uAlbedo, uRelief, uClouds;
uniform mat3 uSpin, uCloudSpin;   // lokal -> dunia
uniform vec3 uSun;
varying vec3 vW;
void main(){
  vec3 N = normalize(vW), V = normalize(cameraPosition - vW), L = normalize(uSun - vW);
  vec3 d = N*uSpin;               // dunia -> lokal (transpose)
  vec4 al = textureCube(uAlbedo, d); vec3 base = al.rgb*al.rgb; float water = al.a;
  vec4 re = textureCube(uRelief, d);
  vec3 n = normalize(uSpin*(re.rgb*2.0 - 1.0));
  float cloud = textureCube(uClouds, N*uCloudSpin).r;
  float shade = textureCube(uClouds, normalize(N + L*0.014)*uCloudSpin).r;

  float s = dot(N, L);                          // tinggi matahari: > 0 siang, < 0 malam
  float day = smoothstep(-0.10, 0.22, s);
  vec3 sun = mix(vec3(1.0, 0.36, 0.13), vec3(1.0, 0.96, 0.90), smoothstep(-0.02, 0.34, s))*1.75;
  float lit = max(dot(n, L), 0.0)*smoothstep(-0.06, 0.06, s);
  float soft = max(s*0.94 + 0.06, 0.0);         // awan sedikit lebih lama kena cahaya

  vec3 col = base*(sun*lit*(1.0 - 0.6*shade) + vec3(0.05, 0.08, 0.14)*day);
  vec3 H = normalize(L + V);
  float nh = max(dot(N, H), 0.0);
  col += water*sun*(pow(nh, 420.0)*0.7 + pow(nh, 60.0)*0.05)*smoothstep(0.0, 0.2, s)*(1.0 - cloud);
  col = mix(col, vec3(0.82, 0.86, 0.92)*sun*soft*0.78, cloud*0.93);

  // Sisi malam: cahaya bintang tipis dan lampu kota.
  float night = 1.0 - day;
  col += night*mix(base/(1.0 + 4.0*base.g)*vec3(0.085, 0.125, 0.21) + vec3(0.0006, 0.0012, 0.003), vec3(0.008, 0.012, 0.022), cloud*0.8);
  col += night*re.a*(1.0 - 0.85*cloud)*vec3(1.0, 0.60, 0.26)*1.15;

  // Udara di atas permukaan, menebal ke tepi planet.
  float edge = pow(1.0 - max(dot(N, V), 0.0), 3.2);
  vec3 air = mix(vec3(0.95, 0.33, 0.12), vec3(0.20, 0.50, 1.0), smoothstep(-0.05, 0.28, s));
  col = mix(col, air*0.9*smoothstep(-0.14, 0.45, s), clamp(edge*0.95 + 0.045, 0.0, 1.0)*smoothstep(-0.12, 0.12, s));
  gl_FragColor = vec4(tone(col), 1.0);
}
`;

const AIR = /* glsl */`
uniform vec3 uSun; uniform float uTop;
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
  vec3 c = mix(vec3(1.0, 0.42, 0.16), vec3(0.24, 0.55, 1.0), smoothstep(-0.12, 0.25, s));
  c = c*glow*(0.95 + forward*1.6) + vec3(0.02, 0.04, 0.09);
  gl_FragColor = vec4(c*density, 1.0);
}
`;

const DAY_SECONDS = 420;      // satu putaran planet pada porosnya
const TILT = 0.36;

export class Planet {
  constructor(tex, sun) {
    this.sun = sun;                       // THREE.Vector3, posisi matahari
    this.group = new THREE.Group();
    this.angle = 0; this.cloudAngle = 0;
    this.quaternion = new THREE.Quaternion();
    this._tilt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), TILT);
    this._q = new THREE.Quaternion(); this._m = new THREE.Matrix4();
    this._y = new THREE.Vector3(0, 1, 0);

    this.uniforms = {
      uAlbedo: { value: tex.albedo }, uRelief: { value: tex.relief }, uClouds: { value: tex.clouds },
      uSpin: { value: new THREE.Matrix3() }, uCloudSpin: { value: new THREE.Matrix3() },
      uSun: { value: sun },
    };
    this.group.add(new THREE.Mesh(
      new THREE.SphereGeometry(1, 160, 100),
      new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: WORLD_VERT, fragmentShader: SURFACE }),
    ));
    const top = 1.11;
    const air = new THREE.Mesh(
      new THREE.SphereGeometry(top, 128, 80),
      new THREE.ShaderMaterial({
        uniforms: { uSun: { value: sun }, uTop: { value: top } },
        vertexShader: WORLD_VERT, fragmentShader: AIR,
        side: THREE.BackSide, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
      }),
    );
    air.renderOrder = 2;
    this.group.add(air);
    this.update(0);
  }

  update(dt) {
    this.angle += dt * Math.PI * 2 / DAY_SECONDS;
    this.cloudAngle += dt * Math.PI * 2 / DAY_SECONDS * 1.25;
    const set = (angle, out) => {
      this._q.setFromAxisAngle(this._y, angle).premultiply(this._tilt);
      out.setFromMatrix4(this._m.makeRotationFromQuaternion(this._q));
    };
    set(this.cloudAngle, this.uniforms.uCloudSpin.value);
    set(this.angle, this.uniforms.uSpin.value);
    this.quaternion.copy(this._q);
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
    return REGIONS.map(r => {
      const direction = this.directionOf(r.lat, r.lon), daylight = this.daylight(direction);
      return { ...r, direction, daylight, side: daylight >= 0 ? 'day' : 'night' };
    });
  }
}
