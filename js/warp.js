// Garis cahaya antarplanet: shader layar penuh yang digambar di atas adegan.
// Beberapa bintang melesat lurus dari tengah layar dan memanjang menjadi garis cahaya (dengan sedikit
// pecahan warna di ujungnya), lalu cahaya lembut di tengah menutupi pergantian planet.
//   k      kekuatan garis cahaya (0 = tidak terlihat)
//   speed  panjang garis dan kecepatan bintang (0..1)
//   flash  cahaya lembut di tengah layar saat planet berganti
import * as THREE from 'three';

const STREAKS = 42;

const FRAG = /* glsl */`
uniform float uTime, uK, uSpeed, uFlash;
uniform vec2 uRes;
uniform vec3 uTint;
varying vec2 vUv;
float hash(float n){ return fract(sin(n)*43758.5453123); }
void main(){
  vec2 p = (vUv - 0.5)*vec2(uRes.x/uRes.y, 1.0)*2.0;
  float r = length(p), px = 2.0/uRes.y;                  // px: satu piksel layar
  vec3 col = vec3(0.0);
  for (int i = 0; i < ${STREAKS}; i++){
    float fi = float(i);
    float h1 = hash(fi*1.37 + 0.5), h2 = hash(fi*7.13 + 3.1), h3 = hash(fi*3.71 + 9.2);
    float th = (fi + h1*0.8)/${STREAKS}.0*6.2831853;     // tersebar merata di sekeliling pusat
    vec2 dir = vec2(cos(th), sin(th));
    float t = dot(p, dir), side = abs(p.x*dir.y - p.y*dir.x);
    float z = fract(h2 + uTime*(0.3 + 0.5*h3)*(0.2 + 1.5*uSpeed));   // bintang mendekat lalu lewat
    float head = 0.1 + z*z*2.3;
    float len = (0.015 + uSpeed*(0.2 + 0.6*h3))*(0.3 + z);
    // Ujung merah sedikit tertinggal dan biru sedikit mendahului: kesan cahaya terdistorsi.
    vec3 heads = head + vec3(-1.0, 0.0, 1.0)*0.018*uSpeed*(0.4 + z);
    vec3 along = clamp((heads - t)/len, 0.0, 1.0);       // 0 di kepala, 1 di ekor
    vec3 seg = step(heads - len, vec3(t))*step(vec3(t), heads);
    float w = px*(0.7 + 1.5*z);
    float line = 1.0 - smoothstep(0.0, w, side);
    vec3 b = seg*line*pow(1.0 - along, vec3(1.6));
    float fade = smoothstep(0.0, 0.2, z)*step(0.0, t)*(0.45 + 0.7*z)*step(0.35, h1 + uSpeed*0.6);
    col += b*fade*mix(vec3(1.0, 0.97, 0.92), uTint, 0.45);
  }
  col += uTint*exp(-r*r*16.0)*0.22*uSpeed;               // titik terang kecil tempat bintang berasal
  float flash = uFlash*exp(-r*r*4.5);                    // cahaya di tengah, tidak sampai ke tepi layar
  float edge = uK*0.22*uSpeed*smoothstep(0.7, 1.7, r);   // tepi layar sedikit meredup saat melaju
  gl_FragColor = vec4(col*uK + mix(vec3(1.0, 0.98, 0.95), uTint, 0.3)*flash, clamp(edge + flash*0.8, 0.0, 1.0));
}
`;

export function createWarp() {
  const uniforms = {
    uTime: { value: 0 }, uK: { value: 0 }, uSpeed: { value: 0 }, uFlash: { value: 0 },
    uRes: { value: new THREE.Vector2(1, 1) }, uTint: { value: new THREE.Color('#9fb6ff') },
  };
  const scene = new THREE.Scene(), camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: FRAG,
    // Hasil = cahaya + adegan × (1 − alpha): garis cahaya ditambahkan, adegan di belakangnya tetap terlihat.
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    depthTest: false, depthWrite: false, transparent: true,
  }));
  quad.frustumCulled = false;
  scene.add(quad);

  return {
    uniforms,
    get visible() { return uniforms.uK.value > 0.001 || uniforms.uFlash.value > 0.001; },
    tint(color) { uniforms.uTint.value.set(color).lerp(new THREE.Color('#ffffff'), 0.25); },
    /** Gambar di atas adegan yang baru dirender. */
    render(renderer, dt) {
      if (!this.visible) return;
      uniforms.uTime.value += dt;
      renderer.getDrawingBufferSize(uniforms.uRes.value);
      const auto = renderer.autoClear;
      renderer.autoClear = false;
      renderer.render(scene, camera);
      renderer.autoClear = auto;
    },
  };
}
