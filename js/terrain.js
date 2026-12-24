// Salinan JavaScript dari fungsi tinggi permukaan di js/bake.js (TERRAIN), untuk tahu di mana daratan
// tanpa membaca balik tekstur dari GPU. Dipakai untuk menaruh dekorasi kecil di atas pulau.
// Kalau rumus di bake.js berubah, ubah juga di sini.
import { REGIONS, toDirection } from './regions.js';


function pcg3(x, y, z) {
  x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
  y = (Math.imul(y, 1664525) + 1013904223) >>> 0;
  z = (Math.imul(z, 1664525) + 1013904223) >>> 0;
  x = (x + Math.imul(y, z)) >>> 0; y = (y + Math.imul(z, x)) >>> 0; z = (z + Math.imul(x, y)) >>> 0;
  x = (x ^ (x >>> 16)) >>> 0; y = (y ^ (y >>> 16)) >>> 0; z = (z ^ (z >>> 16)) >>> 0;
  x = (x + Math.imul(y, z)) >>> 0; y = (y + Math.imul(z, x)) >>> 0; z = (z + Math.imul(x, y)) >>> 0;
  return [x, y, z];
}

function corner(ix, iy, iz, ox, oy, oz, fx, fy, fz) {
  const h = pcg3((ix + ox + 32768) >>> 0, (iy + oy + 32768) >>> 0, (iz + oz + 32768) >>> 0);
  const g = h.map(v => (v & 0xffff) / 65535 * 2 - 1);
  return g[0] * (fx - ox) + g[1] * (fy - oy) + g[2] * (fz - oz);
}

const fade = t => t * t * t * (t * (t * 6 - 15) + 10);
const mix = (a, b, t) => a + (b - a) * t;
const smoothstep = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };

function noise(px, py, pz) {
  const ix = Math.floor(px), iy = Math.floor(py), iz = Math.floor(pz);
  const fx = px - ix, fy = py - iy, fz = pz - iz;
  const u = fade(fx), v = fade(fy), w = fade(fz);
  const c = (ox, oy, oz) => corner(ix, iy, iz, ox, oy, oz, fx, fy, fz);
  return mix(
    mix(mix(c(0, 0, 0), c(1, 0, 0), u), mix(c(0, 1, 0), c(1, 1, 0), u), v),
    mix(mix(c(0, 0, 1), c(1, 0, 1), u), mix(c(0, 1, 1), c(1, 1, 1), u), v), w);
}

function fbm(x, y, z, oct) {
  let a = 0.5, s = 0;
  for (let i = 0; i < oct; i++) { s += a * noise(x, y, z); x = x * 2.03 + 17.3; y = y * 2.03 + 17.3; z = z * 2.03 + 17.3; a *= 0.5; }
  return s;
}

function ridge(x, y, z, oct) {
  let a = 0.5, s = 0;
  for (let i = 0; i < oct; i++) { const n = 1 - Math.abs(noise(x, y, z)) * 2; s += a * n * n; x = x * 2.07 + 9.1; y = y * 2.07 + 9.1; z = z * 2.07 + 9.1; a *= 0.5; }
  return s;
}

const angle = (a, b) => Math.acos(Math.min(Math.max(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1), 1));

/**
 * Fungsi tinggi permukaan untuk satu planet: `regions` = pulau-pulaunya, `seed` = geseran noise [x, y, z]
 * (sama dengan uSeed di bake.js). Hasil: d -> tinggi; < 0 laut, > 0 darat.
 */
export function makeLandHeight(regions = REGIONS, seed = [0, 0, 0]) {
  const centers = regions.map(r => toDirection(r.lat, r.lon));
  const [sx, sy, sz] = seed;
  return function landHeight([x, y, z]) {
    const s = 1.7;
    let qx = x + 0.42 * fbm(x * s + 3.1 + sx, y * s + 3.1 + sy, z * s + 3.1 + sz, 3);
    let qy = y + 0.42 * fbm(x * s + 41.7 + sx, y * s + 41.7 + sy, z * s + 41.7 + sz, 3);
    let qz = z + 0.42 * fbm(x * s + 87.3 + sx, y * s + 87.3 + sy, z * s + 87.3 + sz, 3);
    const l = Math.hypot(qx, qy, qz); qx /= l; qy /= l; qz /= l;
    let best = -9, pad = 0;
    regions.forEach((r, i) => {
      best = Math.max(best, 1 - angle([qx, qy, qz], centers[i]) / r.size);
      const k = r.scale || 1;   // lapangan bangunan ikut mengecil di pulau kecil
      pad = Math.max(pad, 1 - smoothstep(0.14 * k, 0.21 * k, angle([x, y, z], centers[i])));
    });
    let h = Math.max(best, -0.75) * 0.62 + fbm(x * 3.3 + 11 + sx, y * 3.3 + 11 + sy, z * 3.3 + 11 + sz, 4) * 0.6 - 0.03;
    h += smoothstep(0.02, 0.35, h) * (ridge(x * 5.5 + 5 + sx, y * 5.5 + 5 + sy, z * 5.5 + 5 + sz, 3) - 0.4) * 0.42;
    return mix(h, 0.13 + 0.02 * fbm(x * 30 + sx, y * 30 + sy, z * 30 + sz, 2), pad);
  };
}

/** Tinggi permukaan planet Ipseus di arah satuan d (koordinat lokal planet): < 0 laut, > 0 darat. */
export const landHeight = makeLandHeight();
