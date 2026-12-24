// Planet proyek: proyek publik yang bisa langsung dikunjungi pengunjung, masing-masing satu planet kecil.
// Didatangi dari pulau Proyek di planet Ipseus (galeri "Planet proyek"), lewat lorong cahaya (js/warp.js).
//
// Tiap planet:
//   name, url, tagline, image   tampil di kartu galeri (url = situs, atau repo kalau situsnya tertutup)
//   stat                        teks singkat di samping "Proyek publik" pada kartu (opsional)
//   seed                        geseran noise: bentuk daratan berbeda dari Ipseus
//   palette, air                warna laut, pantai, dan udara (lihat EARTHLIKE di js/bake.js)
//   regions                     pulau seperti di js/regions.js, ditambah:
//     rows    isi panel: [label, nilai, { chips }]; nilai bertingkat memakai \n seperti di .env
//     link    tombol "Buka ..." di panel
//     action  'return' = pulau roket, klik untuk pulang ke Ipseus (tanpa panel)
//     screen  papan reklame (landmark billboard): [teks besar, teks atas, teks bawah]
//   routes                      lalu lintas antarpulau seperti ROUTES
//   islet                       { colors } = planetnya pulau melayang berkubah kaca (js/islet.js), bukan bola;
//                               pulaunya memakai seat [jarak, arah] dan drop (sudut kamera, lihat js/islands.js)
//   hint                        petunjuk di bawah layar saat tiba (opsional)
// Semua teks ditulis dua bahasa dengan L('Indonesia', 'English') dari js/i18n.js.
import { L } from './i18n.js';

/** Pulau roket di sisi pulau utama: tombol pulang. Daratannya menyatu dengan pulau utama. */
const rocket = accent => ({
  id: 'roket', title: L('Pulang ke Ipseus', 'Back to Ipseus'), heading: L('Kembali ke planet Ipseus', 'Return to planet Ipseus'),
  mark: L('Roket', 'Rocket'), landmark: 'bigrocket',
  action: 'return', accent, minor: true, scale: 1.05, lat: 2, lon: 24, size: 0.2, low: '#cfc8bb', high: '#9a9488',
});

function mitra62() {
  const tech = L('Teknologi', 'Tech stack');
  return {
    id: 'mitra62', name: 'Mitra62', url: 'https://mitra62.com', color: '#d33a35',
    tagline: L('Komunitas bisnis re-commerce: mitra membuka toko dan menjual barang elektronik bekas.',
      'A re-commerce business community: partners open stores and sell second-hand electronics.'),
    image: 'img/projects/mitra62.jpg', logo: 'img/projects/mitra62-logo.png',
    tags: ['React', 'Redux Toolkit', 'Tailwind CSS', 'Lumen', 'Pusher'],
    seed: [5.3, -2.1, 7.7], air: [0.95, 0.42, 0.46],
    palette: {
      deep: [0.06, 0.04, 0.17], mid: [0.12, 0.08, 0.34], shallow: [0.78, 0.30, 0.34], foam: [0.99, 0.93, 0.92],
      sand: [0.97, 0.89, 0.80], snow: [1.0, 0.97, 0.96], ice: [0.98, 0.94, 0.95],
    },
    regions: [
      { id: 'pusat', title: 'Mitra62', heading: 'Mitra62', mark: L('Menara 62', 'Tower 62'), landmark: 'hq62', theme: 'statue',
        lat: 18, lon: 0, size: 0.36, low: '#e9dccb', high: '#d33a35', link: 'https://mitra62.com',
        rows: [
          [L('Situs', 'Website'), 'https://mitra62.com'],
          [L('Tentang', 'About'), L('Komunitas bisnis re-commerce dengan ekosistem C2B. Anggota bergabung sebagai mitra, membuka toko, lalu menjual dan menggadaikan barang elektronik bekas.',
            'A re-commerce business community with a C2B ecosystem. Members join as partners, open a store, then sell or pawn second-hand electronics.')],
          [L('Katalog', 'Catalog'), L('200+ produk dari toko mitra di berbagai daerah: laptop, handphone, TV, aksesoris, kendaraan, PlayStation, dan sparepart.',
            '200+ products from partner stores across Indonesia: laptops, phones, TVs, accessories, vehicles, PlayStations and spare parts.')],
          [L('Peran saya', 'My role'), L('Membangun dan merawat dua frontend React (dashboard member dan dashboard admin), ditambah API dan CDN di belakangnya.',
            'Building and maintaining two React frontends (member dashboard and admin dashboard), plus the API and CDN behind them.')],
          [tech, 'React 18, Redux Toolkit, Tailwind CSS, Material UI, Ant Design, Lumen (PHP), MySQL, Redis, Pusher', { chips: true }],
        ] },
      { id: 'member', title: L('Dashboard Member', 'Member Dashboard'), heading: L('Dashboard member (React)', 'Member dashboard (React)'),
        mark: L('Pasar Mitra', 'Partner Market'), landmark: 'market',
        lat: -22, lon: 76, size: 0.34, low: '#f2b57a', high: '#c0563a',
        rows: [
          [L('Toko dan barang', 'Store and items'), L('Mitra mengelola tokonya sendiri: stok, foto, kategori, harga, barang terjual, dan tautan barang untuk dibagikan.',
            'Partners run their own store: stock, photos, categories, prices, sold items and shareable item links.')],
          [L('Gadai', 'Pawn'), L('Pengajuan gadai barang elektronik langsung dari dashboard.', 'Pawn requests for electronics, straight from the dashboard.')],
          [L('Subsidi dan servis', 'Subsidies and repairs'), L('Pengajuan subsidi dan servis barang, dengan status sampai pekerjaan selesai.',
            'Subsidy and repair requests, tracked until the job is done.')],
          [L('Transfer barang', 'Item transfers'), L('Memindahkan barang antartoko, diverifikasi oleh penerimanya.', 'Moving items between stores, verified by the receiving store.')],
          [L('Akun', 'Accounts'), L('Daftar dan masuk dengan OTP, naik dari member menjadi mitra, dan akun staf untuk toko.',
            'OTP sign-up and sign-in, upgrading from member to partner, and staff accounts for stores.')],
          [L('Laporan', 'Reports'), L('Transaksi masuk dan keluar, bisa diunduh sebagai Excel. Notifikasi masuk secara realtime.',
            'Incoming and outgoing transactions, downloadable as Excel. Notifications arrive in real time.')],
          [tech, 'React 18, Redux Toolkit, Tailwind CSS, Material UI, Ant Design, Pusher', { chips: true }],
        ] },
      { id: 'admin', title: L('Dashboard Admin', 'Admin Dashboard'), heading: L('Dashboard admin (React)', 'Admin dashboard (React)'),
        mark: L('Menara Admin', 'Admin Tower'), landmark: 'office', sign: 'ADMIN',
        lat: 30, lon: 148, size: 0.33, low: '#b3c3d6', high: '#5a7290',
        rows: [
          [L('Member dan mitra', 'Members and partners'), L('Verifikasi member, customer, dan pengajuan mitra beserta dokumennya.',
            'Verifying members, customers and partner applications with their documents.')],
          [L('Halaman depan', 'Home page'), L('Mengatur banner dan carousel yang tampil di mitra62.com.', 'Managing the banners and carousel shown on mitra62.com.')],
          [L('Kategori', 'Categories'), L('Mengelola kategori barang.', 'Managing item categories.')],
          [L('Transaksi', 'Transactions'), L('Memantau transaksi semua toko mitra.', 'Monitoring transactions across all partner stores.')],
          [L('Log aktivitas', 'Activity log'), L('Jejak aktivitas member di seluruh aplikasi.', 'An audit trail of member activity across the app.')],
          [tech, 'React 18, Redux Toolkit, Material Tailwind, Ant Design, ApexCharts', { chips: true }],
        ] },
      { id: 'api', title: 'API', heading: L('API Mitra62', 'Mitra62 API'), mark: L('Pusat Data', 'Data Center'), landmark: 'datacenter', theme: 'station',
        lat: -24, lon: -140, size: 0.34, low: '#8e9cb0', high: '#46546a',
        rows: [
          [L('Kerangka', 'Framework'), L('REST API Lumen 8 (PHP) dengan versi /v1, jalur terpisah untuk member dan admin.',
            'A versioned (/v1) Lumen 8 (PHP) REST API with separate routes for members and admins.')],
          [L('Keamanan', 'Security'), L('JWT dengan refresh token, verifikasi OTP, dan middleware yang mencatat aktivitas member.',
            'JWT with refresh tokens, OTP verification, and middleware that logs member activity.')],
          ['Realtime', L('Notifikasi lewat Pusher dan WebSocket (Ratchet), cache dengan Redis, data di MySQL.',
            'Notifications over Pusher and WebSocket (Ratchet), caching in Redis, data in MySQL.')],
          [L('Modul', 'Modules'), L('Akun, Barang, Gadai, Subsidi, Servis, Notifikasi, Member, Banner, Kategori, Transaksi, Log aktivitas',
            'Accounts, Items, Pawn, Subsidies, Repairs, Notifications, Members, Banners, Categories, Transactions, Activity log'), { chips: true }],
        ] },
      { id: 'cdn', title: 'CDN', heading: L('CDN gambar', 'Image CDN'), mark: L('Menara Pemancar', 'Radio Tower'), landmark: 'radio',
        lat: 24, lon: -76, size: 0.32, low: '#ecc98a', high: '#b07a3a',
        rows: [
          [L('Peran', 'Purpose'), L('Layanan Lumen terpisah untuk mengunggah dan menyimpan foto barang, sehingga berkas gambar tidak membebani API utama.',
            'A separate Lumen service that uploads and stores item photos, so image files never weigh down the main API.')],
          [L('Validasi', 'Validation'), L('Setiap berkas diperiksa dulu sebelum disimpan ke foldernya.', 'Every file is checked before it is stored in its folder.')],
        ] },
      rocket('#d33a35'),
    ],
    routes: [
      { from: 'api', to: 'member', kind: 'plane', n: 2, period: 14 },
      { from: 'api', to: 'admin', kind: 'plane', n: 2, period: 16 },
      { from: 'cdn', to: 'member', kind: 'drone', n: 1, period: 18 },
      { from: 'member', to: 'pusat', kind: 'spark', n: 3, period: 10 },
    ],
  };
}

// Kantor Digital: situsnya dikunci token kantor, jadi tautannya ke repo publik.
// Yang dipamerkan rekayasanya (orkestrasi agen, antrean render, ffmpeg, SSE, kendali manusia), bukan isi kanalnya.
const KANTOR_REPO = 'https://github.com/Fauzanmf/content-office';

function kantorDigital() {
  const tech = L('Teknologi', 'Tech stack');
  return {
    id: 'kantor-digital', name: L('Kantor Digital', 'Content Office'), url: KANTOR_REPO, color: '#6c5ce7',
    tagline: L('Pipeline multi-agen AI yang benar-benar berjalan dari ide sampai video tayang di sosmed, dipantau dari kantor isometrik di browser.',
      'A multi-agent AI pipeline that actually runs from idea to published video, watched live from an isometric office in the browser.'),
    image: 'img/projects/kantor-digital.jpg',
    tags: ['Node.js', 'Claude Code', L('Orkestrasi agen', 'Agent orchestration'), 'ffmpeg', 'SSE', 'GitHub Actions'],
    stat: 'Open source',
    seed: [-3.4, 9.2, 1.5], air: [0.52, 0.40, 1.0],
    palette: {
      deep: [0.05, 0.03, 0.20], mid: [0.12, 0.08, 0.44], shallow: [0.16, 0.70, 0.70], foam: [0.90, 1.0, 0.97],
      sand: [0.98, 0.84, 0.50], snow: [0.97, 0.96, 1.0], ice: [0.93, 0.92, 1.0],
    },
    regions: [
      { id: 'kantor', title: L('Kantor Digital', 'Content Office'), heading: L('Pipeline multi-agen AI', 'A multi-agent AI pipeline'),
        mark: L('Gedung Kantor', 'Office Building'), landmark: 'office', sign: 'AI',
        lat: 18, lon: 0, size: 0.36, low: '#7fd39b', high: '#3d8f63', link: KANTOR_REPO,
        rows: [
          [L('Kode', 'Code'), KANTOR_REPO],
          [L('Tentang', 'About'), L('Enam agen AI bekerja bergiliran seperti satu tim produksi, dari ide sampai video tayang di sosmed, tanpa ditunggui. Kantor isometrik 2.5D di browser memperlihatkan setiap agen sedang mengerjakan apa.',
            'Six AI agents take turns like a production team, from idea to a published video, with no one babysitting them. An isometric 2.5D office in the browser shows what every agent is working on.')],
          [L('Kenapa berbeda', 'Why it stands out'), L('Kebanyakan pemakaian AI berhenti di satu prompt dan satu jawaban. Di sini tiap agen punya peran sendiri, menyerahkan hasilnya ke agen berikutnya, dan diperiksa QC sebelum tayang. Ini sistem produksi yang berjalan di server sungguhan, bukan demo.',
            'Most AI use stops at one prompt and one answer. Here every agent has its own role, hands its work to the next agent, and passes QC before anything is published. It is a production system running on a real server, not a demo.')],
          [L('Sudah berjalan', 'In production'), L('70 video sudah diproduksi ujung ke ujung oleh agen, di beberapa divisi sekaligus.',
            '70 videos produced end to end by the agents, across several divisions at once.')],
          [L('Peran saya', 'My role'), L('Merancang dan membangun semuanya sendiri: server Node.js, kantor isometrik, orkestrasi agen, antrean render, agen sosmed, dan CI/CD.',
            'Designed and built all of it myself: the Node.js server, the isometric office, agent orchestration, the render queue, the social media agent and CI/CD.')],
          [tech, L('Node.js tanpa dependency npm, Claude Code (headless), ffmpeg, Whisper, SSE, Canvas 2D, GitHub Actions',
            'Node.js with zero npm dependencies, Claude Code (headless), ffmpeg, Whisper, SSE, Canvas 2D, GitHub Actions'), { chips: true }],
        ] },
      { id: 'studio', title: L('Orkestrasi Agen', 'Agent Orchestration'), heading: L('Dari ide sampai tayang', 'From idea to published'),
        mark: L('Studio Film', 'Film Studio'), landmark: 'studio', theme: 'pavilion',
        lat: -22, lon: 78, size: 0.34, low: '#c3b5ff', high: '#6c5ce7',
        rows: [
          [L('Alur kerja', 'Workflow'), L('Enam agen, satu serah terima per tahap\n• Ideator memilih ide terbaik dan hook-nya.\n• Penulis menyusun naskah per adegan.\n• Sutradara membuat film animasi dengan narasi dan musik.\n• Editor memeriksa QC, judul, deskripsi, dan tag.\n• Desainer Thumbnail memilih frame terbaik.\n• Manajer Sosmed menerbitkan video yang lolos QC.',
            'Six agents, one hand-off per stage\n• The Ideator picks the best idea and its hook.\n• The Writer scripts it scene by scene.\n• The Director makes an animated film with narration and music.\n• The Editor runs QC and writes the title, description and tags.\n• The Thumbnail Designer picks the best frame.\n• The Social Media Manager publishes every video that passes QC.')],
          [L('Serah terima', 'Hand-offs'), L('Tiap tahap menulis berkas hasilnya (ide, naskah, film, laporan QC), lalu tahap berikutnya membaca berkas itu. Video bisa dikerjakan ulang dari tahap mana pun: tahap sesudahnya ikut diperbarui, dan versi lama disimpan.',
            'Each stage writes its output to files (idea, script, film, QC report) and the next stage reads them. A video can be redone from any stage: later stages are refreshed, and the old version is kept.')],
          [L('Aturan dan QC', 'Rules and QC'), L('Aturan Do & Don’t disertakan ke prompt setiap agen. Editor memeriksa kepatuhannya, dan video yang melanggar dikembalikan untuk diperbaiki.',
            'Do & Don’t rules are injected into every agent’s prompt. The Editor checks compliance and sends back any video that breaks them.')],
          [L('Agen', 'Agents'), L('Setiap agen berjalan sebagai proses Claude Code headless dengan keluaran stream-json, jadi setiap langkah, token, dan durasinya tercatat per sesi.',
            'Every agent runs as a headless Claude Code process with stream-json output, so each step, token count and duration is logged per session.')],
        ] },
      { id: 'antrean', title: L('Antrean Render', 'Render Queue'), heading: L('Antrean render dan ffmpeg', 'Render queue and ffmpeg'),
        mark: L('Pusat Data', 'Data Center'), landmark: 'datacenter', theme: 'station',
        lat: 26, lon: -78, size: 0.32, low: '#8fd0ff', high: '#3f7fbf',
        rows: [
          [L('Penjadwalan', 'Scheduling'), L('Tahap ringan (ide, naskah, QC, thumbnail) berjalan paralel. Tahap render yang berat diantrekan supaya mesin tidak kehabisan RAM.',
            'Light stages (idea, script, QC, thumbnail) run in parallel. Heavy render stages are queued so the machine never runs out of RAM.')],
          [L('Penjaga mesin', 'Resource guard'), L('Render ditunda kalau sisa disk menipis. Ruang Server memisahkan beban kantor (agen, render, ffmpeg) dari proses lain, lengkap dengan peringatan RAM, swap, dan disk.',
            'Renders wait when disk space runs low. A server room view separates the office’s load (agents, renders, ffmpeg) from other processes, with RAM, swap and disk alerts.')],
          ['ffmpeg', L('Menggabungkan video dengan narasi, membakar subtitle hasil Whisper, mengambil frame untuk QC visual, dan memotong frame terbaik menjadi thumbnail.',
            'Muxes video with narration, burns in Whisper subtitles, grabs frames for visual QC, and crops the best frame into a thumbnail.')],
        ] },
      { id: 'realtime', title: 'Realtime', heading: L('Realtime lewat SSE', 'Real time over SSE'), mark: L('Menara Pemancar', 'Radio Tower'), landmark: 'radio',
        lat: -25, lon: -138, size: 0.34, low: '#ffadc8', high: '#c45d86',
        rows: [
          ['SSE', L('Setiap perubahan status agen dikirim ke browser lewat Server-Sent Events, jadi kantor bergerak tanpa polling.',
            'Every agent status change is pushed to the browser over Server-Sent Events, so the office moves without polling.')],
          [L('Animasi', 'Rendering'), L('Kantor digambar di Canvas 2D sekitar 30 fps dan berhenti saat tab disembunyikan. Membuka atau menutup halaman tidak memengaruhi pekerjaan agen.',
            'The office is drawn on a 2D canvas at about 30 fps and pauses when the tab is hidden. Opening or closing the page never affects the agents’ work.')],
          [L('Terbit otomatis', 'Auto-publishing'), L('Video yang lolos QC diunggah sendiri ke YouTube, TikTok, Facebook, dan Instagram, langsung atau lewat antrean terjadwal.',
            'Videos that pass QC upload themselves to YouTube, TikTok, Facebook and Instagram, right away or through a scheduled queue.')],
        ] },
      { id: 'kendali', title: L('Kendali CEO', 'CEO Control'), heading: L('Agen bekerja sendiri, manusia tetap memutuskan', 'The agents work alone, a human still decides'),
        mark: L('Papan Reklame', 'Billboard'), landmark: 'billboard', theme: 'trophy',
        screen: [L('KENDALI', 'CONTROL'), L('RUANG CEO', 'CEO ROOM'), L('manusia yang memutuskan', 'a human decides')],
        lat: 28, lon: 146, size: 0.33, low: '#ffd98a', high: '#e09a2a',
        rows: [
          [L('Gerbang tayang', 'Publish gate'), L('Hanya video berstatus SIAP UPLOAD yang diunggah. Video yang ditandai perlu perbaikan tidak pernah tayang. Di Rak saya bisa menonton hasilnya, membaca laporan QC, menyetujui, meminta QC ulang, atau mengirim revisi.',
            'Only videos marked READY TO UPLOAD are published. A video flagged for fixes never goes out. On the Shelf I can watch the result, read the QC report, approve it, ask for another QC pass or send a revision.')],
          [L('Rem darurat', 'Emergency brake'), L('Tombol Jeda semua menghentikan unggahan baru di semua divisi dalam sekitar 30 detik. Untuk menarik video dari penayangan, kanalnya harus dipilih dan kata TARIK harus diketik. Tanpa keduanya, server menolak.',
            'Pause all stops new uploads across every division in about 30 seconds. Taking a video down requires choosing the channel and typing a confirmation word, and the server refuses without both.')],
          [L('Batas konten', 'Content limits'), L('Semua agen dilarang membuat konten seksual, meniru orang sungguhan, atau kekerasan grafis. QC memeriksanya ulang, dan aturan CEO tidak bisa melonggarkan batas ini.',
            'Every agent is barred from sexual content, impersonating real people and graphic violence. QC checks again, and CEO rules cannot loosen these limits.')],
          [L('Kalau gagal', 'When things fail'), L('Tahap yang gagal dilanjutkan dari tahap itu, bukan dari awal. Unggahan yang gagal dicoba ulang otomatis, dari 1 menit sampai 6 jam kemudian. Restart server tidak membuat video terunggah dua kali.',
            'A failed stage resumes from that stage, not from the start. Failed uploads retry on their own, from 1 minute up to 6 hours later. A server restart never uploads a video twice.')],
          [L('Akses dan rahasia', 'Access and secrets'), L('Kantor hanya terbuka dengan token akses. Asisten CEO hanya punya alat baca dan tidak bisa membuka folder rahasia. Token akun sosmed dienkripsi AES-256-GCM dan tidak pernah dikirim ke browser atau ditulis ke log.',
            'The office only opens with an access token. The CEO assistant has read-only tools and cannot open the secrets folder. Social account tokens are encrypted with AES-256-GCM and never sent to the browser or written to logs.')],
        ] },
      rocket('#6c5ce7'),
    ],
    routes: [
      { from: 'kantor', to: 'studio', kind: 'plane', n: 2, period: 14 },
      { from: 'studio', to: 'antrean', kind: 'plane', n: 2, period: 15 },
      { from: 'antrean', to: 'realtime', kind: 'drone', n: 1, period: 20 },
      { from: 'studio', to: 'kendali', kind: 'spark', n: 4, period: 9 },
    ],
  };
}

// zanetc: bisnis utama. Situsnya hanya tempat klien mengajukan proyek, jadi planetnya cukup satu pulau kecil
// yang melayang (js/islet.js): separuh bongkahan tanah, separuh kubah kaca berisi satu gedung.
const ZANETC = 'https://zanetc.com';

function zanetc() {
  const tech = L('Teknologi', 'Tech stack');
  return {
    id: 'zanetc', name: 'zanetc', url: ZANETC, color: '#e8772e',
    tagline: L('Bisnis utama saya: jasa digitalisasi proses. Klien cukup menceritakan pekerjaan manualnya, lalu saya rancang, bangun, jalankan, dan rawat sistemnya.',
      'My main business: turning manual work into digital systems. Clients just describe the process; I design, build, run and maintain the system for them.'),
    image: 'img/projects/zanetc.jpg',
    tags: ['Node.js', 'MySQL', L('Render di server', 'Server-rendered'), 'Docker', 'SEO'],
    stat: L('Bisnis utama', 'Main business'),
    islet: {},
    hint: L('Klik gedung di dalam kubah untuk membaca bisnisnya. Roket di tepi pulau membawa Anda pulang.',
      'Click the building inside the dome to read about the business. The rocket on the island’s edge takes you home.'),
    regions: [
      { id: 'kantor', title: 'zanetc', heading: L('Bisnis utama saya', 'My main business'),
        mark: L('Kantor zanetc', 'zanetc HQ'), landmark: 'zanetchq',
        // lat/lon = arah datangnya kamera (depan gedung, agak dari atas); seat = letak di atas rumput.
        lat: 16, lon: 0, seat: [0, 0], size: 3.2, scale: 1.3, drop: 1.05,
        low: '#e8772e', high: '#173238', link: ZANETC,
        rows: [
          [L('Situs', 'Website'), ZANETC],
          [L('Tentang', 'About'), L('zanetc mengubah pekerjaan manual jadi sistem digital: laporan yang tersusun sendiri, form pengajuan, pencatatan data, sampai alur kerja satu tim. Klien tidak perlu menulis spesifikasi teknis, membeli server, atau merekrut tim IT. Namanya dari zan + etc, “dan lain-lain”: selama prosesnya bisa diceritakan, sistemnya bisa dibuat.',
            'zanetc turns manual work into digital systems: reports that build themselves, request forms, record keeping, even a whole team’s workflow. Clients never write a technical spec, buy a server or hire an IT team. The name is zan + etc, “and so on”: if the process can be described, the system can be built.')],
          [L('Alur bisnis', 'How it works'), L('Dari cerita sampai sistem jalan\n• Cerita: klien mengisi form singkat dengan bahasa sehari-hari, lalu langsung mendapat nomor tiket.\n• Diagnosis gratis: saya hubungi lewat WhatsApp dalam 1×24 jam dan memetakan prosesnya.\n• Usulan: solusi, model pembayaran, dan harganya dikirim, klien yang memutuskan.\n• Dibuat: sistem dibangun sesuai usulan yang disetujui.\n• Coba sebulan: sistem aktif di alamat web sendiri, dipakai, lalu diberi masukan.\n• Keputusan: lanjut berlangganan, berhenti, atau beli putus beserta kode sumbernya.',
            'From a story to a running system\n• Story: the client fills in a short form in plain words and gets a ticket number straight away.\n• Free diagnosis: I reach out on WhatsApp within 24 hours and map the process.\n• Proposal: the solution, payment model and price are sent over, and the client decides.\n• Build: the system is built to the approved proposal.\n• One-month trial: the system goes live on its own web address, gets used, and gets feedback.\n• Decision: keep subscribing, stop, or buy it outright with the source code.')],
          [L('Harga', 'Pricing'), L('Sekali pakai Rp99 rb per pekerjaan, coba sebulan Rp149 rb, langganan mulai Rp49 rb per bulan, atau beli putus. Alamat namausaha.zanetc.id gratis.',
            'One-off jobs from Rp99k, a one-month trial for Rp149k, subscriptions from Rp49k a month, or a one-time buyout. A free namausaha.zanetc.id address is included.')],
          [L('Tiket dan admin', 'Tickets and admin'), L('Setiap pengajuan menjadi tiket yang bisa dipantau klien lewat link rahasia, atau nomor tiket + 4 angka terakhir WhatsApp. Di portal admin saya menyaring dan mencari tiket, mengubah status beserta pesan untuk klien, menulis catatan internal yang tidak terlihat klien, dan mengekspor semuanya ke CSV.',
            'Every request becomes a ticket the client can follow through a private link, or the ticket number plus the last 4 digits of their WhatsApp. In the admin portal I filter and search tickets, change statuses with a message for the client, keep internal notes the client never sees, and export everything to CSV.')],
          [L('Keamanan dan privasi', 'Security and privacy'), L('Semua isian di-escape dengan Content-Security-Policy ketat, token CSRF di setiap form, cookie sesi bertanda tangan HMAC, password admin di-hash dengan scrypt, dan batas percobaan untuk login dan pengajuan. Persetujuan data dicatat sesuai UU PDP, dan data klien bisa dihapus atas permintaannya.',
            'Every input is escaped under a strict Content-Security-Policy, every form carries a CSRF token, session cookies are HMAC-signed, the admin password is hashed with scrypt, and logins and submissions are rate-limited. Consent is recorded in line with Indonesia’s data protection law, and a client’s data can be deleted on request.')],
          ['SEO', L('Semua halaman dirender di server tanpa JavaScript, lengkap dengan meta, canonical, Open Graph, data terstruktur JSON-LD, dan sitemap otomatis. Artikel panduan ditulis dalam Markdown untuk menjaring pencarian seperti “cara membuat laporan otomatis”.',
            'Every page is rendered on the server with no JavaScript, with meta tags, canonical URLs, Open Graph, JSON-LD structured data and an automatic sitemap. Guide articles are written in Markdown to catch searches like “how to automate a report”.')],
          [L('Peran saya', 'My role'), L('Pemilik dan pembuatnya: merancang model bisnis dan harga, membangun situs dan portal admin, mendiagnosis kebutuhan bersama klien, lalu men-deploy dan merawat sistemnya.',
            'Owner and builder: I designed the business model and pricing, built the site and admin portal, run the diagnosis with each client, then deploy and maintain their systems.')],
          [tech, L('Node.js 22 tanpa framework, MySQL 8 (mysql2), HTML render di server, CSS tanpa JavaScript, migrasi SQL, Docker, Coolify, scrypt, HMAC, JSON-LD',
            'Node.js 22 with no framework, MySQL 8 (mysql2), server-rendered HTML, CSS with no JavaScript, SQL migrations, Docker, Coolify, scrypt, HMAC, JSON-LD'), { chips: true }],
        ] },
      // Roket di tepi pulau, di luar kubah; pintu kubah menghadap ke sini (js/islet.js).
      { ...rocket('#e8772e'), lat: 0, lon: 43, seat: [0.775, 0.75], yaw: 0.75 + Math.PI / 2, size: 0.3, scale: 0.85 },
    ],
    routes: [],
  };
}

/** Semua planet proyek; zanetc paling depan karena bisnis utama. */
export function projectList() {
  return [zanetc(), mitra62(), kantorDigital()];
}
