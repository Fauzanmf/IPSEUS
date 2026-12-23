// Setiap benua = satu bagian info tentang pemilik situs.
// Fase berikutnya: isi `section` (konten sisi siang dan sisi malam), tanpa mengubah kode planet.
//   section: { title: '...', day: '...', night: '...' }
// lat/lon dalam derajat, size = jari-jari benua dalam radian, low/high = warna dataran dan gunung.
export const REGIONS = [
  { id: 'hutan',    lat: 24,  lon: -18,  size: 0.66, low: '#2f6a35', high: '#75805a', section: null },
  { id: 'gurun',    lat: 4,   lon: 62,   size: 0.60, low: '#bd9058', high: '#94603a', section: null },
  { id: 'salju',    lat: 66,  lon: 150,  size: 0.40, low: '#b9c8d2', high: '#e8eff4', section: null },
  { id: 'vulkanik', lat: -42, lon: 14,   size: 0.50, low: '#5a3a33', high: '#a04a30', section: null },
  { id: 'sabana',   lat: -14, lon: -96,  size: 0.62, low: '#aba052', high: '#7a6a3c', section: null },
  { id: 'tropis',   lat: 2,   lon: 138,  size: 0.52, low: '#3f7f4c', high: '#2c5a44', section: null },
];

const RAD = Math.PI / 180;

/** Arah satuan [x, y, z] di permukaan planet untuk lat/lon. */
export function toDirection(lat, lon) {
  const c = Math.cos(lat * RAD);
  return [c * Math.sin(lon * RAD), Math.sin(lat * RAD), c * Math.cos(lon * RAD)];
}
