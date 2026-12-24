// Bahasa aktif, dipilih oleh js/lang.js sebelum modul dimuat.
export const lang = window.IPSEUS_LANG === 'en' ? 'en' : 'id';
export const en = lang === 'en';

/** Teks dalam bahasa aktif: L('Indonesia', 'English'). */
export const L = (id, english) => (en ? english : id);

/** File isi pulau untuk bahasa aktif, lalu cadangannya. */
export const ENV_FILES = en ? ['.env.en', '.env', '.env.example'] : ['.env', '.env.example'];
