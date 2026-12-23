# Ipseus

An interactive 3D planet, all about me.

Ipseus (dari *ipse*, bahasa Latin untuk "diri sendiri") adalah situs pribadi berbentuk planet. Tiap benua akan menjadi satu bagian info tentang pemiliknya, dengan sisi siang dan sisi malam.

## Fitur

- Rotasi 360° ke segala arah dengan momentum. Bintang dan matahari ikut bergeser.
- Matahari menerangi satu sisi, lampu kota menyala di sisi lainnya, dan planet berputar pada porosnya.
- Semua tekstur dilukis di GPU saat halaman dibuka, tanpa file gambar.

## Kontrol

| Aksi | Mouse / sentuh | Keyboard |
| --- | --- | --- |
| Putar | geser, atau lempar | tombol panah |
| Miringkan | putar dua jari | Q dan E |
| Zoom | gulir atau cubit | + dan - |

## Menjalankan

Tidak ada proses build. Butuh browser dengan WebGL 2 dan koneksi internet, karena Three.js dimuat dari jsDelivr.

```sh
npx serve .
```

Untuk hosting di GitHub Pages: Settings > Pages > Deploy from a branch, lalu pilih branch utama dan folder `/ (root)`.

## Struktur

- `js/regions.js`: enam benua. Tiap benua menjadi satu bagian info; isi `section` di fase berikutnya.
- `js/bake.js`: melukis permukaan, awan, dan langit saat halaman dibuka (tidak ada file gambar).
- `js/planet.js`: permukaan, atmosfer, siang dan malam. `planet.regions()` memberi posisi dan sisi (`day`/`night`) tiap benua saat ini.
- `js/space.js`: bintang, kabut galaksi, matahari.
- `js/orbit.js`: putar, lempar, miringkan, zoom.
- `js/main.js`: merangkai semuanya. Mengirim event `sidechange` (`detail.side`) dan mengisi `data-side` di `<html>` saat pengunjung pindah sisi.

## Uji

Tambahkan ke alamat halaman: `?size=512` memakai tekstur ringan, `?paused` menghentikan animasi.
