// Galeri "Planet proyek": dibuka dari panel pulau Proyek. Tiap proyek publik tampil sebagai planet kecil
// yang berputar; saat disorot (kursor, fokus, atau ketukan) muncul tombol "Kunjungi planet".
import { L } from './i18n.js';
const $ = id => document.getElementById(id);

export function createGalaxy({ projects, onVisit, onPrefetch = () => {} }) {
  const root = $('galaxy'), list = $('galaxy-list'), closeBtn = $('galaxy-close');
  let back = null;

  function card(p, i) {
    const li = document.createElement('li');
    li.className = 'g-planet';
    li.style.setProperty('--c', p.color);
    li.style.setProperty('--i', i);
    const orb = document.createElement('div');
    orb.className = `orb orb-${p.id}`;
    orb.setAttribute('aria-hidden', 'true');
    orb.innerHTML = '<span class="o-glow"></span><span class="o-ring"></span><span class="o-ball"><span class="o-land"></span><span class="o-cloud"></span><span class="o-shade"></span></span>';

    const body = document.createElement('div');
    body.className = 'g-body';
    const kicker = document.createElement('p');
    kicker.className = 'g-kicker';
    kicker.textContent = p.stat ? `${L('Proyek publik', 'Public project')} · ${p.stat}` : L('Proyek publik', 'Public project');
    const h = document.createElement('h3');
    h.id = `g-${p.id}`;
    h.textContent = `Planet ${p.name}`;
    const tag = document.createElement('p');
    tag.className = 'g-tagline';
    tag.textContent = p.tagline;
    const tags = document.createElement('ul');
    tags.className = 'g-tags';
    tags.setAttribute('aria-label', L('Teknologi', 'Tech stack'));
    for (const t of p.tags) { const x = document.createElement('li'); x.textContent = t; tags.append(x); }

    const shot = document.createElement('img');
    shot.className = 'g-shot';
    shot.src = p.image;
    shot.alt = L(`Tampilan ${p.name}`, `${p.name} screenshot`);
    shot.loading = 'lazy';
    shot.width = 1100; shot.height = 600;

    const actions = document.createElement('div');
    actions.className = 'g-actions';
    const visit = document.createElement('button');
    visit.type = 'button';
    visit.className = 'g-visit';
    visit.setAttribute('aria-describedby', h.id);
    visit.innerHTML = '<svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true"><path d="M10 2.5c2.6 1.8 3.8 4.4 3.8 7.4l-1.6 3.4H7.8L6.2 9.9c0-3 1.2-5.6 3.8-7.4z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><circle cx="10" cy="8.2" r="1.5" fill="currentColor"/><path d="M8 15.4l2 2.4 2-2.4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    visit.append(L('Kunjungi planet', 'Visit planet'));
    visit.addEventListener('click', () => { close(false); onVisit(p); });
    const site = document.createElement('a');
    site.className = 'g-site';
    site.href = p.url;
    site.target = '_blank';
    site.rel = 'noopener noreferrer';
    site.textContent = p.url.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '');
    site.insertAdjacentHTML('beforeend', '<svg width="13" height="13" viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3h7v7M13 3 4 12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>');
    actions.append(visit, site);
    body.append(kicker, h, tag, tags, actions);

    li.append(orb, shot, body);
    // Planet disorot: tombol kunjungi muncul, dan teksturnya mulai dibentuk di belakang layar.
    const hot = () => { for (const o of list.children) o.classList.toggle('on', o === li); onPrefetch(p); };
    li.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') hot(); });
    li.addEventListener('focusin', hot);
    // Ketukan di layar sentuh menyorot planet; ketukan di tombolnya langsung berangkat.
    li.addEventListener('click', e => { if (!e.target.closest('a,button')) { hot(); visit.focus({ preventScroll: true }); } });
    return li;
  }

  list.replaceChildren(...projects.map(card));

  function open(from) {
    back = from || document.activeElement;
    root.hidden = false;
    root.inert = false;
    requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add('shown')));
    document.body.classList.add('touring');
    $('galaxy-title').focus({ preventScroll: true });
  }

  function close(restore = true) {
    if (root.hidden) return;
    root.classList.remove('shown');
    root.inert = true;
    document.body.classList.remove('touring');
    for (const o of list.children) o.classList.remove('on');
    setTimeout(() => { if (!root.classList.contains('shown')) root.hidden = true; }, 420);
    if (restore && back?.isConnected) back.focus({ preventScroll: true });
  }

  closeBtn.addEventListener('click', () => close());
  root.addEventListener('click', e => { if (e.target === root) close(); });
  // Escape menutup galeri dulu, sebelum hologram di belakangnya.
  addEventListener('keydown', e => { if (e.key === 'Escape' && !root.hidden) { e.stopImmediatePropagation(); close(); } }, true);

  return { open, close, get isOpen() { return !root.hidden; } };
}
