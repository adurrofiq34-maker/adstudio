# Brief status perbaikan AdStudio (per 8 Desember 2026)

Bahan diskusi untuk Gemini. Isinya: apa yang sudah dikerjakan dari peta jalan perbaikan,
apa yang belum, dan keputusan apa yang perlu dibahas sebelum lanjut.

## 1. Posisi aplikasi hari ini

- **Versi live:** 1.7.0 di adstudio.stackdevv.com (landing di `/`, aplikasi di `/studio/`),
  dideploy 8 Des 2026 dari commit `3cfe7e4` di branch main. Main = production.
- **Bentuk kode:** satu file `studio/index.html` (sekitar 9.777 baris, Vanilla JS + Tailwind),
  hosting statis Cloudflare Pages, kode lisensi per pembeli, halaman `/admin/`.
- **Tes otomatis:** 26 skrip tes (Playwright), semuanya lulus di rilis 1.7.0.
- **Model bisnis tetap:** BYOK (kunci Gemini/DeepSeek milik pembeli), Rp 99.000 sekali bayar
  lewat Scalev, render video tetap di Google Flow milik pembeli.

## 2. Catatan penomoran (penting supaya tidak tertukar)

Nomor paket di dokumen perintah dan nomor di riwayat kode **tidak sama**:

| Di dokumen perintah | Di riwayat kode (commit) |
|---|---|
| P7-1 Product multi-sisi, P7-3 Kunci lokasi | P12a (`ee99a23`) |
| P8-1 Sistem 3 sheet | P13a (`aea2e1a`) |
| P8-2 sampai P8-7 | Rencana P13b, P13c, P13d (belum dikerjakan) |

Di riwayat kode juga ada "P8" lain (cerita lewat suara, `acbd79e`) yang **bukan** P8 di
dokumen perintah. Sejak P8-1, paket roadmap P8 diberi nomor P13 di kode.

Pembagian P13 yang diusulkan, mengikuti urutan di dokumen perintah P8:

- **P13a** = P8-1 (sudah selesai)
- **P13b** = P8-2 + P8-3
- **P13c** = P8-4 + P8-5
- **P13d** = P8-6 + P8-7

## 3. Fondasi P0 sampai P7: sudah selesai semua

| Paket | Isi | Status | Commit |
|---|---|---|---|
| P0 | Repo disamakan dengan versi live | Selesai | sebelum `fd87550` |
| P1 | Prompt adegan mengikuti Character Sheet aktif (bug preset) | Selesai | `fd87550` |
| P2 | Aktivitas/lokasi per adegan, "sitting at a wooden desk" dibuang | Selesai | `e5bb939` |
| P3 | Kunci realisme (tangan, kulit, HP, ejaan nama produk) + peringatan dialog | Selesai | `1ae1cb9` |
| P4 | Preset aktivitas, usia 50+, regenerasi penuh sheet | Selesai | `d7bf686` |
| P5 | Landing jujur soal billing Gemini, garansi 7 hari, rapian prompt | Selesai | `0728d18` |
| P6-1 sampai P6-4 | Format baru, perpustakaan karakter, cuplikan prompt, multi-format | Selesai | `0f2fe8e`, `171bdc3` |
| P6-5, P6-6 | Caption + hashtag, bab "Jual jasa" di panduan PDF | Selesai (kode) | `171bdc3` |
| P6-7, P6-8 | Vlog candid, rangkaian 8 adegan, penjaga panjang dialog | Selesai | `e11902e` |
| P7 (dirujuk P8) | Jenis produk, product multi-sisi, kunci lokasi, dialog 2 orang | Selesai | `acbd79e`, `ee99a23`, `3bcf523` |

Tambahan di luar dokumen perintah yang juga sudah masuk: gaya pose, karakter suara, nada per
adegan, sudut cerita naskah (P9), foto pose realistis + isi dari foto (P10), kesinambungan antar
adegan (P11), desain v4, logo baru, rasio 9:16/16:9, jumlah adegan 2/4/6/8 (rilis 1.6.0).

Yang perlu dikonfirmasi Rofik: patokan harga di bab "Jual jasa" (P6-6) sudah disetujui atau
masih draf.

## 4. Status Paket 8 (analisis Aksara, 7 Des 2026)

| Sub-fitur | Status | Rencana rilis |
|---|---|---|
| P8-1 Sistem 3 sheet | **Selesai, live di 1.7.0** | P13a |
| P8-2 Formula Viral 5 blok | Belum | P13b |
| P8-3 Struktur konversi di naskah | Belum (ada dasar) | P13b |
| P8-4 Audio & Voice Sheet | Belum (ada dasar) | P13c |
| P8-5 Finishing & QC di Langkah 6 | Belum | P13c |
| P8-6 Pemilih engine video | Belum | P13d |
| P8-7 Ide + auto-storyboard dari ide | Belum (ada dasar) | P13d |

### P8-1 Sistem 3 sheet: SELESAI

Sudah ada di aplikasi:
- Location Sheet empat kolom: latar, properti/meja, pencahayaan, suasana (kolom Suasana baru).
- Location Sheet jadi lokasi bawaan semua adegan; adegan yang dipilih pindah tempat tetap
  memakai lokasinya sendiri.
- Product Sheet dikunci kata per kata ke setiap prompt adegan, walau tanpa foto (produk fisik
  dan aplikasi). Produk jenis "Cukup disebut" sengaja tidak dikunci.
- Panel "Tiga sheet" di Langkah 5: tiga teks yang ditempel ke prompt + status kuncinya.
- Ikut di salin prompt, prompt Flow, Prompt Formula (.txt), gambar scene, dan backup JSON.

Kriteria terima (ubah satu kata di Location Sheet, semua prompt ikut; detail label produk ikut
ke prompt) sudah diuji otomatis (`test-p13-tiga-sheet`). **Belum:** uji render di Flow oleh Rofik.

### P8-2 Formula Viral 5 blok: BELUM

Yang sudah ada dan bisa jadi titik awal:
- Kunci realisme P3 sudah mencakup sebagian isi blok "Anti-AI" (tekstur kulit, tangan, dll.).
- Lokasi dan gaya kamera format sudah ada (bahan untuk blok "Setting" dan "Camera Movement").
- Tombol "Unduh Prompt Formula (.txt)" sudah ada, tapi itu ekspor teks, **bukan** template
  5 blok. Namanya mirip, perlu dibedakan supaya pembeli tidak bingung.
- Gambar scene per adegan (Gemini Image) sudah ada, jadi mode image-first (P8-2c) sebagian
  sudah punya bahan.

Yang belum: template 5 blok (Global Style, Camera Movement, Setting, Anti-AI, Camera
Instruction + End Note), saklar per blok per adegan, alur image-first yang eksplisit.

### P8-3 Struktur konversi di naskah: BELUM

Yang sudah ada: panduan statis "Alur ritme" (Hook, Isi 2-3 poin, CTA) di Langkah 4, pilihan
"Sudut cerita" (P9) yang memaksa AI memakai sudut tertentu, penjaga panjang dialog per adegan.

Yang belum: pemilih struktur Hook, Problem, Solution, Proof, CTA; pemilih 5 jenis hook;
framework PAS; level awareness; struktur yang terlihat di storyboard; panduan A/B test di
Langkah 6.

### P8-4 Audio & Voice Sheet: BELUM

Yang sudah ada: ejaan bunyi nama produk ("pronounced ...", dari P3f), karakter suara dan nada
per adegan (P9).

Yang belum: Voice Sheet untuk semua kata sulit di dialog, panduan setting ElevenLabs,
checklist 5 lapis audio (dialog, ambience, musik, SFX/foley, room tone), peringatan etika
kloning suara.

### P8-5 Finishing & QC di Langkah 6: BELUM

Langkah 6 sekarang: persiapan sekali di Flow, salin dan generate per adegan, centang "Klip
sudah jadi", caption + hashtag, panduan singkat gabung klip di CapCut.

Yang belum: color match, cek 6 artifact (flicker, warping, texture melting, lipsync drift,
ghosting, cahaya tidak konsisten) + cara menutupinya, setelan export, QC 7 poin yang bisa
dicentang per proyek.

### P8-6 Pemilih engine video: BELUM

Belum ada sama sekali. Aplikasi masih khusus Google Flow (prompt, estimasi kredit, panduan).

### P8-7 Ide + auto-storyboard dari ide: BELUM

Yang sudah ada: "Sudut cerita" acak (P9), multi-format sampai 3 format (P6-4), cerita lewat
suara (rekam ide, AI isi formulir).

Yang belum: langkah "Ide" (target + masalah + solusi, 10 ide), pilih satu ide jadi alur cerita
+ prompt per shot.

## 5. Rencana lain yang juga belum dikerjakan

Dari `docs/rencana-pengembangan-1.6.md` (disepakati 5 Des 2026):

| Butir | Status |
|---|---|
| Jumlah adegan 2/4/6/8 | Selesai (1.6.0, awalnya direncanakan 4/6/8/10) |
| Rilis 1.6.0 | Selesai |
| Putaran penguatan: daftar cek uji ujung ke ujung dengan API asli di HP | Belum |
| Audit semua pesan error (bahasa pemula) | Belum |
| Ukur waktu muat aplikasi di HP | Belum |
| Formulir "Usul fitur" ke `/admin/` | Belum |
| Cerita halus tahap 1: jenis produk Tersirat + 3 kerangka | Belum |
| Cerita halus tahap 2: jenis shot per adegan | Belum |
| Cerita halus tahap 3: adegan Sisipan (tanpa kredit Flow) | Belum |
| Cerita halus tahap 4: Tokoh 3 figuran | Belum |

Artinya ada **dua antrean yang bersaing**: Paket 8 (P13b sampai P13d) dan rencana 1.6
(penguatan + Cerita halus). Urutan antara keduanya belum diputuskan.

## 6. Hal yang perlu didiskusikan dengan Gemini

1. **Urutan antrean.** Lanjut P13b dulu, atau putaran penguatan dulu (sudah tertunda sejak
   1.6.0), atau Cerita halus tahap 1? Rencana 1.6 bilang fitur besar ditahan sampai ada
   minimal 3 pembeli yang memintanya.
2. **P8-2 vs fitur yang sudah ada.** Blok "Anti-AI" tumpang tindih dengan kunci realisme P3.
   Formula Viral sebaiknya menggantikan, membungkus, atau hanya menambah? Dan nama
   "Formula Viral" vs tombol "Prompt Formula (.txt)" perlu dibedakan.
3. **P8-3 dan durasi.** Pembagian waktu Aksara (Hook 0-3 detik, Problem 3-7, Solution 7-15)
   dibuat untuk video pendek. AdStudio bekerja per adegan 8 detik (2/4/6/8 adegan). Bagaimana
   memetakan 5 bagian ke 2 adegan dan ke 8 adegan? Bagaimana hubungannya dengan "Sudut
   cerita" P9 dan kerangka Cerita halus (Uji buta, Demo ajaib, Sebelum dan sesudah)?
4. **P8-5 setelan export.** Dokumen menulis 1080x1920 9:16, padahal aplikasi sudah punya rasio
   16:9. Setelan export sebaiknya mengikuti rasio proyek.
5. **P8-6 engine lain vs AGENTS.md.** AGENTS.md menyebut aplikasi ini persiapan untuk Google
   Flow dan melarang API video generator. Pemilih engine hanya mengubah teks prompt (tidak
   memanggil API), jadi aturan itu tidak dilanggar, tapi arah produk bergeser dari "khusus
   Flow". Estimasi kredit engine lain juga perlu sumber yang bisa diverifikasi, bukan tebakan.
6. **P8-4 ElevenLabs.** Panduan setting alat luar bisa cepat usang. Cukup checklist + istilah
   umum, atau angka setting spesifik?
7. **P8-7 vs fitur yang ada.** Langkah "Ide" baru bisa tumpang tindih dengan Sudut cerita,
   cerita lewat suara, dan multi-format. Di mana posisinya di alur 6 langkah?
8. **Ukuran aplikasi.** File sudah sekitar 9.800 baris dan memuat semua di HP. Setiap paket
   menambah ratusan baris. Perlu target batas waktu muat sebelum menambah fitur besar?
9. **Uji render Flow.** P13a belum diuji render oleh Rofik. Sebaiknya uji itu selesai dulu
   sebelum P13b, karena P13b juga mengubah teks prompt.

## 7. Batasan yang tetap berlaku untuk semua paket

- Satu paket = satu sesi = satu branch; diagnosis + rencana dulu, berhenti untuk persetujuan
  Rofik sebelum menulis kode; berhenti sebelum merge, push, dan deploy.
- Verifikasi lewat teks prompt di preview + tes otomatis. Tidak login ke akun Google Rofik dan
  tidak memakai kredit Flow; uji render dilakukan Rofik sendiri.
- Jangan sentuh checkout Scalev, harga Rp 99.000, sistem pembayaran, kode lisensi, data
  pengguna, dan copy landing.
- Ikuti `AGENTS.md`: BYOK, tanpa API video generator, tanpa testimoni palsu, tanpa klaim
  penghasilan, tanpa API key tertanam di kode.
- Yang ditiru dari Aksara hanya teknik dan fitur. Klaim Aksara yang belum terverifikasi
  ("50 juta dalam 30 hari", "5.000+ member", testimoni) tidak dipakai di mana pun.
