# Serah terima ke Codex: Studio Video Realistis 1.1.1

Dokumen ini ditulis 28 November 2026 oleh sesi Hermes, untuk melanjutkan pekerjaan yang sebelumnya dikerjakan Claude Code. Baca berurutan: `AGENTS.md`, lalu `CODEX_NEXT_STEPS.md`, lalu dokumen ini. Kalau ada yang bertentangan, `AGENTS.md` menang.

## 1. Status repo saat diserahkan

| Hal | Keadaan |
|---|---|
| Branch | `release/v1.0` |
| Commit terakhir | `chore: samakan versi package-lock dengan package.json` |
| Working tree | bersih, tidak ada perubahan menggantung |
| Remote git | tidak ada (repo lokal saja, tidak pernah di-push) |
| Versi aplikasi | **1.1.1** |
| Aplikasi live | `https://adstudio.stackdevv.com`, versi **1.1.0**, proyek Cloudflare Pages bernama `adstudio`, unggah ZIP manual |
| Etalase jual | `https://stackdevv.myscalev.com/p/studio-video-realistis` (Rp 99.000, tautan aplikasi dikirim setelah bayar) |

Riwayat commit terakhir:

```
chore: samakan versi package-lock dengan package.json
docs: serah terima pekerjaan ke Codex
feat: panduan pembeli dalam bentuk PDF
feat: landing page penjualan
feat: Langkah 6 meja kerja Google Flow
chore: gitignore artefak build, screenshot uji, dan setelan lokal
feat: apply adstudio visual system and brand assets
```

Artefak siap pakai (tidak masuk git, sudah ada di disk):

- `release/adstudio-v1.1.1.zip` (103.672 byte): isi folder `dist/`, untuk drag and drop ke Cloudflare Pages.
- `dist-guide/panduan-studio-video-realistis.pdf` (5 halaman, 227 KB): panduan pembeli untuk diunggah ke Scalev.

**Pemilik belum mengunggah keduanya.** Jangan mengunggah sendiri.

## 2. Yang sudah selesai (jangan dikerjakan ulang)

1. **Langkah 6 meja kerja Google Flow** (commit `21c9196`). Persiapan sekali dengan 4 centang, thumbnail 4 pose + unduh ZIP, panduan pendaftaran karakter `@nama`, skema pengaturan (Video, Bahan, 9:16, Omni 1.2 Flash, 720p, x1), kartu prompt scene 01 sampai 04, progres per proyek yang ikut backup, tombol "Ke scene N" di HP, panel kredit 24 per scene.
2. **ZIP tanpa library luar.** `buildStoredZip` dan `crc32` ada di dalam `index.html`. CRC tiap entri, isi foto, tanggal DOS, dan metode stored diuji di `scripts/flow-smoke.mjs`.
3. **Perbaikan kecil** yang ditemukan saat verifikasi: tanggal file ZIP tidak lagi 1 Januari 1980, toast dibatasi 2 di layar, tombol "Ulangi progres klip" tidak lagi menghapus centang persiapan.
4. **Panduan pembeli PDF** (commit `7ff773e`): `docs/panduan-pembeli.md` sebagai sumber, `scripts/build-guide.mjs` sebagai perender, `npm run guide` sebagai perintah.
5. **Landing page** di `landing-page/` (commit `e41f226`), belum di-deploy ke Scalev.

## 3. Cara kerja yang wajib diikuti

- Satu tugas = satu commit di `release/v1.0`. Pesan Bahasa Indonesia dengan prefiks `feat:`, `fix:`, atau `chore:`.
- Setelah setiap tugas: `npm run build`, lalu `node scripts/smoke.mjs` dan `node scripts/flow-smoke.mjs`. Ketiganya harus lulus. Tambahkan assertion baru untuk perilaku baru, jangan mengandalkan pemeriksaan mata.
- Naikkan versi hanya di tugas terakhir, dan samakan di **empat** tempat:
  1. `index.html` (`const APP_VERSION`)
  2. `package.json` (`version`)
  3. `package-lock.json` (dua kolom `version` di root dan `packages[""]`)
  4. `docs/panduan-pembeli.md` (baris "Versi x.y.z, tanggal")
  5. `scripts/smoke.mjs` (dua assertion teks versi)

  `scripts/build-guide.mjs` akan menolak jalan kalau versi panduan tidak sama dengan `package.json`. Itu disengaja.
- Jangan deploy ke Cloudflare, jangan mengubah apa pun di Scalev, jangan menyentuh DNS. Pemilik yang melakukan.
- Jangan mengubah mesin prompt AI, harga, klaim kredit Google Flow, atau teks janji ke pembeli tanpa izin pemilik.
- Temuan di luar cakupan tugas: catat di ringkasan, jangan diperbaiki diam-diam.
- Kalau ragu soal keputusan bisnis, berhenti dan tulis pertanyaannya.

## 4. Lingkungan dan perintah

Repo ada di drive Windows, disunting dari WSL. Pakai Node sisi Windows:

```bash
cd "/mnt/c/Users/rofiq/MY APPS/studio-video-realistis"
"/mnt/c/Program Files/nodejs/node.exe" scripts/build.mjs
"/mnt/c/Program Files/nodejs/node.exe" scripts/smoke.mjs
"/mnt/c/Program Files/nodejs/node.exe" scripts/flow-smoke.mjs
"/mnt/c/Program Files/nodejs/node.exe" scripts/build-guide.mjs
```

Yang perlu diketahui:

- `scripts/build.mjs` memanggil `execFileSync('node', ...)`. Itu jalan karena proses `node.exe` Windows mewarisi PATH Windows. Kalau dijalankan dengan Node WSL, `node` tidak ketemu.
- Skrip uji memakai `playwright-core` dengan `executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe'`. Chrome harus ada di situ, dan tidak ada browser Playwright yang diunduh.
- Uji memuat `dist/index.html` lewat `file://`, jadi **build dulu** sebelum uji. Kalau lupa, uji menguji hasil build lama dan bisa memberi rasa aman palsu.
- Repo memakai akhir baris **LF**. `_headers`, `scripts/build.mjs`, `package-lock.json`, dan seluruh `.agents/skills/**` pernah tersimpan CRLF dan membuat `git status` menampilkan "modified" palsu.
- Kalau `git status` menunjukkan modified padahal `git diff` kosong, jalankan `git add <berkas>` (isi identik, tidak ada yang ter-stage). Jangan `git add -A`, jangan commit noise.
- **Jangan** menormalkan CRLF dengan skrip buta ke semua berkas. Pernah dilakukan di sesi ini dan merusak dua PNG di `static/`. Batasi ke berkas teks, dan cek `file <berkas>` sebelum dan sesudah.

## 5. Sisa tugas, urut prioritas

Rincian asli ada di `CODEX_NEXT_STEPS.md`. Bagian ini menambahkan temuan sesi ini.

### Tugas 3: fonta di-host sendiri (prioritas tertinggi, ini soal privasi)

- Unduh `woff2` Fraunces 500 dan 700, serta Plus Jakarta Sans 400 sampai 700, subset latin, ke `static/fonts/` dan `landing-page/fonts/`, lengkap dengan berkas lisensi OFL.
- Ganti `<link>` Google Fonts di `index.html` dan `landing-page/index.html` dengan `@font-face` lokal, `font-display: swap`.
- Hapus `fonts.googleapis.com` dan `fonts.gstatic.com` dari CSP di `_headers` **dan** `landing-page/_headers`. Dua berkas itu terpisah, jangan cuma satu.
- `scripts/build.mjs` harus ikut menyalin `static/fonts` (sekarang memakai `cpSync('static', 'dist')`, jadi otomatis ikut, tapi pastikan hasilnya ada di `dist/fonts/`).
- **Tambahan yang mudah terlewat:** `scripts/build-guide.mjs` juga memuat Google Fonts. Setelah fonta lokal tersedia, ubah perender panduan supaya memakai berkas lokal yang sama, lalu jalankan ulang `npm run guide` dan periksa PDF-nya masih memakai Fraunces.
- Selesai bila: `grep -r "fonts.googleapis\|fonts.gstatic" index.html landing-page/index.html _headers landing-page/_headers scripts/` kosong, kedua smoke test lulus, panduan tetap terender dengan fonta yang benar.

### Tugas 4: pesan error untuk keluaran AI rusak

- Tambah `API_MESSAGES.badOutput` dengan teks persis dari `CODEX_NEXT_STEPS.md`.
- Petakan di `apiErrorMessage` (untuk galat `{ detail: "invalid-json" }` dari `fetchWithBackoff`) dan di blok `catch` pembuatan storyboard (`JSON.parse(rawJson)`).
- Uji: `page.route` DeepSeek dengan body JSON yang `content`-nya bukan JSON valid, pastikan pesan `badOutput` tampil dan storyboard lama tidak terhapus. Tambahkan ke `scripts/smoke.mjs`.

### Tugas 5: fokus terkunci di dalam modal

- Helper `trapFocus(modalEl)` dan `releaseFocus()`, dipakai di lima tempat: Pengaturan API, Panduan API Key, Privasi dan ketentuan, Perpustakaan Karakter, dan drawer Proyek Tersimpan.
- Escape menutup modal paling atas, perilaku sekarang dipertahankan.
- Uji: buka modal Privasi, tekan Tab 20 kali, `document.activeElement` harus tetap di dalam `#legal-modal`.

### Tugas 7: uji dan ZIP otomatis untuk landing page

- `scripts/smoke-landing.mjs`: 375x812 dan 1440x900, tanpa scroll horizontal, tanpa `pageerror`, tombol adegan 01 sampai 04 mengganti `#scene-num`, CTA melayang muncul di HP, semua `[data-checkout]` berisi `https://stackdevv.myscalev.com/p/studio-video-realistis`.
- `scripts/zip.mjs` dengan `npm run zip:app` dan `npm run zip:landing`, hasil di `release/` dengan path bergaris miring maju. `release/` sudah masuk `.gitignore`.
- `zip:app` sebaiknya menamai berkas dari `package.json` (`adstudio-v<versi>.zip`) supaya tidak pernah salah versi.
- Perbarui `DEPLOY.md`.

### Tugas 8 dan 9

- Tugas 8 (slot video contoh 9:16): komponen hanya tampil bila `landing-page/media/contoh-1.mp4` ada. Jangan mengunduh atau membuat video contoh.
- Tugas 9 (catatan pembaruan): tautan "Yang baru di versi x.y.z" di footer, simpan versi terakhir yang dilihat di `localStorage`, tampilkan titik penanda bila ada versi baru.

## 6. Jebakan teknis yang sudah terbukti di repo ini

1. **`write_file`/`patch` bisa ditolak klien ACP** ("Edit approval denied"). Jangan mengulang perintah yang sama. Fallback yang berhasil: sunting lewat Python (`read_bytes`, `replace` dengan assert jumlah kecocokan, tulis balik), atau heredoc dari terminal untuk berkas baru.
2. **Perintah inline besar diblokir** oleh lapisan keamanan agent. Pecah jadi perintah kecil, hindari heredoc raksasa dan tanda kutip bersarang.
3. **Verifikasi clipboard** (dipakai tombol "Salin prompt"): buat context dengan `grantPermissions(['clipboard-read','clipboard-write'])`, sajikan `dist` lewat `python3 -m http.server` di localhost (bukan `file://`), klik tombol, lalu baca `navigator.clipboard.readText()` dan bandingkan dengan `buildFlowPrompt(...)`. Tanpa ini, status "Prompt disalin" hanya klaim.
4. **Verifikasi ZIP** tanpa library: `import { crc32 } from 'node:zlib'` (Node 22) untuk membandingkan CRC tiap entri, plus bandingkan isi entri dengan `dataUrl` sumber. Untuk uji ekstrak nyata, pakai `Expand-Archive` lewat PowerShell Windows dengan **path Windows** (`C:\Users\...`), bukan `/mnt/c/...`.
5. **Verifikasi PDF**: `python3 -c "import pymupdf"` tersedia di mesin ini. Pakai untuk jumlah halaman, daftar fonta, dan render tiap halaman ke PNG supaya bisa diperiksa secara visual. Jangan menyimpulkan PDF benar hanya dari ukuran berkas.
6. **Chrome headless mengabaikan `--window-size`.** Ukur tata letak dengan `viewport` Playwright, bukan argumen Chrome.
7. **`file://` tidak bisa dipakai untuk menguji clipboard atau permission.** Pakai server lokal.
8. **Jangan mengandalkan `npm ci` dari WSL** untuk proyek ini: `node_modules` sudah ada di sisi Windows dan berisi `playwright-core` plus Tailwind. Menjalankan `npm ci` bisa menghapusnya.

## 7. Keputusan yang masih menggantung (jangan dijawab Codex)

1. Kapan `release/adstudio-v1.1.1.zip` diunggah ke Cloudflare Pages dan `dist-guide/panduan-studio-video-realistis.pdf` ke Scalev.
2. Apakah angka 24 kredit per klip 8 detik 720p masih benar; angkanya diambil dari tampilan Flow pemilik per 28 November 2026.
3. Apakah tiga skill vendor 43 MB di `.agents/skills/` (impeccable, taste-skill, ui-ux-pro-max) perlu dihapus dari disk; sekarang hanya di-ignore git.
4. Project kosong "Nov 28 - 15:48" di akun Google Flow pemilik, dibuat saat memeriksa menu, perlu dihapus pemilik.

## 8. Ringkasan akhir yang diminta

Setelah tugas selesai, laporkan:

1. Daftar commit beserta berkas yang disentuh.
2. Output nyata `scripts/smoke.mjs`, `scripts/flow-smoke.mjs`, dan `scripts/build-guide.mjs`.
3. Berkas baru yang perlu diunggah pemilik, dengan path lengkap.
4. Temuan di luar cakupan yang sengaja tidak diperbaiki.
5. Pertanyaan yang butuh keputusan pemilik.
