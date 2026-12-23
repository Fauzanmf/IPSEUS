// Potongan shader yang dipakai bersama.
export const NOISE = /* glsl */`
uvec3 pcg3(uvec3 v){
  v = v * 1664525u + 1013904223u;
  v.x += v.y*v.z; v.y += v.z*v.x; v.z += v.x*v.y;
  v ^= v >> 16u;
  v.x += v.y*v.z; v.y += v.z*v.x; v.z += v.x*v.y;
  return v;
}
vec3 hash3(ivec3 p){ return vec3(pcg3(uvec3(p + 32768)) & 0xffffu) / 65535.0; }
float corner(ivec3 i, ivec3 o, vec3 f){ return dot(hash3(i + o)*2.0 - 1.0, f - vec3(o)); }
float noise(vec3 p){
  vec3 fl = floor(p); ivec3 i = ivec3(fl); vec3 f = p - fl;
  vec3 u = f*f*f*(f*(f*6.0 - 15.0) + 10.0);
  return mix(
    mix(mix(corner(i,ivec3(0,0,0),f), corner(i,ivec3(1,0,0),f), u.x),
        mix(corner(i,ivec3(0,1,0),f), corner(i,ivec3(1,1,0),f), u.x), u.y),
    mix(mix(corner(i,ivec3(0,0,1),f), corner(i,ivec3(1,0,1),f), u.x),
        mix(corner(i,ivec3(0,1,1),f), corner(i,ivec3(1,1,1),f), u.x), u.y), u.z);
}
float fbm(vec3 p, int oct){
  float a = 0.5, s = 0.0;
  for (int i = 0; i < oct; i++){ s += a*noise(p); p = p*2.03 + 17.3; a *= 0.5; }
  return s;
}
float ridge(vec3 p, int oct){
  float a = 0.5, s = 0.0;
  for (int i = 0; i < oct; i++){ float n = 1.0 - abs(noise(p))*2.0; s += a*n*n; p = p*2.07 + 9.1; a *= 0.5; }
  return s;
}
`;

export const TONE = /* glsl */`
vec3 tone(vec3 c){
  c = (c*(2.51*c + 0.03)) / (c*(2.43*c + 0.59) + 0.14);
  return pow(clamp(c, 0.0, 1.0), vec3(1.0/2.2));
}
`;
