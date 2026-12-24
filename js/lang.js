// Bahasa situs: Indonesia (id) atau Inggris (en). Skrip biasa (bukan modul) yang dimuat di akhir <body>,
// sebelum js/main.js, supaya teks layar pembuka sudah diterjemahkan sebelum halaman pertama kali tampil.
//   ?lang=en / ?lang=id   pilih bahasa (diingat di localStorage)
//   tanpa pilihan         ikut bahasa browser: Indonesia untuk id, Inggris untuk yang lain
// Teks HTML statis diterjemahkan dari atribut: data-en (isi teks), data-en-label (aria-label), data-en-title (title).
(function () {
  var KEY = 'ipseus-lang';
  var asked = new URLSearchParams(location.search).get('lang');
  var saved = null;
  try { saved = localStorage.getItem(KEY); } catch (e) { /* mode privat */ }
  var lang = asked === 'en' || asked === 'id' ? asked
    : saved === 'en' || saved === 'id' ? saved
    : /^id\b/i.test(navigator.language || '') ? 'id' : 'en';
  if (asked === lang) { try { localStorage.setItem(KEY, lang); } catch (e) { /* abaikan */ } }
  window.IPSEUS_LANG = lang;
  document.documentElement.lang = lang;

  if (lang === 'en') {
    document.querySelectorAll('[data-en]').forEach(function (el) { el.textContent = el.dataset.en; });
    document.querySelectorAll('[data-en-label]').forEach(function (el) { el.setAttribute('aria-label', el.dataset.enLabel); });
    document.querySelectorAll('[data-en-title]').forEach(function (el) { el.title = el.dataset.enTitle; });
  }

  // Tombol ganti bahasa: simpan pilihan, lalu muat ulang dengan ?lang= supaya seluruh isi ikut berganti.
  var btn = document.getElementById('lang');
  if (btn) {
    var other = lang === 'en' ? 'id' : 'en';
    btn.textContent = other.toUpperCase();
    btn.setAttribute('aria-label', lang === 'en' ? 'Baca dalam bahasa Indonesia' : 'Read in English');
    btn.setAttribute('lang', other);
    btn.addEventListener('click', function () {
      try { localStorage.setItem(KEY, other); } catch (e) { /* abaikan */ }
      var url = new URL(location.href);
      url.searchParams.set('lang', other);
      location.replace(url);
    });
  }
})();
