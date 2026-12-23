import * as THREE from 'three';
import { NOISE, TONE } from './glsl.js';

/** Langit: kabut galaksi di latar dan ribuan bintang pada jarak berbeda (ada paralaks saat kamera bergerak). */
export function createSky(texture, count) {
  const group = new THREE.Group();
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(900, 32, 20),
    new THREE.ShaderMaterial({
      uniforms: { uSky: { value: texture } },
      vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.0); }',
      fragmentShader: `${TONE} uniform samplerCube uSky; varying vec3 vD;
        void main(){ vec3 c = textureCube(uSky, vD).rgb;
          float dither = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5;
          gl_FragColor = vec4(tone(c*c*0.25*1.25) + dither/255.0, 1.0); }`,
      side: THREE.BackSide, depthWrite: false,
    }),
  );
  dome.renderOrder = -3;
  group.add(dome);

  // Acak dengan benih tetap supaya rasi bintangnya selalu sama.
  let seed = 20261223;
  const rnd = () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const pole = new THREE.Vector3(0.42, 0.80, -0.43).normalize();
  const tints = ['#9fbfff', '#cfdcff', '#ffffff', '#fff1dc', '#ffd2a1', '#ffb38a'].map(c => new THREE.Color(c));
  const pos = new Float32Array(count * 3), col = new Float32Array(count * 3), mag = new Float32Array(count * 2);
  const v = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    const z = rnd() * 2 - 1, a = rnd() * Math.PI * 2, s = Math.sqrt(1 - z * z);
    v.set(s * Math.cos(a), z, s * Math.sin(a));
    if (i % 2) v.addScaledVector(pole, -v.dot(pole) * (0.75 + rnd() * 0.25)).normalize();  // memadat di pita galaksi
    v.multiplyScalar(60 + Math.pow(rnd(), 0.6) * 640).toArray(pos, i * 3);
    const t = tints[Math.floor(rnd() * tints.length)];
    t.toArray(col, i * 3);
    mag[i * 2] = Math.pow(rnd(), 12);        // sedikit yang terang, banyak yang redup
    mag[i * 2 + 1] = rnd() * 6.283;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('tint', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('mag', new THREE.BufferAttribute(mag, 2));
  const uniforms = { uPx: { value: 1 }, uTime: { value: 0 } };
  const stars = new THREE.Points(geo, new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `attribute vec3 tint; attribute vec2 mag; uniform float uPx, uTime; varying vec3 vC; varying float vB;
      void main(){
        gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.0);
        gl_PointSize = (1.5 + mag.x*9.0)*uPx;
        vB = (0.32 + mag.x*1.3)*(0.86 + 0.14*sin(uTime*(0.7 + mag.y*0.35) + mag.y*9.0));
        vC = tint; }`,
    fragmentShader: `varying vec3 vC; varying float vB;
      void main(){ float r = length(gl_PointCoord - 0.5)*2.0;
        float a = exp(-r*r*5.0)*(1.0 - smoothstep(0.7, 1.0, r));
        gl_FragColor = vec4(mix(vC, vec3(1.0), a*a*0.7)*a*vB*1.5, 1.0); }`,
    blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
  }));
  stars.frustumCulled = false;
  stars.renderOrder = -2;
  group.add(stars);
  return { group, uniforms };
}

/** Matahari: bola bergolak, korona, dan silau yang padam saat tertutup planet. */
export function createSun(position, radius) {
  const group = new THREE.Group();
  group.position.copy(position);
  const time = { value: 0 }, visible = { value: 1 };
  const ball = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 48, 32),
    new THREE.ShaderMaterial({
      uniforms: { uTime: time },
      vertexShader: 'varying vec3 vO, vN, vV; void main(){ vO = normalize(position); vec4 m = modelViewMatrix*vec4(position, 1.0); vN = normalMatrix*normal; vV = -m.xyz; gl_Position = projectionMatrix*m; }',
      fragmentShader: `${NOISE}${TONE} uniform float uTime; varying vec3 vO, vN, vV;
        void main(){ float mu = max(dot(normalize(vN), normalize(vV)), 0.0);
          float g = fbm(vO*6.0 + vec3(0.0, uTime*0.05, 0.0), 4);
          vec3 c = mix(vec3(1.0, 0.42, 0.10), vec3(1.0, 0.72, 0.34), pow(mu, 0.7))*(0.8 + 1.0*mu)*(1.0 + g*1.1);
          gl_FragColor = vec4(tone(c), 1.0); }`,
    }),
  );
  group.add(ball);

  const glow = (scale, strength, over) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: { uScale: { value: radius * scale }, uK: { value: scale }, uGain: { value: strength }, uVis: over ? visible : { value: 1 } },
      vertexShader: 'uniform float uScale; varying vec2 vP; void main(){ vP = position.xy; vec4 c = modelViewMatrix*vec4(0.0, 0.0, 0.0, 1.0); c.xy += position.xy*uScale; gl_Position = projectionMatrix*c; }',
      fragmentShader: `uniform float uK, uGain, uVis; varying vec2 vP;
        void main(){ float r = length(vP), x = max(r*uK - 0.9, 0.0);
          float f = pow(1.0 - min(r, 1.0), 2.0);
          float a = (0.95*exp(-x*1.5) + 0.34*exp(-x*0.42))*f;
          vec3 c = mix(vec3(1.0, 0.45, 0.17), vec3(1.0, 0.86, 0.64), exp(-x*0.9));
          gl_FragColor = vec4(c*a*uGain*uVis, 1.0); }`,
      blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, depthTest: !over,
    }));
    m.frustumCulled = false;
    m.renderOrder = over ? 4 : 1;
    group.add(m);
  };
  glow(12, 1.0, false);
  glow(9, 0.22, true);

  const ray = new THREE.Vector3();
  return {
    group,
    update(t, camera) {
      time.value = t;
      // Seberapa banyak matahari terlihat dari kamera (planet = bola berjari-jari 1 di pusat).
      ray.copy(position).sub(camera.position).normalize();
      const along = -camera.position.dot(ray);
      const miss = Math.sqrt(Math.max(camera.position.lengthSq() - along * along, 0));
      visible.value = along > 0 ? THREE.MathUtils.smoothstep(miss, 0.97, 1.12) : 1;
    },
  };
}
