# Langkah lanjutan untuk Codex: Studio Video Realistis v1.2

Baca `AGENTS.md` dulu. Semua aturan di sana tetap berlaku (BYOK, tanpa API video, tanpa API Key di kode, Bahasa Indonesia, sentence case, tanpa em dash, palet krem/arang/lime, 375px tanpa scroll horizontal, demo Scripta jalan tanpa API Key).

## Kondisi saat ini (27 November 2026)

- Aplikasi v1.1.0 live di `https://adstudio.stackdevv.com` (Cloudflare Pages, proyek `adstudio`, upload ZIP manual). Isinya: tombol bantuan email, modal Privasi & ketentuan (`#privasi`), batas waktu fetch, `navigator.storage.persist()`, pengingat backup, meta OG, favicon, dan Cloudflare Web Analytics.
- Produk dijual di Scalev: `https://stackdevv.myscalev.com/p/studio-video-realistis` (Rp 99.000, link aplikasi dikirim setelah bayar). Link aplikasi sengaja terbuka, tanpa lisensi atau aktivasi.
- Landing page ada di `landing-page/` (HTML statis, belum di-deploy). CTA sudah mengarah ke link Scalev di atas.
- **Perubahan v1.1.0 dan folder `landing-page/` belum di-commit.**

## Cara kerja

1. Kerjakan tugas sesuai urutan. Satu tugas = satu commit di branch `release/v1.0`, pesan commit berbahasa Indonesia dengan prefiks `feat:` / `fix:` / `chore:`.
2. Setelah setiap tugas yang menyentuh aplikasi: jalankan `npm run build` lalu `node scripts/smoke.mjs`. Keduanya harus lulus. Tambahkan assertion baru ke `scripts/smoke.mjs` untuk perilaku baru.
3. Naikkan `APP_VERSION` di `index.html` dan `version` di `package.json` menjadi `1.2.0` di tugas terakhir saja.
4. Jangan deploy ke Cloudflare, jangan mengubah apa pun di Scalev, dan jangan mengubah DNS. Pemilik yang melakukannya.
5. Kalau sebuah tugas butuh keputusan bisnis (harga, teks janji ke pembeli, domain), berhenti dan tulis pertanyaannya di ringkasan akhir. Jangan menebak.

---

## Tugas 0: Commit pekerjaan yang tertunda

- Commit 1: `feat: v1.1.0 bantuan email, privasi, timeout, pengingat backup` berisi `index.html`, `_headers`, `package.json`, `scripts/`, `static/`.
- Commit 2: `feat: landing page penjualan` berisi `landing-page/`.
- Biarkan `copywriting_desain_landing_page_scalev.md` dan file ini ikut commit 2 sebagai dokumentasi.

## Prioritas 1 (sebelum promosi dimulai)

### Tugas 1: Header aplikasi sesak di 375px
Tombol "+" (proyek baru) menempel ke tepi kanan layar di lebar 375px.
- Rapikan baris tombol header di `< 640px` (misalnya kurangi padding, atau pindahkan "Panduan" ke dalam menu Pengaturan API di HP).
- Semua target sentuh tetap minimal 44x44px, tidak ada scroll horizontal.
- Smoke test: assert setiap tombol header punya `getBoundingClientRect().right <= innerWidth - 8`.

### Tugas 2: Panduan pembeli (PDF) - SELESAI 28 November 2026
Deskripsi Scalev dan landing page menjanjikan "Panduan praktis siap pakai (PDF)". File-nya belum ada.

> Sudah dikerjakan: `docs/panduan-pembeli.md`, `scripts/build-guide.mjs`, dan `npm run guide` menghasilkan `dist-guide/panduan-studio-video-realistis.pdf` (5 halaman A4). Jangan dikerjakan ulang. Kalau versi aplikasi naik, samakan baris "Versi x.y.z" di panduan karena perender menolak jalan bila berbeda.
- Tulis `docs/panduan-pembeli.md` dengan bahasa pemula, berisi:
  1. Membuka aplikasi dan mencoba contoh Scripta.
  2. Membuat API Key DeepSeek (isi saldo, buat kunci, tempel, Uji koneksi).
  3. Membuat API Key Google AI Studio, plus catatan bahwa gambar karakter butuh billing aktif, atau pakai mode Unggah Karakter Manual.
  4. Langkah 1 sampai 6 di aplikasi, satu paragraf per langkah.
  5. Memasukkan gambar karakter dan prompt per adegan ke Google Flow.
  6. Backup dan pindah perangkat.
  7. Kontak bantuan `contact@stackdevv.com`.
- Jangan tulis harga pihak ketiga (DeepSeek, Google) sebagai angka pasti. Arahkan pembeli ke halaman harga resmi masing-masing.
- Buat `scripts/build-guide.mjs` yang merender markdown itu ke `dist-guide/panduan-studio-video-realistis.pdf` memakai `playwright-core` (`page.pdf`), dengan gaya editorial yang sama (Fraunces + Plus Jakarta Sans, krem, A4).
- Tambahkan script `npm run guide`.

### Tugas 3: Fonta di-host sendiri
Aplikasi dan landing page memuat Google Fonts, sehingga IP pengunjung terkirim ke Google. Modal Privasi tidak menyebutkan hal ini.
- Unduh file `woff2` Fraunces (500, 700) dan Plus Jakarta Sans (400 sampai 700) subset latin ke `static/fonts/` dan `landing-page/fonts/`, lengkap dengan lisensi OFL.
- Ganti `<link>` Google Fonts dengan `@font-face` lokal (`font-display: swap`).
- Hapus `fonts.googleapis.com` dan `fonts.gstatic.com` dari CSP di `_headers` dan `landing-page/_headers`.
- `scripts/build.mjs` harus ikut menyalin folder fonta.

### Tugas 4: Pesan error untuk keluaran AI yang rusak
`fetchWithBackoff` sekarang melempar `{ detail: "invalid-json" }`, dan parsing storyboard (`JSON.parse(rawJson)`) bisa gagal. Keduanya jatuh ke pesan umum.
- Tambahkan `API_MESSAGES.badOutput`: "Jawaban AI terpotong atau tidak sesuai format. Klik tombol lagi untuk membuat ulang. Naskahmu tetap tersimpan."
- Petakan di `apiErrorMessage` dan di blok `catch` pembuatan storyboard.
- Smoke test: route DeepSeek dengan body JSON berisi `content` yang bukan JSON valid, lalu pastikan pesan `badOutput` tampil dan storyboard lama tidak terhapus.

### Tugas 5: Fokus terkunci di dalam modal
Modal Pengaturan API, Panduan, Privasi, Perpustakaan Karakter, dan drawer Proyek memindahkan fokus saat dibuka, tapi Tab masih bisa keluar ke halaman di belakangnya.
- Buat satu helper `trapFocus(modalEl)` / `releaseFocus()` dan pakai di semua modal.
- Escape menutup modal paling atas (perilaku sekarang dipertahankan).
- Smoke test: buka modal Privasi, tekan Tab 20 kali, lalu pastikan `document.activeElement` tetap di dalam `#legal-modal`.

## Prioritas 2 (setelah penjualan pertama)

### Tugas 6: Peringatan ruang penyimpanan
- Saat memuat dan setelah mengunggah foto, panggil `navigator.storage.estimate()`. Kalau pemakaian di atas 80% kuota, tampilkan banner di panel Proyek: "Ruang penyimpanan browser hampir penuh. Ekspor backup lalu hapus proyek lama."
- Abaikan dengan aman bila API tidak tersedia.

### Tugas 7: Smoke test dan ZIP otomatis untuk landing page
- Buat `scripts/smoke-landing.mjs`: buka `landing-page/index.html` di 375x812 dan 1440x900, lalu assert:
  - tidak ada scroll horizontal dan tidak ada `pageerror`;
  - tombol adegan 01 sampai 04 mengganti `#scene-num`;
  - CTA melayang muncul di HP setelah hero lewat;
  - semua `[data-checkout]` berisi `https://stackdevv.myscalev.com/p/studio-video-realistis`.
- Buat `scripts/zip.mjs` dan script `npm run zip:app` / `npm run zip:landing`. Keduanya menghasilkan ZIP dengan path bergaris miring maju (`/`) di `release/`. Tambahkan `release/` ke `.gitignore`.
- Perbarui `DEPLOY.md` dengan perintah baru ini.

### Tugas 8: Slot video contoh 9:16 di landing page
Copywriting menyarankan 1 sampai 2 video hasil nyata. Videonya belum ada.
- Siapkan komponen yang menampilkan `landing-page/media/contoh-1.mp4` (+ `poster.jpg`) di dalam bingkai HP sebagai pengganti mockup storyboard, **hanya bila file itu ada**. Kalau tidak ada, mockup storyboard tetap tampil.
- Video: `muted`, `playsinline`, `loop`, `preload="none"`, tanpa autoplay bila `prefers-reduced-motion`.
- Jangan membuat atau mengunduh video contoh. Pemilik akan menaruh file-nya sendiri.

### Tugas 9: Catatan pembaruan di aplikasi
- Tambahkan tautan kecil "Yang baru di versi 1.2.0" di footer yang membuka modal berisi daftar perubahan singkat (sentence case, tanpa jargon).
- Simpan versi terakhir yang dilihat di `localStorage`, lalu tampilkan titik kecil di tautan bila ada versi baru.

## Di luar cakupan (jangan dikerjakan)

- Sistem lisensi, kode aktivasi, atau login pembeli (keputusan v1.x: link terbuka).
- Integrasi webhook Scalev, backend, Supabase, atau database apa pun.
- API pembuat video (Veo, fal.ai, Runway, Kling, dan sejenisnya).
- Mengubah harga, klaim kuota Google Flow, atau teks janji di landing page tanpa persetujuan pemilik.

## Ringkasan akhir yang diminta

Setelah selesai, tulis ringkasan berisi:
1. Daftar commit.
2. Hasil `node scripts/smoke.mjs` dan `node scripts/smoke-landing.mjs`.
3. File baru yang perlu diunggah pemilik (ZIP aplikasi, ZIP landing page, PDF panduan untuk Scalev).
4. Pertanyaan yang butuh keputusan pemilik.
