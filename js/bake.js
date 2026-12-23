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

const TERRAIN = /* glsl */`
#define N ${REGIONS.length}
uniform vec3 uCenter[N]; uniform float uSize[N];
uniform vec3 uLow[N]; uniform vec3 uHigh[N];

// Tinggi permukaan: < 0 laut, > 0 darat. w = bobot tiap benua.
float height(vec3 d, out float w[N]){
  vec3 q = normalize(d + 0.42*vec3(fbm(d*1.7 + 3.1, 4), fbm(d*1.7 + 41.7, 4), fbm(d*1.7 + 87.3, 4)));
  float best = -9.0, sum = 0.0;
  for (int i = 0; i < N; i++){
    float v = 1.0 - acos(clamp(dot(q, uCenter[i]), -1.0, 1.0)) / uSize[i];
    best = max(best, v);
    w[i] = exp(v*9.0); sum += w[i];
  }
  for (int i = 0; i < N; i++) w[i] /= sum;
  float h = max(best, -0.75)*0.62 + fbm(d*3.3 + 11.0, 7)*0.85 + 0.02;
  float inland = smoothstep(0.02, 0.35, h);
  return h + inland*(ridge(d*5.5 + 5.0, 6) - 0.45)*0.42;
}
`;

const ALBEDO = /* glsl */`
${NOISE}${FACE_DIR}${TERRAIN}
void main(){
  vec3 d = normalize(faceDir(vP));
  float w[N]; float h = height(d, w);
  float fine = fbm(d*22.0, 5), broad = fbm(d*6.0 + 60.0, 4);
  vec3 low = vec3(0.0), high = vec3(0.0);
  for (int i = 0; i < N; i++){ low += uLow[i]*w[i]; high += uHigh[i]*w[i]; }
  vec3 land = mix(low, high, smoothstep(0.12, 0.5, h + broad*0.35));
  land *= 1.0 + fine*0.8 + broad*0.45;
  land = mix(land, vec3(0.62, 0.52, 0.36), (1.0 - smoothstep(0.0, 0.035, h))*0.55);
  land = mix(land, vec3(0.88, 0.92, 0.95), smoothstep(0.55, 0.72, h + fine*0.2));
  vec3 sea = mix(vec3(0.004, 0.022, 0.062), vec3(0.012, 0.085, 0.15), smoothstep(-0.45, -0.08, h + broad*0.1));
  sea = mix(sea, vec3(0.06, 0.32, 0.36), smoothstep(-0.075, 0.0, h));
  float isLand = smoothstep(-0.004, 0.004, h);
  vec3 col = mix(sea, land, isLand);
  float ice = smoothstep(0.0, 0.04, abs(d.y) - (d.y > 0.0 ? 0.90 : 0.955) + fine*0.06 + broad*0.09);
  col = mix(col, vec3(0.86, 0.92, 0.96), ice);
  gl_FragColor = vec4(sqrt(clamp(col, 0.0, 1.0)), (1.0 - isLand)*(1.0 - ice));
}
`;

const RELIEF = /* glsl */`
${NOISE}${FACE_DIR}${TERRAIN}
void main(){
  vec3 d = normalize(faceDir(vP));
  vec3 t = normalize(cross(abs(d.y) < 0.9 ? vec3(0,1,0) : vec3(1,0,0), d)), b = cross(d, t);
  float w[N]; const float e = 0.0016;
  float h0 = height(d, w);
  float hx = height(normalize(d + t*e), w), hy = height(normalize(d + b*e), w);
  vec2 g = vec2(max(hx, 0.0) - max(h0, 0.0), max(hy, 0.0) - max(h0, 0.0)) / e;
  vec3 n = normalize(d - (t*g.x + b*g.y)*0.13);
  // Lampu kota: menggerombol di dataran rendah, lebih padat dekat pantai.
  float zone = smoothstep(0.02, 0.26, fbm(d*7.0 + 70.0, 4) + 0.03);
  float dots = smoothstep(0.16, 0.42, noise(d*130.0)) + 0.8*smoothstep(0.2, 0.45, noise(d*270.0));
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
  vec3 q = vec3(fbm(s*2.2, 4), fbm(s*2.2 + 31.0, 4), fbm(s*2.2 + 63.0, 4));
  float n = fbm(s*2.6 + q*2.6, 7) + 0.35*fbm(d*1.6 + 9.0, 3);
  float c = smoothstep(-0.03, 0.40, n);
  gl_FragColor = vec4(c, 0.0, 0.0, 1.0);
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

/** Mengembalikan { albedo, relief, clouds, sky }. Satu sisi kubus per frame supaya halaman tidak macet. */
export async function bakeTextures(renderer, size, onProgress) {
  const scene = new THREE.Scene(), cam = new THREE.Camera();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  scene.add(quad);

  const linear = c => { const k = new THREE.Color(c); return new THREE.Vector3(k.r, k.g, k.b); };
  const terrain = {
    uCenter: { value: REGIONS.map(r => new THREE.Vector3(...toDirection(r.lat, r.lon))) },
    uSize: { value: REGIONS.map(r => r.size) },
    uLow: { value: REGIONS.map(r => linear(r.low)) },
    uHigh: { value: REGIONS.map(r => linear(r.high)) },
  };
  const jobs = [
    ['albedo', ALBEDO, size, terrain],
    ['relief', RELIEF, size, terrain],
    ['clouds', CLOUDS, Math.min(size, 1024), {}],
    ['sky', SKY, Math.min(size, 1024), {}],
  ];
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
