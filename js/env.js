// Isi pulau dibaca dari file .env di folder situs (cadangan: .env.example).
// Situs ini statis, jadi file itu diunduh oleh browser: semua nilainya terlihat oleh pengunjung.
// Jangan simpan kata sandi, token, atau kunci API di sana.

/** Mengunduh .env, atau .env.example kalau .env tidak ada. Hasil: { source, vars: Map }. */
export async function loadEnv(files = ['.env', '.env.example']) {
  for (const file of files) {
    try {
      const res = await fetch(file, { cache: 'no-store' });
      if (!res.ok) continue;
      const text = await res.text();
      if (/^\s*</.test(text)) continue;          // server mengembalikan halaman HTML, bukan file env
      return { source: file, vars: parseEnv(text) };
    } catch { /* coba file berikutnya */ }
  }
  return { source: null, vars: new Map() };
}

/** Format dotenv sederhana: KUNCI=nilai, komentar #, nilai boleh dalam tanda kutip. */
export function parseEnv(text) {
  const vars = new Map();
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const m = line.match(/^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
    if (!m) continue;
    let value = m[2];
    const dq = value.match(/^"((?:[^"\\]|\\.)*)"/), sq = value.match(/^'([^']*)'/);
    if (dq) value = dq[1].replace(/\\(.)/g, (_, c) => (c === 'n' ? '\n' : c));
    else if (sq) value = sq[1];
    else value = value.replace(/\s+#.*$/, '').trim();
    vars.set(m[1], value);
  }
  return vars;
}

// Singkatan yang tetap ditulis kapital saat kunci diubah menjadi label.
const KEEP = new Set(['SD', 'SMP', 'SMA', 'SMK', 'D3', 'D4', 'S1', 'S2', 'S3', 'IT', 'AI', 'UI', 'UX', 'CV', 'API', 'URL']);

/** Label dari kunci: TEMPAT_LAHIR -> "Tempat lahir". Kunci berhuruf kecil dipakai apa adanya. */
export function labelOf(key) {
  const words = key.split('_').filter(Boolean);
  if (/[a-z]/.test(key)) return words.join(' ');
  const text = words.map(w => (KEEP.has(w) ? w : w.toLowerCase())).join(' ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Baris milik satu pulau, urut sesuai file: [[label, nilai], ...]. */
export function entries(vars, prefix) {
  const out = [];
  for (const [key, value] of vars) {
    if (key.startsWith(prefix + '_') && value) out.push([labelOf(key.slice(prefix.length + 1)), value]);
  }
  return out;
}
