import { L } from './i18n.js';

// Setiap pulau = satu bagian info tentang pemilik situs, ditandai bangunan khasnya.
//   title    nama pulau di label
//   heading  judul panel info
//   mark     nama bangunan penanda
//   landmark model 3D di js/landmarks.js
//   env      awalan kunci di file .env (PROFIL_NAMA, PROFIL_DOMISILI, ...)
//   chips    tampilkan nilai berkoma sebagai daftar tag
//   entry    setiap baris tampil sebagai entri bertingkat dengan pola yang sama:
//            'role'    jabatan > tempat > lokasi · periode > poin
//            'project' nama proyek > deskripsi > poin > teknologi
// lat/lon dalam derajat, size = jari-jari pulau dalam radian, low/high = warna dataran dan gunung,
// Bangunan menghadap ke selatan; isi yaw (radian, opsional) untuk memutarnya.
// Pulau kecil (minor) berisi info pendukung, diletakkan di dekat pulau utama yang berkaitan (near).
//   scale    ukuran bangunan, lapangan, dan dekorasinya (1 = ukuran dasar model; pulau utama 1.2)
// Rute yang menghubungkan pulau kecil dengan pulau utamanya ada di ROUTES di bawah.
export const REGIONS = [
  { id: 'profil',     title: L('Profil', 'Profile'), heading: L('Data diri', 'About me'), mark: L('Patung Diri', 'Self Statue'),    landmark: 'statue',     env: 'PROFIL',
    lat: 21,  lon: -1,    size: 0.47, scale: 1.2, low: '#3f8f3a', high: '#8c9a58' },
  { id: 'pengalaman', title: L('Pengalaman', 'Experience'), heading: L('Perjalanan karier', 'Career path'), mark: L('Gedung Kantor', 'Office Tower'),  landmark: 'office',     env: 'PENGALAMAN', entry: 'role',
    lat: -21, lon: 90,    size: 0.44, scale: 1.2, low: '#d9a35f', high: '#b06a3a' },
  { id: 'proyek',     title: L('Proyek', 'Projects'), heading: L('Yang sudah saya buat', 'Things I have built'), mark: L('Stasiun Antariksa', 'Space Station'), landmark: 'station',    env: 'PROYEK', galaxy: true, entry: 'project',
    lat: 35,  lon: -93,   size: 0.42, scale: 1.2, low: '#c4d4de', high: '#eef4f8' },
  { id: 'keahlian',   title: L('Keahlian', 'Skills'), heading: L('Keahlian', 'Skills'), mark: 'Dojo',           landmark: 'dojo',       env: 'KEAHLIAN',
    lat: 18,  lon: -179,  size: 0.43, scale: 1.2, low: '#6b4034', high: '#c2552f', chips: true },
  { id: 'pendidikan', title: L('Pendidikan', 'Education'), heading: L('Riwayat pendidikan', 'Education'), mark: L('Sekolah', 'School'),        landmark: 'school',     env: 'PENDIDIKAN', entry: 'role',
    lat: -25, lon: -134,  size: 0.47, scale: 1.2, low: '#c2b25a', high: '#8a7840' },
  { id: 'kontak',     title: L('Kontak', 'Contact'), heading: L('Hubungi saya', 'Get in touch'), mark: L('Menara Pemancar', 'Radio Tower'), landmark: 'radio', env: 'KONTAK',
    lat: -19, lon: -73,   size: 0.43, scale: 1.2, low: '#3fa05a', high: '#2e7550' },

  // ---- Pulau kecil ----
  { id: 'pencapaian', title: L('Pencapaian', 'Impact'), heading: L('Angka yang saya banggakan', 'Numbers I am proud of'), mark: L('Tugu Piala', 'Trophy Monument'),  landmark: 'trophy',   env: 'PENCAPAIAN',
    minor: true, near: ['pengalaman'], scale: 0.78,
    lat: 25,  lon: 120,   size: 0.23, low: '#e3c766', high: '#b8913c' },
  { id: 'pelabuhan',  title: L('Pelabuhan', 'Harbor'), heading: L('Bekerja sama dengan saya', 'Working with me'), mark: L('Dermaga', 'Dock'),     landmark: 'harbor',   env: 'PELABUHAN',
    minor: true, near: ['pengalaman', 'profil'], scale: 0.78,
    lat: -23, lon: 32,    size: 0.23, low: '#8fb8a6', high: '#5d8279' },
  { id: 'klien',      title: L('Pasar Klien', 'Client Market'), heading: L('Klien freelance', 'Freelance clients'), mark: L('Kios Pasar', 'Market Stalls'),  landmark: 'market',   env: 'KLIEN',
    minor: true, near: ['profil', 'pengalaman'], scale: 0.78,
    lat: 23,  lon: 58,    size: 0.23, low: '#b8a0dc', high: '#7f6aab' },
  { id: 'tim',        title: L('Balai Tim', 'Team Hall'), heading: L('Cara saya memimpin proyek', 'How I lead projects'), mark: 'Pendopo',     landmark: 'pavilion', env: 'TIM',
    minor: true, near: ['pengalaman', 'keahlian'], scale: 0.78,
    lat: -26, lon: 149,   size: 0.23, low: '#62b3a2', high: '#3f7f74' },
  { id: 'hobi',       title: L('Hobi', 'Hobbies'), heading: L('Di luar jam kerja', 'Outside work'), mark: L('Konsol PS5', 'PS5 Console'),  landmark: 'console',  env: 'HOBI',
    minor: true, near: ['profil'], scale: 0.8, chips: true,
    lat: -25, lon: -22,   size: 0.25, low: '#e9a3bb', high: '#b9728e' },
];

// Lalu lintas antarpulau: kapal berlayar lewat laut (sembunyi saat melintas daratan),
// benda terbang melengkung di atas laut. from/to = id pulau, n = jumlah, period = detik sekali jalan.
//   ship      kapal kontainer, pelabuhan ke pulau utama
//   sail      perahu layar pedagang pasar
//   spark     bintang emas: prestasi kerja dibawa dari kantor ke tugu piala
//   plane     pesawat kertas: pesan antartim
//   drone     drone kamera: hobi memotret
export const ROUTES = [
  { from: 'pelabuhan', to: 'pengalaman', kind: 'ship',  n: 2, period: 46 },
  { from: 'pelabuhan', to: 'profil',     kind: 'ship',  n: 2, period: 52 },
  { from: 'klien',     to: 'profil',     kind: 'sail',  n: 2, period: 40 },
  { from: 'klien',     to: 'pengalaman', kind: 'sail',  n: 2, period: 44 },
  { from: 'pengalaman', to: 'pencapaian', kind: 'spark', n: 4, period: 9 },
  { from: 'tim',       to: 'pengalaman', kind: 'plane', n: 2, period: 14 },
  { from: 'tim',       to: 'keahlian',   kind: 'plane', n: 2, period: 15 },
  { from: 'hobi',      to: 'profil',     kind: 'drone', n: 1, period: 20 },
];

const RAD = Math.PI / 180;

/** Arah satuan [x, y, z] di permukaan planet untuk lat/lon. */
export function toDirection(lat, lon) {
  const c = Math.cos(lat * RAD);
  return [c * Math.sin(lon * RAD), Math.sin(lat * RAD), c * Math.cos(lon * RAD)];
}
