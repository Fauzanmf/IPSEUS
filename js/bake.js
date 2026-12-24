// Melukis tekstur planet dan langit di GPU satu kali saat halaman dibuka,
// ke cube map (tanpa sambungan dan tanpa distorsi di kutub).
import * as THREE from 'three';
import { NOISE } from './glsl.js';
import { REGIONS, toDirection } from './regions.js';

const FACE_DIR = /* glsl */`
uniform int uFace;
varying vec2 vP;
vec3 faceDir(vec2 p){
  if (uFace == 0) return vec3( 1.0, -p.y, -p.x);
  if (uFace == 1) return vec3(-1.0, -p.y,  p.x);
  if (uFace == 2) return vec3( p.x,  1.0,  p.y);
  if (uFace == 3) return vec3( p.x, -1.0, -p.y);
  if (uFace == 4) return vec3( p.x, -p.y,  1.0);
  return vec3(-p.x, -p.y, -1.0);
}
`;

const terrain = n => /* glsl */`
#define N ${n}
uniform vec3 uSeed;            // geseran noise per planet; salinannya di makeLandHeight (js/terrain.js)
uniform vec3 uCenter[N]; uniform float uSize[N]; uniform float uPad[N];
uniform vec3 uLow[N]; uniform vec3 uHigh[N];

// Tinggi permukaan: < 0 laut, > 0 darat. w = bobot tiap pulau.
float height(vec3 d, out float w[N]){
  vec3 q = normalize(d + 0.42*vec3(fbm(d*1.7 + 3.1 + uSeed, 3), fbm(d*1.7 + 41.7 + uSeed, 3), fbm(d*1.7 + 87.3 + uSeed, 3)));
  float best = -9.0, sum = 0.0, pad = 0.0;
  for (int i = 0; i < N; i++){
    float v = 1.0 - acos(clamp(dot(q, uCenter[i]), -1.0, 1.0)) / uSize[i];
    best = max(best, v);
    w[i] = exp(v*9.0); sum += w[i];
    pad = max(pad, 1.0 - smoothstep(0.14*uPad[i], 0.21*uPad[i], acos(clamp(dot(d, uCenter[i]), -1.0, 1.0))));
  }
  for (int i = 0; i < N; i++) w[i] /= sum;
  // Sedikit oktaf: garis pantai dan bukit membulat seperti diorama. Salinannya ada di js/terrain.js.
  float h = max(best, -0.75)*0.62 + fbm(d*3.3 + 11.0 + uSeed, 4)*0.6 - 0.03;
  float inland = smoothstep(0.02, 0.35, h);
  h += inland*(ridge(d*5.5 + 5.0 + uSeed, 3) - 0.4)*0.42;
  // Lapangan datar di tengah pulau, tempat bangunan penanda berdiri.
  return mix(h, 0.13 + 0.02*fbm(d*30.0 + uSeed, 2), pad);
}
`;

const albedo = n => /* glsl */`
${NOISE}${FACE_DIR}${terrain(n)}
uniform vec3 uSand, uSnow, uDeep, uMid, uShallow, uFoam, uIce;
// Pita rata dengan tepi tajam tapi tidak bergerigi.
float band(float x, float edge){ return smoothstep(edge - 0.004, edge + 0.004, x); }
void main(){
  vec3 d = normalize(faceDir(vP));
  float w[N]; float h = height(d, w);
  float broad = fbm(d*4.0 + 60.0, 3);
  vec3 low = vec3(0.0), high = vec3(0.0);
  for (int i = 0; i < N; i++){ low += uLow[i]*w[i]; high += uHigh[i]*w[i]; }

  // Daratan seperti maket: ketinggian dibagi lima teras berwarna rata, tiap teras diberi garis kontur tipis.
  float t = clamp((h - 0.03)/0.5, 0.0, 0.999)*5.0;
  float tier = floor(t), f = fract(t);
  vec3 land = mix(low, high, tier/4.0)*(0.94 + 0.1*broad);
  land *= 1.0 - 0.22*(1.0 - smoothstep(0.0, 0.07, f))*smoothstep(0.5, 1.0, tier);
  land = mix(uSand, land, band(h, 0.03));                          // pantai pasir
  land = mix(land, uSnow, band(h, 0.55));                            // puncak bersalju

  // Laut tiga pita: dalam, sedang, dangkal toska, lalu buih putih di garis pantai.
  vec3 sea = mix(uDeep, uMid, band(h + broad*0.05, -0.28));
  sea = mix(sea, uShallow, band(h, -0.09));
  sea = mix(sea, uFoam, band(h, -0.016));
  float isLand = band(h, 0.0);
  vec3 col = mix(sea, land, isLand);
  float ice = band(abs(d.y) - (d.y > 0.0 ? 0.90 : 0.955) + broad*0.08, 0.0);
  col = mix(col, uIce, ice);
  gl_FragColor = vec4(sqrt(clamp(col, 0.0, 1.0)), (1.0 - isLand)*(1.0 - ice));
}
`;

const relief = n => /* glsl */`
${NOISE}${FACE_DIR}${terrain(n)}
void main(){
  vec3 d = normalize(faceDir(vP));
  vec3 t = normalize(cross(abs(d.y) < 0.9 ? vec3(0,1,0) : vec3(1,0,0), d)), b = cross(d, t);
  float w[N]; const float e = 0.0016;
  float h0 = height(d, w);
  float hx = height(normalize(d + t*e), w), hy = height(normalize(d + b*e), w);
  vec2 g = vec2(max(hx, 0.0) - max(h0, 0.0), max(hy, 0.0) - max(h0, 0.0)) / e;
  vec3 n = normalize(d - (t*g.x + b*g.y)*0.09);
  // Lampu kota: menggerombol di dataran rendah, lebih padat dekat pantai.
  float zone = smoothstep(0.02, 0.26, fbm(d*7.0 + 70.0, 4) + 0.03);
  float dots = smoothstep(0.30, 0.36, noise(d*75.0));    // titik lampu bulat, bukan bintik halus
  float plain = smoothstep(0.005, 0.03, h0) * (1.0 - smoothstep(0.18, 0.42, h0));
  float lights = zone*dots*plain*(1.0 - smoothstep(0.84, 0.92, abs(d.y)));
  gl_FragColor = vec4(n*0.5 + 0.5, clamp(lights, 0.0, 1.0));
}
`;

const CLOUDS = /* glsl */`
${NOISE}${FACE_DIR}
void main(){
  vec3 d = normalize(faceDir(vP));
  vec3 s = d*vec3(1.0, 1.7, 1.0);
  vec3 q = vec3(fbm(s*2.2, 3), fbm(s*2.2 + 31.0, 3), fbm(s*2.2 + 63.0, 3));
  float n = fbm(s*2.8 + q*1.8, 4) + 0.35*fbm(d*1.6 + 9.0, 3);
  // Awan kartun: gumpalan bulat bertepi tegas; g = seberapa dalam di dalam gumpalan, untuk bayangan lembut.
  float c = smoothstep(0.19, 0.205, n);
  gl_FragColor = vec4(c, smoothstep(0.2, 0.34, n), 0.0, 1.0);
}
`;

const SKY = /* glsl */`
${NOISE}${FACE_DIR}
void main(){
  vec3 d = normalize(faceDir(vP));
  vec3 pole = normalize(vec3(0.42, 0.80, -0.43));
  float lat = dot(d, pole) + 0.16*fbm(d*2.1, 4);
  float band = exp(-lat*lat*22.0), core = exp(-lat*lat*130.0);
  float gas = 0.5 + fbm(d*3.4 + 5.0, 6)*1.3;
  float dust = smoothstep(0.42, 0.85, ridge(d*3.0 + 20.0, 6)) * core;
  vec3 col = vec3(0.0016, 0.0024, 0.0055);
  col += band*gas*vec3(0.010, 0.013, 0.024);
  col += core*gas*vec3(0.030, 0.024, 0.022);
  col += smoothstep(0.10, 0.5, fbm(d*1.8 + 50.0, 5))*vec3(0.010, 0.005, 0.016);
  col += smoothstep(0.12, 0.5, fbm(d*1.6 + 90.0, 5))*vec3(0.002, 0.009, 0.013);
  col *= 1.0 - 0.75*dust;
  gl_FragColor = vec4(sqrt(col*4.0), 1.0);   // dibaca kembali: c*c/4
}
`;

// Warna laut, pantai, dan salju planet Ipseus (sRGB 0..1, ditulis seperti di shader aslinya).
export const EARTHLIKE = {
  sand: [0.93, 0.80, 0.55], snow: [0.95, 0.97, 1.0], ice: [0.92, 0.97, 1.0],
  deep: [0.03, 0.14, 0.38], mid: [0.04, 0.27, 0.58], shallow: [0.12, 0.60, 0.66], foam: [0.88, 0.97, 0.96],
};

/**
 * Mengembalikan { albedo, relief, clouds, sky }. Satu sisi kubus per frame supaya halaman tidak macet.
 * Planet lain: `regions` (pulau), `seed` (geseran noise), `palette` (warna laut dan pantai, lihat EARTHLIKE),
 * `only` (misalnya ['albedo', 'relief'] untuk memakai awan dan langit planet Ipseus).
 */
export async function bakeTextures(renderer, size, onProgress = () => {}, { regions = REGIONS, seed = [0, 0, 0], palette = {}, only } = {}) {
  const scene = new THREE.Scene(), cam = new THREE.Camera();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  scene.add(quad);

  const linear = c => { const k = new THREE.Color(c); return new THREE.Vector3(k.r, k.g, k.b); };
  const colors = { ...EARTHLIKE, ...palette };
  // Angka [r, g, b] dipakai apa adanya (sama seperti konstanta shader), warna hex diubah ke linear.
  const vec = c => ({ value: Array.isArray(c) ? new THREE.Vector3(...c) : linear(c) });
  const terrain = {
    uSeed: { value: new THREE.Vector3(...seed) },
    uCenter: { value: regions.map(r => new THREE.Vector3(...toDirection(r.lat, r.lon))) },
    uSize: { value: regions.map(r => r.size) },
    uPad: { value: regions.map(r => r.scale || 1) },
    uLow: { value: regions.map(r => linear(r.low)) },
    uHigh: { value: regions.map(r => linear(r.high)) },
  };
  const paint = {
    ...terrain,
    uSand: vec(colors.sand), uSnow: vec(colors.snow), uIce: vec(colors.ice),
    uDeep: vec(colors.deep), uMid: vec(colors.mid), uShallow: vec(colors.shallow), uFoam: vec(colors.foam),
  };
  const n = regions.length;
  const jobs = [
    ['albedo', albedo(n), size, paint],
    ['relief', relief(n), size, terrain],
    ['clouds', CLOUDS, Math.min(size, 1024), {}],
    ['sky', SKY, Math.min(size, 1024), {}],
  ].filter(([name]) => !only || only.includes(name));
  const out = {};
  let done = 0;
  for (const [name, fragmentShader, px, uniforms] of jobs) {
    const target = new THREE.WebGLCubeRenderTarget(px, {
      generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter,
      magFilter: THREE.LinearFilter, depthBuffer: false,
    });
    target.texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    quad.material = new THREE.ShaderMaterial({
      uniforms: { ...uniforms, uFace: { value: 0 } },
      vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader, depthTest: false, depthWrite: false, blending: THREE.NoBlending,
    });
    for (let face = 0; face < 6; face++) {
      quad.material.uniforms.uFace.value = face;
      renderer.setRenderTarget(target, face);
      renderer.render(scene, cam);
      renderer.setRenderTarget(null);
      onProgress(++done / (jobs.length * 6));
      await new Promise(r => setTimeout(r));
    }
    quad.material.dispose();
    out[name] = target.texture;
  }
  quad.geometry.dispose();
  return out;
}
