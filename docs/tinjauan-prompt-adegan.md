# Tinjauan prompt adegan (Flow) dan kunci cahaya

Tanggal: 14 Desember 2026. Bahan: prompt adegan proyek contoh Scripta (format UGC review,
gaya UGC natural) yang dicetak dari `buildFlowPrompt` dan `buildSceneImagePrompt` di dist,
dibandingkan dengan kode Character Builder Aksara (Affiliate Studio v2.7), panduan
Aksara AI Video Assistant bagian 12, dan template Nalarka "AI Influencer Seedance 2.5".
Belum ada uji generate di Flow. Semua temuan di bawah adalah hipotesis yang perlu dibuktikan.

## Angka

| Adegan | Kata (Flow) | Kata (gambar) | "photorealistic" di gambar | Sebutan cahaya alami | "hard key" | Menyebut rekaman HP |
|---|---|---|---|---|---|---|
| 1 | 474 | 464 | 3 | 4 | 1 | 0 |
| 2 | 491 | 477 | 3 | 3 | 1 | 0 |
| 3 | 481 | 461 | 3 | 3 | 1 | 0 |
| 4 | 491 | 487 | 3 | 3 | 1 | 0 |

## Temuan

1. **Cahaya saling bertentangan dan tidak punya sumber.** Satu prompt menyebut "natural
   lighting" (teks karakter), "natural morning light" (latar), "natural window lighting"
   (adegan), lalu `LIGHT_LOCK`: "one hard key light ... minimal fill light". Kata key dan
   fill adalah kosakata lampu studio. Panduan Aksara bagian 12.1 memang meminta cahaya keras,
   tapi juga meminta sumber dan arahnya ditulis (sisi wajah yang kena, jatuhnya bayangan).
   `LIGHT_LOCK` hanya menulis "from a single visible direction" tanpa sumber. Aksara
   Character Builder dan Nalarka sama-sama menulis satu kalimat cahaya yang bersumber dari
   tempatnya (jendela, matahari sore, lampu minimarket).
2. **Prompt tidak pernah bilang ini rekaman HP.** Aksara membuka dengan "RAW SMARTPHONE
   PHOTOGRAPHY (SHOT ON IPHONE ...)", Nalarka dengan "Casual handheld smartphone vlog
   footage filmed by [NAMA]". Prompt kita membuka dengan daftar ciri karakter, dan gaya
   kamera baru muncul di tengah sebagai "handheld selfie camera".
3. **Tangan dan kamera mustahil secara fisik.** Adegan 1: kamera selfie dipegang sejauh
   lengan, tangan kanan memegang HP produk menghadap kamera, tangan kiri menopang dagu.
   Tidak ada tangan yang memegang kamera. Adegan 2 sama (kanan memegang HP, telunjuk kiri
   mengetuk). Model harus menebak, dan hasilnya sering kamera melayang atau tangan aneh.
   Aturan Nalarka: kamera selalu dipegang karakter; untuk menunjukkan sesuatu kamera
   diputar ke arah benda lalu kembali ke wajah; bila butuh dua tangan, HP diletakkan di
   meja lalu diambil lagi.
4. **Kata pemicu render dan iklan.** Teks karakter Scripta memuat "natural lighting,
   photorealistic, 9:16 vertical video aesthetic". Prompt gambar menyalin teks karakter dua
   kali (Character dan Scene), jadi "photorealistic" muncul 3 kali, dan dibuka dengan
   "Create one photorealistic ... still frame for a short social media video ad". Kata "ad"
   mendorong tampilan iklan yang dipoles.
5. **Panjang dan urutan.** Sekitar 480 kata, separuhnya kalimat penjaga yang disambung
   koma (tangan, kulit, cahaya, latar, HP, produk). Hal yang paling menentukan tampilan
   (jenis rekaman dan cahaya) tenggelam di tengah.
6. **Prompt Flow tidak punya daftar negatif tampilan.** Tidak ada "studio lighting,
   softbox, commercial look, beauty filter". Prompt gambar punya sebagian.

## Usulan urutan perbaikan

1. Kunci cahaya bersumber dari lokasi: satu kalimat, misalnya "hard morning sun through the
   bedroom window on camera left lights the left side of her face, the shadow falls on the
   right side with a crisp edge, the window stays on the same side in every clip". Tetap
   keras dan tetap terkunci antar klip (aturan Aksara 12.1), tapi bersumber nyata. Kata key
   dan fill dibuang. Gaya Commercial boleh tetap memakai lampu studio.
2. Pembuka jenis rekaman untuk gaya UGC, vlog, review, testimoni, lifestyle, raw:
   "Casual handheld smartphone footage filmed by @nama ...". Commercial tidak.
3. Aturan tangan dan kamera: siapa yang memegang kamera disebut. Bila adegan butuh dua
   tangan, HP disandarkan di meja (framing tripod). Bila menunjukkan produk, kamera diputar
   ke produk lalu kembali.
4. Buang "photorealistic" dan "9:16 vertical video aesthetic" dari teks karakter saat prompt
   keluar, jangan salin teks karakter dua kali di prompt gambar, ganti "video ad" dengan
   "a frame from a casual phone video".
5. Daftar "Avoid" pendek di akhir prompt Flow: studio lighting, softbox, commercial look,
   beauty filter, smooth plastic skin, floating camera.

## Cara uji

Satu adegan (Scripta adegan 1), prompt lama dan baru, masing-masing 2 kali di Flow dengan
foto acuan yang sama. Nilai: terlihat rekaman HP asli, cahaya punya sumber, tangan dan
kamera masuk akal, wajah tetap sama dengan acuan.

## Diterapkan (14 Des 2026, keputusan Rofik "terapkan semua")

1. `lightLockFor(proj, index)`: selain Commercial dan Raw, cahaya keras bersumber dari latar
   adegan (`placeLightLock`): "hard daylight coming through the window" bila latar menyebut
   jendela, "direct sunlight" untuk luar ruangan, selain itu "the strongest real light source
   of this place". Sisi cahaya tetap sama di semua klip, tanpa kata key dan fill. Commercial
   tetap `LIGHT_LOCK` studio. Kalimat studio lama di prompt tersimpan dibuang saat keluar.
2. `footageOpener`: "unedited iPhone video ..." tepat setelah @nama Flow (Commercial,
   animasi, dan Raw tidak).
3. `cameraHoldClause`: UGC, vlog, hybrid: kamera di tangan sendiri, disandarkan bila kedua
   tangan sibuk, diputar ke benda lalu kembali. Gaya lain: disandarkan atau dipegang teman.
   Bila adegan menyebut HP: HP yang ditunjukkan bukan HP perekam. Kata "phone" sengaja tidak
   dipakai supaya adegan tanpa HP tidak memunculkan HP.
4. Prompt gambar: pembuka "still frame taken from an unedited iPhone video posted by a real
   creator" (Commercial tetap "video ad"), dan baris Character tidak ditulis bila teks Scene
   sudah memuat teks karakter. "photorealistic" di prompt gambar Scripta turun dari 3 ke 1.
   Kata itu sengaja tetap ada sekali di teks karakter.
5. `realLookAvoid`: daftar Avoid di akhir prompt Flow dan frame awal.

Belum: prompt tidak jadi lebih pendek. Scripta adegan 1 naik dari 474 ke 576 kata. Perlu uji
di Flow sebelum memangkas kalimat penjaga.
