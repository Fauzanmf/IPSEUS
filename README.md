# Ipseus

An interactive 3D planet, all about me.

Ipseus (dari *ipse*, bahasa Latin untuk "diri sendiri", ditambah akhiran nama Latin *-us*) adalah situs pribadi berbentuk planet. Tiap pulau adalah satu bagian info tentang pemiliknya, ditandai bangunan khasnya.

## Fitur

- Rotasi 360° ke segala arah dengan momentum. Bintang dan matahari ikut bergeser.
- Matahari menerangi satu sisi, lampu kota menyala di sisi lainnya, dan planet berputar pada porosnya.
- Gaya diorama kartun yang serasi dengan bangunannya: daratan berteras warna rata dengan garis kontur, laut berpita toska, awan menggumpal, dan cahaya bertingkat (cel shading) yang sama di planet maupun bangunan.
- Enam pulau utama, masing-masing dengan bangunan low-poly beranimasi dan dekorasi kecil bertema di sekitarnya (taman, kota kecil, pangkalan antariksa, hutan pinus dan maple, kota sakura, tiang dan antena). Klik pulau atau labelnya untuk membuka panel info.
- Lima pulau kecil berisi info pendukung, sedikit lebih kecil dan diletakkan di dekat pulau utama yang berkaitan. Lalu lintas menghubungkannya: kapal kontainer dan perahu layar berlayar ke Profil dan Pengalaman, bintang emas terbang dari kantor ke tugu piala, pesawat kertas bolak-balik antara Balai Tim dan pulau Pengalaman serta Keahlian, dan drone kamera terbang dari pulau Hobi ke Profil.
- Arahkan kursor ke judul "Ipseus" untuk melihat arti katanya.
- Bulan CV mengorbit planet. Klik bulannya atau label "CV" di atasnya untuk mengunduh CV (PDF dari `files/`). Bulan disembunyikan selama hologram pulau terbuka.
- Dua bahasa: Indonesia dan Inggris. Tombol EN/ID di pojok kanan atas, sudah tampil sejak layar pembuka.
- Pratinjau tautan (Open Graph dan Twitter) dengan gambar `img/og.jpg`, untuk saat tautan dibagikan di LinkedIn, WhatsApp, atau email.
- Semua tekstur dan model dibuat dengan kode saat halaman dibuka, tanpa file gambar atau 3D.

| Pulau | Bangunan | Awalan di `.env` |
| --- | --- | --- |
| Profil | Patung dengan obor | `PROFIL_` |
| Pendidikan | Gedung sekolah ala anime dengan menara jam | `PENDIDIKAN_` |
| Pengalaman | Gedung pencakar langit berpapan OFFICE | `PENGALAMAN_` |
| Keahlian | Dojo dengan lentera dan sakura | `KEAHLIAN_` (nilai berkoma tampil sebagai tag) |
| Proyek | Stasiun antariksa dan roket yang meluncur | `PROYEK_` |
| Kontak | Menara pemancar dengan gelombang sinyal | `KONTAK_` |
| Pencapaian (kecil, dekat Pengalaman) | Tugu, podium juara berangka, dan piala emas | `PENCAPAIAN_` |
| Pelabuhan (kecil, antara Profil dan Pengalaman) | Derek peti kemas yang bekerja dan mercusuar | `PELABUHAN_` |
| Pasar Klien (kecil, antara Profil dan Pengalaman) | Gedung pasar, kios warna-warni, balon udara | `KLIEN_` |
| Balai Tim (kecil, antara Pengalaman dan Keahlian) | Pendopo joglo, meja tim, papan kanban | `TIM_` |
| Hobi (kecil, dekat Profil) | Konsol PS5 dan stik melayang, dikelilingi barang hobi | `HOBI_` (tag) |

## Kontrol

| Aksi | Mouse / sentuh | Keyboard |
| --- | --- | --- |
| Putar | geser, atau lempar | tombol panah |
| Miringkan | putar dua jari | Q dan E |
| Zoom | gulir atau cubit | + dan - |
| Buka pulau | klik pulau atau labelnya | Tab ke label, lalu Enter |
| Tutup panel | klik laut atau tombol × | Escape |

## Planet proyek

Proyek publik yang bisa langsung dicoba pengunjung tampil sebagai planet tersendiri. Buka pulau Proyek, lalu tekan **Jelajahi planet proyek**: galeri planet muncul, dan tiap kartu punya tombol **Kunjungi planet**. Kamera melesat menjauh dari planet asal diiringi garis-garis cahaya bintang yang memanjang, lalu berhenti tepat di planet tujuan. Di tepi pulau utama tiap planet proyek berdiri roket besar berlabel "Pulang ke Ipseus": klik roketnya, roket meluncur, dan Anda terbang kembali ke Ipseus.

| Planet | Pulau |
| --- | --- |
| zanetc ([zanetc.com](https://zanetc.com)), bisnis utama | Satu pulau kecil yang melayang: separuh bongkahan tanah, separuh kubah kaca berisi kantor zanetc (alur bisnis, harga, sistem tiket, teknologi) |
| Mitra62 ([mitra62.com](https://mitra62.com)) | Menara 62, Dashboard Member, Dashboard Admin, API (pusat data), CDN |
| Kantor Digital ([repo content-office](https://github.com/Fauzanmf/content-office)) | Kantor (gambaran pipeline), Orkestrasi Agen, Antrean Render (ffmpeg), Realtime (SSE), CI/CD |

Isi planet ada di `js/projects.js`, dua bahasa. Planet zanetc bukan bola: karena situsnya hanya tempat klien mengajukan proyek, planetnya dibuat sebagai pulau melayang berkubah kaca dengan satu gedung (`js/islet.js`). Roketnya berdiri di tepi pulau, di luar kubah. Kantor Digital menautkan ke repo publiknya, karena situs kantornya hanya bisa dibuka dengan token. Yang dipamerkan rekayasanya (orkestrasi agen, antrean render, ffmpeg, SSE, CI), bukan isi kanalnya: tanpa daftar niche, statistik penonton, atau nama merek. Label niche di `img/projects/kantor-digital.jpg` sudah diburamkan.

`data/kantor-digital.json` dan `scripts/kantor-stats.*` tidak dipakai lagi oleh situs.

## Menjalankan

Tidak ada proses build. Butuh browser dengan WebGL 2 dan koneksi internet, karena Three.js dimuat dari jsDelivr.

```sh
npx serve .
```

## Isi pulau (.env)

Isi tiap pulau dibaca dari file `.env` di folder situs. Kalau `.env` tidak ada, situs memakai `.env.example`, dan panel menampilkan catatan bahwa isinya masih contoh.

```sh
cp .env.example .env    # lalu ganti isinya dengan data Anda
```

Satu baris = satu baris di panel: `PULAU_LABEL=nilai`, misalnya `PROFIL_TEMPAT_LAHIR=Bandung` tampil sebagai "Tempat lahir: Bandung". Urutan di file = urutan tampil. Email, tautan `https://`, dan nomor telepon otomatis menjadi tautan; baris berlabel `WhatsApp` membuka chat WhatsApp, dan `Instagram` cukup diisi `@nama_pengguna`. Petunjuk lengkap ada di `.env.example`.

Situs ini statis, jadi browser mengunduh `.env` apa adanya: **semua nilainya terlihat oleh pengunjung**. Jangan simpan kata sandi, token, atau kunci API di sana.

`.env` ada di `.gitignore`. Untuk GitHub Pages, data Anda harus ikut di-push: hapus `.env` dari `.gitignore`, atau isi `.env.example` dengan data asli.

Versi bahasa Inggris dibaca dari `.env.en` (awalan pulau sama, labelnya dalam bahasa Inggris). Kalau `.env.en` tidak ada, versi Inggris memakai `.env`. `.env.en` juga ada di `.gitignore`, jadi perlakukan sama dengan `.env` saat deploy.

Untuk hosting di GitHub Pages: Settings > Pages > Deploy from a branch, lalu pilih branch utama dan folder `/ (root)`. Tag Open Graph di `index.html` memakai alamat `https://fauzanmf.github.io/IPSEUS/`: ganti `og:url`, `og:image`, `twitter:image`, dan `canonical` kalau situsnya dipasang di alamat lain.

## Bahasa

Bahasa dipilih oleh `js/lang.js` (skrip biasa, dimuat sebelum modul) supaya layar pembuka tidak sempat tampil dalam bahasa yang salah: `?lang=en` atau `?lang=id` di alamat, lalu pilihan terakhir yang tersimpan, lalu bahasa browser (Indonesia untuk `id`, Inggris untuk yang lain). Teks HTML diterjemahkan dari atribut `data-en`, `data-en-label`, dan `data-en-title`. Di kode, teks ditulis `L('Indonesia', 'English')` dari `js/i18n.js`. Untuk mengirim versi Inggris ke perekrut, bagikan alamat dengan `?lang=en`.

## Struktur

- `js/regions.js`: sebelas pulau (enam utama, lima kecil): nama, judul panel, bangunan, awalan `.env`, letak, warna, dan ukuran. `ROUTES` mengatur lalu lintas antarpulau.
- `js/landmarks.js`: bangunan penanda low-poly beserta animasinya, dekorasi tema di sekeliling tiap pulau, dan kendaraan antarpulau.
- `js/terrain.js`: salinan JavaScript rumus tinggi permukaan di `bake.js`, agar dekorasi hanya diletakkan di daratan. Ubah keduanya bersamaan.
- `js/islands.js`: label pulau, klik dan sorot, kamera terbang ke pulau, panel info.
- `js/env.js`: membaca `.env` (atau `.env.en`) dan mengubah kunci menjadi label.
- `js/lang.js`, `js/i18n.js`: pilihan bahasa dan fungsi `L()`.
- `js/moon.js`: bulan CV, cincin orbitnya, dan label unduhan.
- `js/bake.js`: melukis permukaan, awan, dan langit saat halaman dibuka (tidak ada file gambar).
- `js/planet.js`: permukaan, atmosfer, siang dan malam. `planet.regions()` memberi posisi dan sisi (`day`/`night`) tiap benua saat ini.
- `js/space.js`: bintang, kabut galaksi, matahari.
- `js/orbit.js`: putar, lempar, miringkan, zoom, dan menengadah saat melihat satu pulau.
- `js/projects.js`: daftar planet proyek beserta pulaunya; memuat `data/kantor-digital.json`.
- `js/islet.js`: planet berbentuk pulau melayang berkubah kaca (zanetc), pengganti bola `planet.js` untuk planet satu gedung.
- `js/models.js`: bangunan khusus planet proyek (kantor zanetc, menara 62, pusat data, studio, papan reklame, roket pulang).
- `js/galaxy.js`: galeri planet proyek dan tombol "Kunjungi planet".
- `js/warp.js`: efek lorong wormhole saat berpindah planet.
- `scripts/kantor-stats.sh`, `scripts/kantor-stats.mjs`: memperbarui statistik Kantor Digital lewat SSH.
- `js/main.js`: merangkai semuanya, termasuk perjalanan antarplanet (`ipseus.visit(id)`, `ipseus.home()`). Mengirim event `sidechange` (`detail.side`) dan mengisi `data-side` di `<html>` saat pengunjung pindah sisi.

## Uji

Tambahkan ke alamat halaman: `?size=512` memakai tekstur ringan, `?paused` menghentikan animasi.

## Lisensi

Kode sumber memakai [lisensi MIT](LICENSE). Konten pribadi tidak termasuk: CV di `files/`, gambar di `img/`, data di `data/`, dan teks tentang saya serta proyek saya (misalnya di `js/projects.js` dan `js/regions.js`). Kalau Anda membuat situs sendiri dari kode ini, ganti konten itu dengan milik Anda.
