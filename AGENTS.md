# AGENTS.md — Panduan Pengembangan adstudio (Commercial Edition)

Dokumen ini adalah instruksi permanen untuk AI Coding Agent (OpenAI Codex, Claude Code, Cursor, dll.) saat memodifikasi atau mengembangkan repositori ini menjadi **produk digital siap jual**.

## 1. Identitas & Model Bisnis Produk Digital

* **Nama Aplikasi:** adstudio
* **Model Distribusi:** Produk Digital Komersial berbasis **BYOK (Bring Your Own Key)** dan *Client-Side First* (tanpa biaya server bulanan bagi penjual). Pembeli menggunakan API Key mereka sendiri (DeepSeek / Google Gemini) yang disimpan lokal di browser mereka.
* **Arsitektur:** Single-file web application (`index.html`) menggunakan Vanilla JavaScript dan Tailwind CSS (CDN), atau struktur statis ringan yang mudah di-deploy ke Vercel, Netlify, Cloudflare Pages, maupun dibagikan sebagai paket HTML mandiri.
* **Tujuan:** Meja kerja persiapan aset iklan AI (karakter konsisten, naskah 30 detik, storyboard lembar naskah film) sebelum pengguna me-render videonya sendiri secara manual di Google Flow.
* **Batasan Mutlak (Dilarang Keras):**
  * JANGAN menambahkan API video generator (Veo, fal.ai, Runway, Kling, dll.) di dalam aplikasi.
  * JANGAN menambahkan klaim penghasilan, janji hasil instan, atau testimoni palsu di halaman aplikasi maupun materi bantuan.
  * JANGAN menanamkan (*hardcode*) API Key milik developer/penjual di dalam kode sumber.

## 2. Standar Kualitas Produk Komersial (Wajib Diterapkan di Codex)

Agar produk layak dijual ke kreator dan UMKM Indonesia tanpa menimbulkan banyak tiket komplain:

### A. Sistem BYOK (Bring Your Own Key) & Pengaturan API Mandiri
* Sediakan tombol **"Pengaturan API"** yang jelas di header dengan indikator status (misal: *API Terhubung* / *Belum Diatur*).
* Simpan kunci di `localStorage` perangkat pembeli dengan opsi tombol **"Uji Koneksi"** dan **"Hapus Kunci"**.
* **Multi-Provider Cerdas:**
  * **Teks (Langkah 4 Naskah, termasuk ide, & Langkah 5 Storyboard):** Wajib mendukung **DeepSeek API** (`https://api.deepseek.com/chat/completions`, model `deepseek-chat`) DAN **Google Gemini API** (`gemini-3-flash-preview`) agar pembeli bebas memilih penyedia yang paling murah/nyaman bagi mereka.
  * **Gambar (Langkah 2 Karakter):** Jalur utama tanpa API: pembeli mengunggah **1 foto depan**, menyalin prompt Character Sheet, membuatnya di luar (Gemini Nano Banana atau ChatGPT), lalu mengunggah Sheet hasilnya. Foto depan adalah satu-satunya pintu wajah: "Isi dari foto depan" dan pembuatan gambar berbayar memakai foto itu. Pembuatan gambar di dalam aplikasi (foto tiap sudut dan **Acuan gerak** 4 pose opsional) memakai **Google Gemini Image API** (`gemini-3.1-flash-image`) dan tombolnya hanya muncul bila Gemini API Key terpasang. Petak 9 sudut karakter dan Acuan gerak selalu bisa diisi dengan unggah foto sendiri. Jangan menambah lagi jalur "generate di luar" kedua (misalnya 4 prompt pose manual) di samping prompt Character Sheet. Pengecualian yang disetujui (P14a, 1.33.0): tombol **Buat di Gemini** (salin prompt yang sama + unduh foto acuan + buka gemini.google.com di tab baru, tanpa parameter URL dan tanpa iframe) di kartu Product/Character/Location Sheet dan Revisi per gambar adegan. Paket 24 pose dihapus di 1.35.1 atas keputusan Rofik; jangan menambahkannya lagi. Sejak 1.37.0 (keputusan Rofik 14 Des 2026) petak foto tiap sudut adalah **9 sudut karakter** yang sama persis dengan 9 panel Character Sheet (01 Wajah depan sampai 09 Badan penuh belakang), dalam satu kisi 3x3 di bawah tiga kartu langkah (foto depan, Buat di Gemini, unggah Sheet). Sheet unggahan dipotong di browser dan langsung mengisi kesembilan petak; tiap petak bisa diganti lewat tombol Ubah (foto sendiri, buat ulang dengan Gemini, kembalikan ke panel Sheet). ZIP `panel/` berisi satu file per sudut sesuai isi petak, tanpa duplikat di foto-sumber. Petak lama tanpa pasangan (samping kiri/kanan, close-up, detail pakaian, badan penuh samping) hanya disimpan di "Foto dari versi lama"; jangan menambah petak sudut di luar 9 panel ini dan jangan mengembalikan lipatan Cara lanjutan foto tiap sudut atau tombol Isi dari panel. Gemini tetap hanya membuat SATU gambar Sheet. Pengecualian kedua yang disetujui Rofik (P14d, 1.35.0): **Tokoh dari nol**, formulir untuk tokoh fiktif yang menghasilkan SATU prompt potret wajah depan (3:4, tanpa teks). Sejak 1.37.1 (keputusan Rofik 14 Des 2026) potret ini memakai resep Character Builder Aksara: foto iPhone mentah oleh orang biasa, latar gelap polos, cahaya jendela lembut dari satu sisi (kedua sisi wajah tetap terlihat), WB netral, close-up kepala dan bahu, kulit dengan pori dan bulu halus tapi tanpa jerawat, daftar negatif di akhir. Prompt studio putih dengan lampu keras terbukti tetap terlihat AI. Hanya potret Tokoh dari nol yang boleh menyebut pori; jalur foto depan dan Character Sheet tetap tanpa frasa cacat dan tetap latar putih. Ini hanya cara membuat foto depan: potretnya diunggah ke slot foto depan yang sama, dan foto depan tetap satu-satunya pintu masuk ke Character Sheet dan Render. Jangan membuat format Sheet kedua (misalnya Sheet 5 panel). Revisi potret dan ganti outfit memakai prompt bertemplat lewat Buat di Gemini yang mempertahankan wajah dari foto depan. Jangan mengklaim wajah terkunci 100%. Keputusan 14 Des 2026: aplikasi Gemini Canvas (misalnya "Sheet Studio") bukan jalur di dalam aplikasi. Bila dibuat, Canvas adalah alat gratis terpisah untuk pemasaran (landing, lead magnet) dan tidak ditautkan dari Langkah 1 sampai 6. Jalan utama Sheet di aplikasi tetap Buat di Gemini dan Salin prompt, karena hanya jalur itu yang membawa data proyek (teks penampilan, produk, Latar) ke prompt. Jangan menambah pengecualian jalur generate luar ketiga tanpa uji yang membuktikan hasilnya lebih baik daripada Buat di Gemini.

### B. Penanganan Error Ramah Pemula (Zero Jargon Teknis)
* Pembeli produk digital sering kali bukan orang teknis. Dilarang menampilkan pesan error mentah seperti `HTTP 401`, `429 Quota Exceeded`, atau `Failed to fetch` langsung ke layar.
* Terjemahkan semua error API ke Bahasa Indonesia yang solutif:
  * *Kunci salah / kosong (401/403):* "API Key belum diisi atau tidak valid. Klik Pengaturan API di pojok kanan atas untuk memeriksa kembali."
  * *Kuota habis / terlalu cepat (429):* "Batas pemakaian API sementara tercapai. Tunggu 1 menit lalu coba klik lagi, atau periksa saldo kredit di akun AI kamu."
  * *Koneksi terputus:* "Koneksi internet terganggu. Tenang, draf ketikanmu sudah tersimpan otomatis."

### C. Keamanan Data Pembeli (Backup & Restore)
* Karena data disimpan di `localStorage`, sediakan fitur **Ekspor Backup (.json)** dan **Impor Backup (.json)** di dalam panel *Proyek Tersimpan* agar pembeli tidak kehilangan puluhan proyek saat ganti HP atau membersihkan cache browser.

### D. Panduan Cepat Mandiri (In-App Onboarding)
* Sediakan modal/laci **"Panduan & Cara Dapat API Key"** yang berisi langkah singkat cara mendapatkan API Key DeepSeek maupun Google AI Studio (gratis/berbayar), sehingga pembeli tidak bingung saat pertama kali membuka produk setelah membeli.

## 3. Standar Desain Wajib (Impeccable, TasteSkill, UI/UX Pro Max & Gemini Frontend Design)

### A. Arah Kreatif & Palet Warna
* **Estetika (v3, gaya stiker):** Meja kerja kreator yang berani dan rapi: kertas krem, garis tinta arang tebal, bayangan padat seperti stiker, stabilo lime. Acuan visual ada di `mockups/xstudio-visual-system.pen` (frame 11 sampai 16) dan `mockups/v3/`.
* **Warna Wajib:**
  * Latar utama: `#F7F5EE` (krem kertas hangat)
  * Kartu / permukaan: `#FDFCF8` (putih tulang bertint krem)
  * Latar redup / sekunder: `#ECE8DC`
  * Tinta utama: `#181815` (JANGAN gunakan hitam murni `#000000` atau putih murni `#FFFFFF`)
  * Aksen utama: `#D3F94F` (stabilo lime) untuk tombol aksi utama, langkah/tab aktif, dan status selesai (misalnya prompt sudah disalin). Latar halaman tetap krem, jangan dijadikan lime.
  * Pastel ilustrasi: langit `#BFE3F2` dan persik `#F6D3C4`, hanya untuk kotak pose kosong, ikon, dan status API. Bukan untuk teks atau tombol.
* **Fondasi v3:**
  * Kartu, tombol, dan kolom isian memakai garis tinta `2px solid #181815`.
  * Bayangan padat tanpa blur: kartu `5px 5px 0 #181815`, tombol utama `4px`, tombol kecil `2px` sampai `3px`. Kolom isian tanpa bayangan; saat fokus memakai bayangan lime bergaris tinta.
  * Sudut: kartu 16 sampai 20px, tombol dan isian 12px, pil 999px.
  * Satu tombol lime per layar. Aksi pembuat (misalnya Buat Karakter) memakai tombol tinta.
  * Komponen bersama ada di blok CSS "Sistem visual v3" di `studio/index.html`. Pakai kelas yang sudah ada (`chip-btn`, `format-card`, `pose-card`, `stepper-chip`, `step-actions`) sebelum membuat gaya baru.
* **Signature Visual Element:** Storyboard di Langkah 5 WAJIB mempertahankan tampilan **Lembar Naskah Film** (nomor scene raksasa `01`–`04` + strip perforasi film vertikal), bukan grid kartu identik yang berulang.

### B. Tipografi & Copywriting
* **Pasangan Font:** Display/Judul menggunakan `Fraunces` (tracking `-0.03em`), teks isi menggunakan `Plus Jakarta Sans`. Dilarang mengganti ke Inter, Roboto, atau Arial.
* **Sentence Case:** Semua label formulir, tombol, dan subjudul wajib menggunakan *Sentence case*. Dilarang menggunakan *ALL CAPS* dengan spasi huruf renggang.
* **Tanpa Eyebrow/Kicker:** Langsung buka setiap bagian dengan heading utama yang jelas dan bermanfaat.
* **Copywriting Jujur:** Bahasa Indonesia lisan kreator yang konkret. Dilarang memakai kata klise AI (*revolusioner, canggih, seamless, elevate, tak tertandingi*) dan dilarang memakai tanda em dash (`—`).

### C. Tata Letak, Aksesibilitas & Gerakan
* **Larangan Visual:** Dilarang memakai gradien warna, teks bergradien, glassmorphism, bayangan blur lembut, `border-left` tebal pada kartu, kotak ikon bulat di atas judul, maupun emoji sebagai ikon (gunakan SVG tipis atau teks).
* **Mobile-First & Thumb-Friendly:** Target sentuh minimal `44x44px` (`52px` untuk tombol utama di bilah bawah). Pertahankan bilah navigasi melayang di bawah layar (`#mobile-sticky-bar`) pada viewport `< 768px`. Di HP, stepper tampil sebagai bilah kemajuan yang bisa dibuka, header memakai tombol ikon, dan Langkah 5 Storyboard menampilkan satu adegan per layar lewat tombol 01 sampai 04.
* **Desktop:** Bilah Kembali/Lanjut (`.step-actions`) menempel di bawah layar. Stepper berupa chip bernomor; di bawah 1180px hanya chip aktif yang berlabel.
* **Gerakan (Motion):** Hanya animasikan `transform` dan `opacity` dengan kurva `cubic-bezier(0.22, 1, 0.36, 1)` berdurasi `180ms–220ms`. Efek tekan tombol stiker: geser `translate` sambil bayangan berubah seketika (bayangan tidak dianimasikan). Hormati `prefers-reduced-motion`.

## 4. Checklist Sebelum Rilis ke Pembeli
Setiap kali Codex menyelesaikan fitur baru, pastikan 4 hal ini terpenuhi:
1. Semua tombol berjalan mulus di layar HP (`375px`) tanpa scroll horizontal.
2. Aplikasi tetap bisa dicoba dari Langkah 1 sampai 6 memakai data contoh **Scripta** meskipun pembeli belum memasukkan API Key.
3. Tidak ada API Key pribadi yang tertinggal di kode sumber.
4. Seluruh teks antarmuka memakai Bahasa Indonesia yang konsisten (kecuali *Character Sheet* dan *Prompt Visual* yang memang harus Bahasa Inggris untuk Google Flow).
