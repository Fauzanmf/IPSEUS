// Meringkas state.json Kantor Digital (dibaca dari stdin) menjadi statistik publik untuk planet Kantor Digital.
// Hanya angka agregat, nama akun publik, dan tautan video yang sudah tayang. Token dan log tidak ikut.
//   ssh ... 'cat state.json' | node scripts/kantor-stats.mjs > data/kantor-digital.json
const chunks = [];
for await (const c of process.stdin) chunks.push(c);
const state = JSON.parse(Buffer.concat(chunks).toString('utf8'));

const NAME = { youtube: 'YouTube', tiktok: 'TikTok', facebook: 'Facebook', instagram: 'Instagram' };
const platforms = {};
const plat = p => (platforms[p] ||= { name: NAME[p] || p, views: 0, likes: 0, comments: 0, videos: 0, accounts: [] });

const divisions = (state.divisions || []).map(d => {
  const accounts = Object.entries(d.social?.accounts || {})
    .filter(([, a]) => a && a.connected)
    .map(([p, a]) => ({ platform: p, name: a.name || '' }));
  for (const a of accounts) if (a.name && !plat(a.platform).accounts.includes(a.name)) plat(a.platform).accounts.push(a.name);
  return { id: d.id, name: d.name, niche: d.niche || '', accounts };
});

let produced = 0, published = 0, updatedAt = 0;
const videos = [];
for (const j of state.jobs || []) {
  if (j.status === 'done' && !j.external) produced++;
  const pub = j.publish;
  if (!pub) continue;
  let live = false, views = 0;
  const links = {};
  for (const [p, t] of Object.entries(pub.targets || {})) {
    if (t.status !== 'done') continue;
    live = true;
    const s = pub.stats?.[p] || {};
    const P = plat(p);
    P.videos++;
    P.views += s.views || 0; P.likes += s.likes || 0; P.comments += s.comments || 0;
    views += s.views || 0;
    if (t.url) links[p] = t.url;
    updatedAt = Math.max(updatedAt, s.updatedAt || 0);
  }
  if (!live) continue;
  published++;
  const div = divisions.find(d => d.id === j.divisionId);
  videos.push({ title: (j.title || j.topic || '').slice(0, 90), division: div?.name || '', views, links });
}

const total = Object.values(platforms).reduce((a, p) => ({
  views: a.views + p.views, likes: a.likes + p.likes, comments: a.comments + p.comments,
}), { views: 0, likes: 0, comments: 0 });

process.stdout.write(JSON.stringify({
  syncedAt: new Date().toISOString(),
  statsUpdatedAt: updatedAt ? new Date(updatedAt).toISOString() : null,
  company: { name: state.settings?.company?.name || '', tagline: state.settings?.company?.tagline || '' },
  divisions: divisions.map(({ id, ...d }) => d),
  produced, published, total,
  platforms: Object.fromEntries(Object.entries(platforms).filter(([, p]) => p.videos || p.accounts.length)),
  top: videos.sort((a, b) => b.views - a.views).slice(0, 5),
}, null, 2) + '\n');
