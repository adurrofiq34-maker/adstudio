# Tinjauan Sheet: Aksara vs adstudio (13 Des 2026)

Dasar: branch `feat/p14b-kualitas-sheet`, commit 0828525 (1.34.0). Tinjauan ini sendiri tidak mengubah kode.
Perbaikannya dikerjakan sesudahnya sebagai P14c, dilebur ke 1.34.0 (lihat bagian 7).

Singkatan rujukan baris:
- **AC** `Aksara_Strategy_Character_Sheet_Generator_v1.3_Metadata_Overlay.md`
- **AP** `Aksara_Strategy_Product_Sheet.md`
- **AL** `Aksara_Strategy_Location_Sheet.md`
- **AV** `Aksara_AI_Video_Assistant (1).md` (v7.2)
- **MC / MP / ML** `docs/muse/muse-{character,product,location}-sheet-generator-v1.0.md`
- **IX** `studio/index.html`

Catatan: di AV v7.2 tidak ada "Character Builder 24 gambar" maupun "Storyboard 4 shot". Yang ada di sana:
aturan membuat panel satu per satu lalu merakitnya (AV 996-1007), peran acuan CHAR_01/LOC_01/PROD_01/LOOK_01 (AV 597-619),
dan cara menangani wajah yang meleset (AV 1446-1453). Paket 24 pose adstudio (IX 9054-9115) jadi tidak bisa
dibandingkan dengan file ini.

## Ringkasan

Isi prompt Muse sudah **lebih lengkap** daripada Aksara. Semua aturan keras Aksara ada di Muse, ditambah sejumlah aturan baru.
Hasil Aksara terasa lebih realistis dan tajam bukan karena kata-kata promptnya, tapi karena **cara alurnya
memperlakukan gambar**:

1. Foto sumber yang dilampirkan ke Gemini lewat adstudio sudah dikecilkan ke 1000 px JPEG 0,8
   (IX 8464, 7028). Di Aksara, pengguna melampirkan foto asli HP.
2. Frame awal adegan dibuat di 1K lalu dikecilkan ke 1280 px JPEG (IX 13650, 13656). Frame unggahan
   juga dikecilkan (IX 13688).
3. Di Flow, adstudio menjadikan Sheet sebagai bahan utama. Aksara menjadikan satu potret jelas sebagai
   jangkar wajah dan Sheet hanya pendukung (AV 599-603, 974, 1449).
4. Cahaya tidak seragam. Sheet meminta satu cahaya keras (MC 215). Foto identitas lewat API meminta
   "plain softly lit background" (IX 5110-5120) dan `PHOTO_LOOK` "soft natural light" (IX 3852).
5. Prompt yang ditempel ke Gemini ikut membawa pembuka bahasa Indonesia yang bukan instruksi gambar
   (MC 4-33, MP 4-27, ML 4-28, ditanam utuh oleh `scripts/tanam-muse.mjs:14`).

## 1. Tabel perbandingan

Tanda: **Sama**, **adstudio saja**, **Aksara saja**, **Beda isi**.

### Character Sheet

| Aspek | Aksara | adstudio | Tanda |
|---|---|---|---|
| Alur kerja | Minta foto, tanya nama/gender/tinggi/berat, konfirmasi, lalu generate (AC 18-34) | Sama di prompt (MC 62-79), tapi adstudio sudah mengisi nama, gender+usia, dan hijab (IX 8837-8855). Gemini tetap bisa bertanya dulu | Beda isi |
| Syarat foto sumber | Minta foto lebih jelas bila buram (AC 21) | Checklist 5 butir, tolak bila gagal 2 (MC 51-60). Tapi foto yang dilampirkan sudah 1000 px JPEG 0,8 (IX 8464), di bawah syarat 1024 px milik Muse sendiri | Beda isi |
| Metadata | Nama, gender, tinggi, berat (AC 26-31, 49-64) | Ditambah hijab dan usia. Tinggi dan berat selalu "Not provided" karena kolomnya tidak ada (IX 8851-8852) | Beda isi |
| Blok metadata di luar gambar | Tidak ada | Ada (MC 124-133) | adstudio saja |
| Tata letak dan rasio | 3:4, 3x3, strip info (AC 40-47) | Sama, ditambah blok resolusi dan ketajaman (MC 92-97) | adstudio saja (blok resolusi) |
| Sheet gabungan dari foto | Tidak ada di file Sheet. AV menganjurkan panel satu-satu lalu dirakit (AV 996-1007) | `composeSheet` merakit foto tiap sudut jadi satu PNG lebar 1500 px (IX 9697-9761, 9650). Isinya beda dari Aksara: kiri/kanan alih-alih tiga-perempat, ada panel ekspresi tertawa dan detail pakaian (IX 9581-9596) | Beda isi |
| Kunci identitas wajah | AC 87-108 | Kata per kata sama (MC 157-190) | Sama |
| Hijab dan anak | Tidak ada | Hijab lock (MC 169-174), aturan anak (MC 176-179) | adstudio saja |
| Bagian tubuh yang tak terlihat | AC 112-121 | Sama (MC 194-203) | Sama |
| Cahaya | Satu hard key light dari satu arah (AC 132-136) | Sama, ditambah arah ditulis sekali (MC 215). Foto identitas API justru cahaya lembut (IX 5110-5120, 3852) | Beda isi (jalur API) |
| White balance, lensa, kulit, rambut, kain | AC 138-150 | Sama, ditambah larangan frasa cacat palsu dan cek zoom 100% (MC 228-230) | adstudio saja (tambahan) |
| Ekspresi | Semua netral (AC 83) | Sheet netral (MC 152-153). Slot Close-up ekspresi tertawa (IX 5116) | Beda isi (jalur foto tiap sudut) |
| Label teks | Hanya strip info (AC 49-64) | Label kolom wajib Inggris, tanpa teks di panel (MC 112-113). Sheet gabungan memakai label Inggris "FACE · FRONT" dan catatan bahasa Indonesia di dalam gambar (IX 9586, 9759) | Beda isi |
| QC | 11 butir (AC 167-182) | 11 butir yang sama + cek per panel + cek ejaan strip (MC 265-266) | adstudio saja (tambahan) |
| Pesan setelah generate | Foto asli tetap acuan utama, sebut bagian yang direkonstruksi (AC 184-185) | Sama + saran ekspor panel 1 sendiri (MC 270-272) | adstudio saja (tambahan) |
| Diserahkan ke video | CHAR_01 = satu potret jelas, Sheet hanya pendukung, jangan rata-ratakan wajah (AV 599-603, 974, 1449) | Daftar utama Render berisi Sheet saja, foto satu-satu di lipatan opsional (IX 9878-9884). Frame awal memakai foto depan + setengah badan (IX 13468-13473), sesuai AV | Beda isi |

### Product Sheet

| Aspek | Aksara | adstudio | Tanda |
|---|---|---|---|
| Alur kerja | Langsung generate bila foto ada (AP 9-16) | Satu pertanyaan dulu: fitur panel DETAIL (MP 45-48) | Beda isi |
| Syarat foto sumber | Pakai semua foto, jangan gabung varian (AP 13-16) | Sama. Foto yang dilampirkan hanya satu dan sudah 1000 px JPEG (IX 7028, 8948) | Beda isi |
| Metadata | Tidak ada | Blok teks nama/varian/warna/teks label (MP 70-79). Varian selalu "Not provided" (IX 8858) | adstudio saja |
| Tata letak dan rasio | 3x2, enam panel, tanpa rasio (AP 19) | 3:2 tegas + blok resolusi (MP 53-58) | adstudio saja |
| Kunci identitas produk | AP 31-50 | Sama (MP 81-100) + kunci teks label huruf per huruf (MP 102-105) | adstudio saja (tambahan) |
| Permukaan tersembunyi | AP 52-58 | Sama (MP 107-113) | Sama |
| Realisme foto | Putih atau abu sangat terang, WB netral (AP 60-72) | Sama + latar adaptif (MP 117) + cahaya lembut untuk produk mengkilap (MP 129) + cek zoom 100% (MP 125) | adstudio saja (tambahan) |
| Label teks | FRONT, SIDE, ... hanya bila terbaca (AP 74-75) | Sama (MP 131-132) | Sama |
| QC | 10 butir (AP 77-90) | 10 butir yang sama + ejaan label + blok metadata (MP 146-147) | adstudio saja (tambahan) |
| Pesan setelah generate | AP 92-93 | Sama + fitur detail yang dipilih (MP 151-153) | adstudio saja (tambahan) |
| Sheet gabungan | Tidak ada | Disusun dari slot foto produk, lebar 1800 px, panel persegi (IX 9610-9618, 9656) | adstudio saja |
| Diserahkan ke video | PROD_01, label persis sebaiknya ditempel lewat overlay (AV 609-611, 678) | Sheet sebagai Ingredients (IX 9883), frame awal memakai 2 foto produk (IX 13485) | Beda isi |

### Location Sheet

| Aspek | Aksara | adstudio | Tanda |
|---|---|---|---|
| Alur kerja | Langsung generate (AL 7-12) | Tanya waktu dulu (ML 42-44). Kolom Latar mengisi jenis ruangan (IX 8862-8863) | Beda isi |
| Tata letak dan rasio | 1:1, 2x2, U/T/S/B (AL 15-25) | Sama + blok resolusi (ML 49-54) | adstudio saja (tambahan) |
| Label | Inggris, Indonesia hanya bila sumbernya Indonesia (AL 25) | Indonesia sebagai bawaan (ML 64) | Beda isi |
| Kunci ruang | AL 27-44 | Sama + kunci waktu (ML 86) + luar ruangan (ML 97-101) | adstudio saja (tambahan) |
| Realisme, WB, satu cahaya keras | AL 46-72 | Sama + cek tekstur zoom 100% (ML 129) | Sama |
| Metadata | Tidak ada | Blok teks ruangan/waktu/cahaya/furnitur (ML 66-76) | adstudio saja |
| QC | 11 butir (AL 74-88) | 11 + cek cermin + cek waktu + blok metadata (ML 145-147) | adstudio saja (tambahan) |
| Sheet gabungan | Tidak ada | Wide/kiri/kanan/props, lebar 1600 px (IX 9620-9626, 9660) | adstudio saja |
| Diserahkan ke video | LOC_01 + peta ruang, jangan mengarang sisi yang tak terlihat (AV 605-607, 650-665) | Sheet sebagai Ingredients. Frame awal memakai foto latar pilihan, atau Wide shot bila lokasi dikunci (IX 13476-13482) | Beda isi |

## 2. Yang ada di satu sisi saja

### Ada di Aksara, belum ada di adstudio
- **Foto sumber utuh.** Aksara menerima foto asli. adstudio mengecilkan semua foto sumber sebelum dilampirkan
  (IX 8464, 7028, 8707, 8786).
- **Satu potret sebagai jangkar wajah di video** (AV 599-603, 974, 1449). adstudio mengutamakan Sheet di Render (IX 9878).
- **Satu cahaya keras di semua aset** (AV 814-829). Di adstudio cahaya keras hanya ada di prompt Sheet, sedangkan foto
  identitas API dan frame adegan memakai cahaya lembut alami (IX 3852, 5110-5120, 13531).
- **Produk dan lokasi langsung generate** (AP 9-16, AL 7-12).
- **Tinggi dan berat yang benar-benar diisi** (AC 26-31). adstudio tidak punya kolomnya (IX 8851-8852, 9633).
- **Pemisahan acuan identitas dan acuan warna**: foto kekuningan dipakai untuk wajah saja (AV 697, 1427).
  Belum ada petunjuknya di adstudio.
- **Kulit sedikit kemerahan alami, tidak pucat atau kuning** (AV 845-857). Prompt Sheet di kedua sisi tidak
  menyebutnya. Ini aturan video Aksara, bukan aturan Sheet.
- **Larangan "8K masterpiece" dan tumpukan kata sifat** (AV 1298). Blok resolusi Muse 1.34 (MC 94) meminta "4K".
  Ukuran hasil Gemini app tidak bisa diatur lewat kalimat, jadi baris itu tidak berbahaya, tapi juga tidak menambah piksel.

### Ada di adstudio, belum ada di Aksara (adstudio lebih lengkap)
- Checklist foto sumber (MC 51-60), hijab lock (MC 169-174), aturan anak (MC 176-179).
- Blok metadata teks di luar gambar untuk ketiga Sheet (MC 124-133, MP 70-79, ML 66-76).
- Kunci teks label produk huruf per huruf (MP 102-105), latar adaptif (MP 117), aturan permukaan mengkilap (MP 129).
- Kunci waktu, aturan luar ruangan, dan cek cermin untuk lokasi (ML 86, 97-101, 145-146).
- QC per panel dengan aturan buat ulang satu sudut saja (MC 265).
- Rasio Produk 3:2 dan blok resolusi untuk ketiga Sheet (MC 92-97, MP 53-58, ML 49-54).
- Jalur rakit dari foto tiap sudut (`composeSheet`). Ini sejalan dengan strategi AV 996-1007 yang tidak ada di file Sheet Aksara.
- Sheet unggahan disimpan utuh dan ukurannya ditampilkan (IX 9500-9527), plus langkah rasio di Buat di Gemini (IX 8918-8927).

## 3. Keputusan Rofik (grilling, 13 Des 2026)

Semua rekomendasi diterima.

| No | Keputusan |
|---|---|
| Q1 | Foto sumber (foto depan, foto tiap sudut, produk, lokasi) disimpan utuh, tidak dikecilkan |
| Q2 | Langsung generate. Prompt tidak lagi menyuruh Gemini bertanya. adstudio mengisi nilainya, Gemini memilih sendiri lalu menyebut pilihannya |
| Q3 | Pembuka bahasa Indonesia (Asal-usul, Apa yang berubah) tidak ikut ditempel. Prompt yang ditanam mulai dari `### ROLE`. File di docs/muse/ tetap utuh |
| Q4 | Semua label di dalam gambar berbahasa Inggris, termasuk NORTH/EAST/SOUTH/WEST |
| Q5 | Strip metadata tidak digambar lagi di Character Sheet. Metadata cukup di blok teks di luar gambar |
| Q6 | Foto identitas mengikuti gaya Sheet: satu cahaya keras, WB netral, latar putih, ekspresi netral. Gambar adegan tetap bergaya UGC alami, tapi cahayanya diatur Q10 |
| Q7 | Di Render, foto wajah depan tampil paling atas sebagai acuan wajah utama. Character Sheet di bawahnya sebagai pendukung |
| Q8 | Foto satu-satu (wajah depan, setengah badan) jadi bahan utama. Sheet gabungan jadi pratinjau dan arsip, lebarnya dinaikkan supaya foto tidak diperkecil |
| Q9 | Frame awal lewat API dibuat di 2K. Frame hasil API maupun unggahan disimpan utuh tanpa dikecilkan ke 1280 px |
| Q10 | Frame awal adegan memakai kunci cahaya yang sama dengan prompt video: `LIGHT_LOCK` (IX 3848), atau `RAW_LIGHT_LOCK` (IX 11850) untuk gaya Raw Amateur. Bukan lagi "soft natural light" dari `PHOTO_LOOK` |

Belum diputuskan, dengan saran: **kolom tinggi dan berat tidak perlu ditambah**. Setelah Q5 nilai ini tidak tampil di gambar,
dan Aksara sendiri melarang memakai berat untuk menebak bentuk badan (AC 118-119).

## 4. Langkah perbaikan, urut dampak ke hasil generate

Besar kerja: **S** kurang dari setengah hari, **M** sekitar satu hari, **L** lebih dari itu.

1. **Simpan foto sumber utuh (Q1).** S.
   Alasan: bahan yang dibaca Gemini menentukan batas atas detail wajah dan label. Semua aturan identitas tidak berguna
   kalau foto yang dilampirkan sudah 1000 px JPEG 0,8.
   Kerja: ganti `compressImageSource` di `uploadIdentityPhoto` (IX 8464), `uploadProductPhoto` (7028), `uploadLocationPhoto` (8707),
   dan `uploadSceneBgPhoto` (8786) dengan simpan utuh seperti `uploadSheetFile`, dengan batas berkas yang jujur.
   Gambar yang dikirim lewat API boleh tetap dikecilkan khusus untuk permintaan itu bila ukurannya terlalu besar.
   Perhatikan ukuran backup .json.
2. **Frame awal 2K dan disimpan utuh (Q9).** S.
   Alasan: frame awal jadi gambar pertama video lewat Frames to Video, jadi ketajamannya langsung terbawa ke klip.
   Kerja: `imageSize: "2K"` di permintaan frame (IX 13650), hapus pengecilan di IX 13656 dan 13688, perbarui label biaya
   (IX 13588, 2173, dan `GEMINI_IMAGE_COST` 5128 masih menyebut US$0,067).
3. **Foto wajah depan jadi acuan utama di Flow, Sheet jadi pendukung (Q7, Q8).** M.
   Alasan: ini anjuran langsung Aksara untuk mencegah wajah melenceng di video. Panel Sheet adalah titik dengan resolusi paling rendah.
   Kerja: urutan daftar Render dan teks panduan (IX 9878-9917, 2250, 2272, 2377, 15045-15046), naikkan `width` Sheet gabungan
   mengikuti foto terbesar (IX 9650, 9656, 9660), dan sesuaikan isi ZIP.
   Jalur yang ditulis di panduan Render dan PDF mengikuti keputusan hasil uji Flow 13 Des (bagian 5a):
   jalur Character sebagai panduan utama, jalur Ingredients sebagai cadangan.
4. **Foto identitas memakai cahaya keras netral dan ekspresi netral (Q6).** M.
   Alasan: Sheet gabungan dan Sheet dari Gemini harus tampak seperti satu sesi foto. Kalau tidak, Flow menerima dua gaya cahaya untuk satu orang.
   Kerja: kalimat `shot` di `IDENTITY_SET_SLOTS` (IX 5110-5120), akhiran khusus foto identitas pengganti `poseFinishText`
   untuk jalur ini (IX 8236, 8496), dan slot Close-up ekspresi diubah jadi netral beserta label panelnya (IX 5116, 9591).
5. **Buang pembuka bahasa Indonesia dari prompt tertanam (Q3).** S.
   Alasan: sekitar 25 baris bukan-instruksi berkurang, dan dorongan menerjemahkan label hilang.
   Kerja: `scripts/tanam-muse.mjs` memotong dari `### ROLE`, sesuaikan `test-p13x`.
6. **Langsung generate (Q2).** S.
   Alasan: hasil tidak lagi bergantung pada jawaban pengguna di percakapan Gemini, dan satu putaran berkurang.
   Kerja: ubah MC 62-79, MP 45-48, ML 42-44 (beri penanda [MUSE+ 1.35]), isi waktu dari kolom Latar bila ada
   di `museSheetFill` (IX 8860-8863), lalu tanam ulang.
7. **Hapus strip metadata dari Character Sheet (Q5).** S.
   Alasan: sembilan panel jadi lebih besar, tidak ada lagi huruf kacau, dan tidak ada teks yang terbawa ke video.
   Kerja: MC 87, 99-122, 247, 255-256, 266. Blok teks MC 124-133 dipertahankan. Strip di Sheet gabungan (canvas, IX 9726-9735)
   boleh tetap ada karena teks canvas selalu benar, tapi catatan bahasa Indonesia di dalam gambar (IX 9757-9759) sebaiknya dipindah ke luar gambar.
8. **Label Inggris di semua Sheet (Q4).** S.
   Alasan: konsisten dengan Character dan Product, dan sesuai Aksara.
   Kerja: ML 15-18, 59-64, 136.
9. **Frame awal ikut kunci cahaya video (Q10).** S.
   Alasan: frame awal menjadi gambar pertama klip lewat Frames to Video. Saat ini prompt video meminta satu cahaya keras
   dan WB netral (`LIGHT_LOCK`, IX 3848), tetapi frame awalnya dibuat dengan "soft natural light with gentle realistic shadows"
   (`PHOTO_LOOK`, IX 3852, dipakai di IX 13531). Cahaya lembut di frame itu terbawa ke video dan menghasilkan
   ciri "cahaya terlalu rapi". Materi "kunci realistik" dan AV 814-829 sama-sama meminta cahaya keras dari satu arah.
   Kerja: `buildSceneImagePrompt` (IX 13531) memakai `LIGHT_LOCK` atau `RAW_LIGHT_LOCK` sesuai gaya. Frasa cahaya lembut dibuang dari
   `PHOTO_LOOK` atau dipecah supaya ciri foto asli (grain, helai rambut, kain) tetap ada. Revisi frame (IX 9128) ikut disamakan.
   Dampaknya tinggi, jadi sebaiknya dikerjakan bersama langkah 2.

Langkah 5 sampai 8 menyentuh file Muse yang sama, jadi sebaiknya dikerjakan dalam satu rilis.
Langkah 1 dan 2 berdiri sendiri dan bisa dikerjakan lebih dulu. Setiap langkah perlu mengikuti pola changelog dua versi
dan memperbarui panduan dan smoke test.

## 5. Yang belum bisa dipastikan dari kode

- Ukuran asli hasil Gemini app per akun (gratis atau berbayar) tidak bisa diukur dari sini. Setelah langkah 1, perlu dibandingkan
  satu Sheet dari foto sumber utuh dengan satu Sheet dari foto 1000 px, memakai foto dan akun yang sama.
- Menu Character atau Ingredients untuk foto wajah depan: sudah diuji Rofik, lihat bagian 5a.

## 5a. Hasil uji Flow Rofik (13 Des 2026)

Proyek Flow "uji karakter vs ingredients": 2 render 8 detik 360p dengan prompt sama persis, kredit 50 ke 42 ke 34.

1. Menu Character tersedia di akun Rofik. Mendaftarkan potret wajah depan cukup sekali, gratis, dan tidak memotong kredit:
   Karakter, Upload, beri nama, Selesai.
2. Character bisa digabung dengan Ingredients dalam satu prompt: chip karakter + Product Sheet + Location Sheet sekaligus.
3. Tidak ada pilihan yang tertinggal. Setelah render, kotak prompt kosong lagi, jadi karakter dan setiap Ingredient dipilih
   ulang di setiap adegan. Kedua jalur sama-sama 3 pilihan per adegan, jadi Character tidak menambah langkah.
4. Kualitas wajah kedua jalur sama kuat di uji ini, dan label produk terbaca di keduanya.

**Keputusan panduan Render:**
- **Jalur utama (talent berulang):** daftarkan potret wajah depan sekali di menu Character, pilih karakternya di setiap adegan,
  lalu sertakan Product Sheet dan Location Sheet sebagai Ingredients pendukung.
- **Jalur cadangan:** Ingredients saja, untuk talent sekali pakai atau akun tanpa menu Character.
- Langkah persisnya ditulis di panduan Render dan PDF panduan.
- **Batas klaim:** jangan menulis bahwa Character membuat wajah lebih mirip. Yang terbukti hanya ini: aset bernama yang bisa
  dipakai ulang tanpa langkah tambahan.
- **Banyak lokasi:** karakter tetap satu chip Character di semua adegan. Lokasi berganti per adegan lewat Ingredients:
  Location Sheet untuk lokasi utama, atau Foto latar adegan (`@latar_adegan_NN`, IX 9862-9874) untuk adegan di tempat lain.
  Panduan Render perlu menulis secara tegas: di setiap adegan, sertakan hanya lokasi adegan itu, jangan semua lokasi sekaligus.
- Catatan uji: satu pasang render 360p di satu akun. Belum menguji resolusi lebih tinggi, banyak adegan berturut-turut,
  atau akun lain.

## 6. Pencocokan dengan materi "kunci realistik" dan "storyboard rules" (13 Des 2026)

Sumber: `Downloads/kunci realistik.txt` dan `Downloads/storboard rules.txt`.

- Rencana Q1 sampai Q9 tidak bertabrakan dengan materi itu. Q1 dan Q9 membantu tekstur kulit dan detail, Q7 dan Q8 membantu wajah tetap konsisten.
  Q6 aman selama foto identitas hanya dipakai untuk wajah, bukan untuk gaya (AV 697).
- Satu ketidakcocokan yang sudah ada sebelum rencana ini: cahaya frame awal. Sudah diputuskan lewat Q10, langkah 9.
- Storyboard: adstudio selalu membuat 4 adegan, sekitar 32 detik, jadi sesuai aturan "di atas 30 detik wajib storyboard".
- Perlu dicek di luar cakupan Sheet: generator naskah dan adegan menulis kata seperti "warm wooden desk", "natural morning light",
  dan "pencahayaan pagi lembut". Kata "warm" dan "lembut" bisa mendorong warna jadi kekuningan dan cahaya jadi rata (AV 1425).
- Ide yang belum ada di adstudio, bukan bagian rencana ini:
  1. Siklus feedback untuk hasil video: catat ciri AI, unggah tangkapan layar, minta diagnosa, lalu prompt baru.
     Saat ini baru ada untuk gambar diam (Revisi di Gemini).
  2. Frame terakhir klip sebelumnya dipakai sebagai frame awal klip berikutnya (AV 1171). Saat ini adegan disambung lewat teks posisi akhir.

## 7. Yang sudah dikerjakan (P14c, 13 Des 2026, belum di-commit)

- **Q1 foto utuh:** unggahan foto depan, Acuan gerak, produk, lokasi, latar adegan, dan gambar adegan disimpan apa adanya.
  Salinan yang dikirim ke Gemini API baru diperkecil (sisi panjang 2048 px) bila lebih dari sekitar 2,2 MB (`apiInlineData`).
- **Q2 sampai Q5 prompt Muse:** pembuka bahasa Indonesia dipotong saat ditanam (mulai dari `### ROLE`).
  Ketiga Sheet langsung generate tanpa bertanya. Character Sheet tanpa strip teks di gambar (data hanya di balasan teks).
  Label Location Sheet NORTH/EAST/SOUTH/WEST.
- **Q6 foto identitas API:** latar putih polos, satu cahaya keras dari kiri kamera, WB netral. Panel Close-up wajah memakai ekspresi netral.
- **Q7 dan keputusan Render:** Langkah 7 menaruh foto wajah depan sebagai acuan wajah utama (menu Karakter, gratis, sekali daftar).
  Sheet jadi Bahan pendukung, dan jalur Bahan menjadi cadangan. Tidak ada klaim "lebih mirip". Foto wajah depan ikut di folder utama ZIP.
  Panduan PDF ikut diubah.
- **Q8 Sheet gabungan:** lebar kanvas mengikuti ukuran foto, supaya panel tidak diperkecil (batas 16 MP).
- **Q9 dan Q10 frame awal:** diminta 2K (US$0,101), disimpan tanpa kompresi, dan memakai kunci cahaya yang sama dengan prompt video.
- **Sampingan:** fungsi `imageExt` yang tadinya ganda disatukan. Foto PNG kini tetap bernama `.png` di daftar bahan dan ZIP.
- **Tes:** `scripts/test-p14c.mjs` baru. Tes lama yang menyebut teks atau nama file lama sudah disesuaikan.

