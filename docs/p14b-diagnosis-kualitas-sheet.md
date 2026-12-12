# P14b: diagnosis kualitas gambar Sheet (12 Des 2026, dasar main 3bf6d58 = 1.33.0)

Ditulis sebelum kode diubah. Baris merujuk `studio/index.html` di 3bf6d58.

## Catatan soal dua gambar pembanding

- Kedua lampiran yang sampai ke sesi ini sudah diperkecil oleh klien obrolan (1086x1448 dan
  911x2000, WebP), jadi ukuran file asli (768x1376 dan 1866x4095) tidak bisa diukur ulang dari
  lampiran. Angka asli diambil dari brief.
- 768x1376 berasio 9:16 (0,558), padahal prompt Character Sheet meminta 3:4. Lampiran yang
  sampai berasio 3:4 persis. Jadi berkas 768x1376 kemungkinan bukan berkas yang sama dengan
  lampiran, atau Gemini memotong ke 9:16. Ini perlu Rofik cek di berkas aslinya.
- Lampiran Character Sheet TIDAK memuat label panel bahasa Indonesia, dan JUSTRU memuat strip
  metadata (Nama/Gender/Tinggi/Berat/Hijab), dengan nama kolom diterjemahkan Gemini ke bahasa
  Indonesia. Deskripsi brief ("label panel Indonesia, strip metadata tidak ada") cocok dengan
  Sheet gabungan buatan aplikasi (composeSheet), bukan dengan lampiran. Label panel gabungan
  itu berbahasa Inggris ("FACE · FRONT"), judul dan nama kolom metadata juga Inggris.

## 1. Prompt Sheet yang dipakai aplikasi

- Terbukti sama dengan docs/muse/: tombol Salin prompt dan Buat di Gemini memakai
  `museSheetPrompt` (8861), yang mengambil JSON `#muse-sheet-prompts` (3124) hasil
  `scripts/tanam-muse.mjs` dari ketiga file docs/muse/ kata per kata (test-p13x menjaganya).
  Yang diganti hanya placeholder nama, gender, hijab, nama produk, dan Latar (8832-8859).
- Rasio aspek: Karakter 3:4 dan Lokasi 1:1 ditulis di prompt. Produk tidak menyebut rasio
  ("one high-resolution product sheet", kisi 3x2).
- Resolusi keluaran: TIDAK ada permintaan resolusi atau ketajaman per panel di ketiga prompt.
  Satu-satunya angka piksel adalah syarat foto sumber "at least 1024 px".
- Realisme: ada (cahaya keras satu arah, white balance netral, lensa potret, tekstur kulit
  alami tanpa frasa cacat palsu, tanpa beauty retouching). Yang kurang: tidak ada permintaan
  foto asli (bukan render/ilustrasi), tekstur kain dan helai rambut, dan larangan kulit
  dihaluskan seperti filter secara eksplisit di blok keluaran. Latar putih dan cahaya studio
  memang diminta untuk Karakter, jadi "latar putih bersih, cahaya studio" pada Sheet adalah
  sesuai desain acuan identitas, bukan kesalahan.
- Strip metadata: diminta (NAME/GENDER/HEIGHT/WEIGHT/HIJAB). Prompt tidak melarang
  menerjemahkan nama kolom, jadi Gemini bisa menulis "Nama/Tinggi/Berat".

## 2. Jalur generate di dalam aplikasi (API Key)

- Model `gemini-3.1-flash-image`, cadangan `-preview` (10170).
- `imageConfig` hanya `aspectRatio` (8524, 8569, 10262, 13596). `imageSize` tidak pernah
  dikirim, jadi selalu bawaan 1K (sisi panjang sekitar 1200 px untuk 3:4). API mendukung
  "2K" dan "4K" (ai.google.dev, harga keluaran 1K sekitar US$0,067, 2K US$0,101,
  4K US$0,151 per gambar).
- Aplikasi TIDAK membuat Sheet gabungan lewat API; API hanya membuat foto tiap sudut,
  Acuan gerak, dan gambar adegan.
- Foto tiap sudut hasil API disimpan apa adanya (8530). Gambar adegan hasil API dikecilkan
  ke 1280 px JPEG 0,85 (13602), di luar cakupan Sheet.

## 3. Jalur Buat di Gemini

- Panel 3 langkah (geminiStepsHtml, 8987-9003): tempel prompt, lampirkan foto, unduh hasil.
  Terbukti TIDAK ada langkah memilih/menegaskan rasio, dan tidak ada instruksi mengunduh
  ukuran penuh (bukan tangkapan layar atau simpan dari pratinjau). Pengguna menerima apa pun
  bawaan Gemini.

## 4. Kompresi unggahan

- Terbukti. `uploadSheetFile` (9459) memanggil `compressImageSource(file, 2400, 0.9)` (6294):
  sisi panjang dipotong ke 2400 px dan SELALU disandikan ulang ke JPEG 0,9, juga untuk PNG
  kecil. Berkas 1866x4095 tersimpan 1094x2400 JPEG; berkas 768x1376 tetap 768x1376 tetapi
  PNG berubah jadi JPEG lossy. Hasil ini yang tampil di pratinjau, diunduh, dan masuk ZIP
  (sheetSpecs memakai `upload.dataUrl` apa adanya, 9611-9614). Tanpa peringatan.
- Penyimpanan gambar di IndexedDB (imageDb), bukan localStorage, jadi tidak ada batas 5 MB.
  Batas yang ada: berkas di atas 10 MB ditolak (`isAllowedImageFile`, 6306).
- Uji ukur dimensi berjalan di tes baru (scripts/test-p14b.mjs).

## 5. Aritmetika panel

- Terbukti. Satu gambar 3:4 bawaan 1K (sekitar 896x1200) dibagi kisi 3x3 berarti tiap panel
  sekitar 300x400 px, bahkan sebelum strip metadata. Di 4K pun tiap panel sekitar 1000 px.
  Storyboard Aksara 4 shot per gambar memberi tiap shot sekitar 3,5x lebar.
- Sheet gabungan aplikasi (composeSheet) lebar 1500 px (Karakter), panel sekitar 458x611 px,
  dari foto sudut yang disimpan 1000 sampai 1200 px.
- Penilaian: Sheet 9 panel tetap masuk akal sebagai satu berkas acuan identitas di Flow
  (Flow menerima sedikit gambar acuan per adegan). Untuk detail wajah, jalur gambar terpisah
  sudah ada: foto tiap sudut (unggah atau API) dan Paket 24 pose. Yang kurang adalah
  petunjuk bahwa panel 1 (wajah depan) sebaiknya juga dipakai sebagai berkas terpisah.

## Kesimpulan

| Penyebab | Status |
| --- | --- |
| Prompt tanpa permintaan resolusi/ketajaman; Produk tanpa rasio | Terbukti |
| Model/konfigurasi API tanpa imageSize (selalu 1K) | Terbukti (hanya jalur API, bukan Sheet) |
| Bawaan Gemini dibiarkan, tanpa langkah rasio dan unduh ukuran penuh | Terbukti |
| Kompresi unggahan diam-diam (2400 px, selalu JPEG) | Terbukti |
| Aritmetika panel 3x3 | Terbukti, sifat bawaan format; jalur panel terpisah sudah ada |
| Prompt tanpa bahasa realisme sama sekali | Tidak terbukti (sudah ada, diperkuat) |
