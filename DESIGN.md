---
name: adstudio
description: Meja kerja persiapan iklan video AI untuk kreator dan UMKM Indonesia. Gaya stiker v4, sudah dikodekan dan menunggu tinjauan sebelum rilis.
status: v4-dikodekan
colors:
  kertas: "#F7F5EE"
  permukaan: "#FDFCF8"
  redup: "#ECE8DC"
  tinta: "#181815"
  tinta-lembut: "#58564E"
  tinta-placeholder: "#6E6B62"
  garis-hangat: "#DCD7C9"
  garis-tegas: "#BDB6A4"
  stabilo: "#D3F94F"
  stabilo-lembut: "#EEFBC2"
  langit: "#BFE3F2"
  persik: "#F6D3C4"
  sukses: "#3D6B2C"
  awas: "#8A5A0B"
  bahaya: "#A3392B"
typography:
  judul-langkah:
    fontFamily: "Fraunces, Georgia, serif"
    fontSize: "44px"
    fontWeight: 600
    lineHeight: 1.05
    letterSpacing: "-0.03em"
  judul-langkah-hp:
    fontFamily: "Fraunces, Georgia, serif"
    fontSize: "30px"
    fontWeight: 600
    lineHeight: 1.1
    letterSpacing: "-0.03em"
  judul-bagian:
    fontFamily: "Fraunces, Georgia, serif"
    fontSize: "22px"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "-0.02em"
  judul-kartu:
    fontFamily: "Plus Jakarta Sans, system-ui, sans-serif"
    fontSize: "17px"
    fontWeight: 700
    lineHeight: 1.35
  isi:
    fontFamily: "Plus Jakarta Sans, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.5
  isi-kecil:
    fontFamily: "Plus Jakarta Sans, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Plus Jakarta Sans, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 600
    lineHeight: 1.4
  bantuan:
    fontFamily: "Plus Jakarta Sans, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.45
  lencana:
    fontFamily: "Plus Jakarta Sans, system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 700
    lineHeight: 1.3
  prompt:
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.55
rounded:
  kartu: "20px"
  panel: "14px"
  kontrol: "12px"
  pil: "999px"
spacing:
  "1": "4px"
  "2": "8px"
  "3": "12px"
  "4": "16px"
  "5": "20px"
  "6": "24px"
  "8": "32px"
  "10": "40px"
  "14": "56px"
components:
  tombol-utama:
    backgroundColor: "{colors.stabilo}"
    textColor: "{colors.tinta}"
    rounded: "{rounded.kontrol}"
    height: "52px"
    padding: "0 20px"
  tombol-tinta:
    backgroundColor: "{colors.tinta}"
    textColor: "{colors.permukaan}"
    rounded: "{rounded.kontrol}"
    height: "48px"
    padding: "0 20px"
  tombol-sekunder:
    backgroundColor: "{colors.permukaan}"
    textColor: "{colors.tinta}"
    rounded: "{rounded.kontrol}"
    height: "48px"
    padding: "0 18px"
  tombol-kecil:
    backgroundColor: "{colors.permukaan}"
    textColor: "{colors.tinta}"
    rounded: "{rounded.kontrol}"
    height: "44px"
    padding: "0 14px"
  tombol-tenang:
    backgroundColor: "{colors.kertas}"
    textColor: "{colors.tinta}"
    rounded: "{rounded.kontrol}"
    height: "44px"
    padding: "0 12px"
  kolom-isian:
    backgroundColor: "{colors.permukaan}"
    textColor: "{colors.tinta}"
    rounded: "{rounded.kontrol}"
    height: "52px"
    padding: "0 14px"
  grup-lanjutan:
    backgroundColor: "{colors.redup}"
    textColor: "{colors.tinta}"
    rounded: "{rounded.panel}"
    height: "56px"
    padding: "0 16px"
  panel-dalam:
    backgroundColor: "{colors.redup}"
    textColor: "{colors.tinta}"
    rounded: "{rounded.panel}"
    padding: "16px"
  chip-filter:
    backgroundColor: "{colors.permukaan}"
    textColor: "{colors.tinta}"
    rounded: "{rounded.pil}"
    height: "44px"
    padding: "0 16px"
  chip-filter-aktif:
    backgroundColor: "{colors.tinta}"
    textColor: "{colors.stabilo}"
    rounded: "{rounded.pil}"
    height: "44px"
    padding: "0 16px"
  pil-status:
    backgroundColor: "{colors.stabilo-lembut}"
    textColor: "{colors.tinta}"
    rounded: "{rounded.pil}"
    height: "32px"
    padding: "0 12px"
---

# adstudio · Sistem desain v4

> Status: dikodekan di `studio/index.html` (Langkah 1 sampai 6), lulus 22 tes
> otomatis, belum di-commit atau di-deploy. Penyesuaian dari rencana awal
> tercatat di bagian "Catatan penerapan" di bawah.
> Acuan visual: `mockups/xstudio-visual-system.pen`, frame 26 sampai 33
> (ekspor PNG di `mockups/media/v4/`): 26 audit sebelum, 27 token dan komponen,
> 28 Langkah 1 HP, 29 Langkah 2 desktop, 30 Langkah 2 HP, 31 Langkah 3 HP,
> 32 Langkah 5 desktop, 33 Langkah 5 HP.
> v4 melanjutkan dunia v3 (gaya stiker). Yang berubah adalah aturan hierarki,
> skala teks, kedalaman, dan cara membuka opsi lanjutan, bukan identitasnya.

## Overview

**Bintang utara: meja kerja stiker.** Kertas krem, garis tinta arang, bayangan
padat seperti stiker yang ditempel, dan satu stabilo lime yang menandai apa yang
harus diklik sekarang. Studio adalah alat kerja (mode Operate): pengguna sedang
menyelesaikan tugas, jadi kejelasan dan konsistensi menang atas ekspresi.

Tiga prinsip v4:

1. **Satu hal penting per layar.** Setiap langkah punya satu pertanyaan inti dan
   satu tombol lime. Semua yang lain tampil lebih tenang.
2. **Inti dulu, lanjutan belakangan.** Isian wajib selalu terlihat. Isian opsional
   dikumpulkan dalam satu *Grup lanjutan* per bagian, tertutup secara bawaan.
   Kepala grup selalu menyebut apa yang sudah terisi ("2 dari 4 terisi: cara
   baca, product sheet"), jadi data pengguna tidak hilang diam-diam. Grup
   terbuka sendiri bila ada peringatan di dalamnya.
3. **Bayangan berarti bisa disentuh.** Bayangan padat hanya untuk benda yang bisa
   diklik atau kartu kerja utama. Panel di dalam kartu memakai isian redup tanpa
   garis dan tanpa bayangan.

## Colors

| Peran | Token | Nilai | Dipakai untuk |
|---|---|---|---|
| Latar halaman | `kertas` | #F7F5EE | Latar seluruh studio |
| Permukaan | `permukaan` | #FDFCF8 | Kartu kerja, kolom isian, tombol sekunder |
| Redup | `redup` | #ECE8DC | Panel dalam, grup lanjutan, bilah info |
| Tinta | `tinta` | #181815 | Teks utama, garis 2px, bayangan, tombol tinta |
| Tinta lembut | `tinta-lembut` | #58564E | Deskripsi dan teks bantuan (7,2:1 di permukaan) |
| Placeholder | `tinta-placeholder` | #6E6B62 | Teks contoh di kolom isian (5,2:1). Mengganti #9CA3AF yang hanya 2,5:1 |
| Garis hangat | `garis-hangat` | #DCD7C9 | Pemisah tipis di dalam kartu |
| Garis tegas | `garis-tegas` | #BDB6A4 | Garis langkah yang belum dikerjakan, garis putus kunci |
| Stabilo | `stabilo` | #D3F94F | Tombol utama, langkah aktif, pilihan segmen aktif |
| Stabilo lembut | `stabilo-lembut` | #EEFBC2 | Kartu terpilih, status selesai, pil terkunci |
| Langit | `langit` | #BFE3F2 | Ilustrasi kosong, status API tersimpan |
| Persik | `persik` | #F6D3C4 | Ilustrasi kosong, status API belum diatur, peringatan lembut |
| Sukses / awas / bahaya | `sukses` `awas` `bahaya` | #3D6B2C / #8A5A0B / #A3392B | Ikon dan teks status saja, tidak untuk latar luas |

Aturan warna:

- **Stabilo penuh hanya tiga tempat:** tombol utama (satu per layar), chip langkah
  aktif, dan opsi segmen yang aktif. Kartu terpilih dan status selesai memakai
  `stabilo-lembut`. Lima hal lain yang sekarang lime (pil kunci, tombol Buka
  Google Flow, tombol salin scene, unduh pose) pindah ke tinta atau stabilo lembut.
- **Pastel hanya ilustrasi dan status.** Slot foto dan pose kosong bergantian
  langit, persik, redup. `stabilo-lembut` tidak dipakai untuk ilustrasi.
- Tidak ada hitam murni, putih murni, gradien, atau kaca buram.

## Typography

Fraunces untuk judul langkah dan judul bagian saja (20px ke atas). Plus Jakarta
Sans untuk semua yang lain. Skala tetap (bukan fluid) dengan rasio sekitar 1,2.

| Peran | Desktop | HP | Bobot | Catatan |
|---|---|---|---|---|
| Judul langkah (H1) | 44px | 30px | Fraunces 600 | Satu per langkah, maksimal 2 baris |
| Judul bagian (H2) | 22px | 20px | Fraunces 600 | Pemeran, Penampilan, Lokasi |
| Judul kartu (H3) | 17px | 17px | Jakarta 700 | Kartu format, judul panel |
| Isi | 16px | 16px | Jakarta 400 | Nilai isian, paragraf |
| Isi kecil | 14px | 14px | Jakarta 400 | Deskripsi di bawah judul |
| Label | 14px | 14px | Jakarta 600 | Label kolom isian |
| Bantuan | 13px | 13px | Jakarta 400 | Teks bantuan di bawah isian, maksimal 2 baris |
| Kutipan dialog | 18px | 18px | Fraunces 500 | Kalimat yang diucapkan di Langkah 5, dalam tanda kutip |
| Nomor adegan | 96px | 56px | Fraunces 700 | Nomor raksasa 01 sampai 04. Tab adegan HP 17px |
| Lencana | 12px | 12px | Jakarta 700 | Hanya lencana, penghitung, waktu. Bukan kalimat |
| Prompt | 13px | 13px | Monospace | Teks prompt bahasa Inggris |

Aturan tipografi:

- **Tidak ada teks di bawah 12px.** Kalimat (bantuan, peringatan) minimal 13px.
  Yang sekarang 11px (label gambar kosong, catatan Flow) naik ke 12px atau 13px.
- **Fraunces hanya untuk judul, nomor adegan, dan kutipan dialog**, tidak pernah
  di bawah 17px. Label, tombol, bantuan, dan sub-judul kecil seperti "Mulai dari
  preset" selalu Jakarta (700 14px).
- **Bantuan maksimal dua baris.** Penjelasan yang lebih panjang pindah ke ikon
  info yang membuka penjelasan di tempat, atau ke Panduan.
- Label memakai Sentence case. Opsional ditandai kata "opsional" berbobot 400
  di samping label, bukan di dalam kurung.

## Layout

- **Lebar kerja:** maksimal 1280px, gutter 16px (HP) sampai 40px (desktop).
- **Ritme:** kelipatan 4. Antar bagian 32px (desktop) atau 24px (HP). Antar kolom
  isian 16px. Label ke isian 6px. Isi kartu 24px (desktop) atau 16px (HP).
- **Kerangka tiap langkah:**
  1. Kepala langkah: H1, satu kalimat manfaat, dan baris alat (aksi sekunder
     seperti Lihat contoh, Perpustakaan) dalam tombol tenang.
  2. *Petunjuk langkah*: satu baris berisi apa yang wajib dilakukan di langkah ini.
  3. Kartu kerja (isian inti dan grup lanjutan).
  4. Kartu hasil (pratinjau keluaran: sheet, pose, naskah, adegan).
  5. Bilah aksi menempel di bawah: Kembali, status simpan, satu tombol lime.
- **Desktop (1180px ke atas):** dua kolom 7:5. Kiri "Atur", kanan "Hasil" yang
  menempel saat digulir, jadi tombol pembuat dan hasilnya selalu terlihat.
- **HP (di bawah 768px):** satu kolom berurutan Atur lalu Hasil. Bilah bawah
  `#mobile-sticky-bar` tetap. Langkah 5 tetap satu adegan per layar (tab 01-04).
- Tidak ada scroll horizontal di 320px sampai 1440px.

## Elevation & Depth

Tiga tingkat saja:

| Tingkat | Bayangan | Untuk |
|---|---|---|
| 0 | tanpa | Kolom isian, panel dalam, grup lanjutan, bilah info |
| 1 | 2px 2px 0 tinta | Tombol kecil, chip, kartu pilihan yang belum dipilih |
| 2 | 4px 4px 0 tinta | Tombol utama, tombol sekunder besar, kartu pilihan terpilih |
| 3 | 5px 5px 0 tinta | Kartu kerja tingkat atas (maksimal dua per layar) |

- **Tidak ada kartu bergaris di dalam kartu bergaris.** Panel di dalam kartu
  memakai latar `redup`, sudut 14px, tanpa garis dan tanpa bayangan. Ini
  menggantikan kotak bergaris bertumpuk di Langkah 5 dan 6.
- Fokus kolom isian: bayangan stabilo bergaris tinta (tetap seperti v3).
- Tekan tombol: geser `translate(3px, 3px)` dan bayangan langsung hilang.
  Bayangan tidak dianimasikan.

## Shapes

- Garis: 2px tinta untuk kartu, tombol, isian. 2px putus-putus `garis-tegas`
  untuk kotak kunci dan area unggah kosong.
- Sudut: kartu 20px, panel dalam 14px, tombol dan isian 12px, pil 999px.
- Ikon: Lucide 18px garis 2px. Tanpa emoji, tanpa kotak ikon bulat di atas judul.

## Components

**Tombol** (5 jenis, semua minimal 44px tinggi, 52px untuk tombol di bilah bawah HP):

- *Utama* (stabilo, tingkat 2): satu per layar, untuk maju ke langkah berikutnya.
- *Tinta* (tinta, teks permukaan, tanpa bayangan): aksi pembuat seperti Buat
  karakter, Tulis naskah, Buka Google Flow.
- *Sekunder* (permukaan, tingkat 2): Kembali, Salin prompt per adegan.
- *Kecil* (permukaan, tingkat 1): Salin, Unggah, Kunci.
- *Tenang* (tanpa garis, garis bawah teks): Lihat contoh, Kosongkan, Perpustakaan.

Setiap tombol punya keadaan: biasa, sorot (`translate(-1px,-1px)`), tekan,
fokus (garis luar 2px tinta, jarak 2px), nonaktif (opasitas 0,5, tanpa bayangan),
memuat (ikon putar kecil, label berubah "Sedang membuat...").

**Kolom isian:** label 14/600 di atas, isian 52px, bantuan 13px di bawah,
galat 13px warna `bahaya` dengan ikon, menggantikan teks bantuan.

**Grup lanjutan** (komponen baru, inti progressive disclosure):
bilah minimal 56px berlatar `redup`, sudut 14px, tinggi mengikuti isi. Kiri:
ikon pengaturan, judul ("Detail produk") dan ringkasan: nama isian yang sudah
terisi ("Terisi: cara baca, product sheet"), atau daftar isinya bila belum ada
("Pose, suara, etnis, ciri wajah"), atau "Belum diisi". Kanan: pil hitungan
("2 dari 4") dan chevron. Terbuka: isi grup tampil di panel yang
sama. Tertutup bawaan, terbuka sendiri bila ada peringatan di dalamnya, dan
mengingat keadaan terakhir per proyek. Satu grup per bagian, tidak bertingkat.
Dibangun dengan `<details>`/`<summary>` supaya bisa dipakai keyboard tanpa skrip.

**Petunjuk langkah** (komponen baru): bilah satu baris di bawah kepala langkah.
Garis putus `garis-tegas`, nomor langkah dalam bulatan tinta, kalimat wajib
("Isi 5 kolom bertanda. Sisanya opsional."), dan pil kemajuan ("3 dari 5").
Setelah syarat terpenuhi, petunjuk tidak hilang tetapi berganti ke keadaan
selesai: ikon centang, "Kolom wajib sudah lengkap. Lanjut ke Karakter.", pil
"Siap" berlatar `stabilo-lembut`. Jadi pengguna tahu kenapa tombol Lanjut aktif.

**Kartu pilihan ringkas** (Langkah 3): tinggi 72px, nomor, judul 17/700,
deskripsi satu baris, bulatan pilih. Dikelompokkan oleh *Chip filter* dengan
jumlah di tiap chip: Semua (24), Bicara ke kamera (5), Pamer produk (7),
Cerita (7), Iklan rapi (5). Pembagian yang dipakai (konstanta `FORMAT_GROUPS`):

- Bicara ke kamera: Ulasan gaya kreator, Testimoni, Gaya podcast, Talking head
  edukasi, Balas komentar.
- Pamer produk: Buka paket, Review tangan (POV), Selfie di cermin, ASMR produk,
  Coba langsung, Demo produk, Review tempat.
- Cerita: Cerita pendek, Vlog sehari-hari, Drama singkat, Komedi ringan, Story
  viral, A day in life, Vlog candid.
- Iklan rapi: Iklan komersial, Iklan studio, Premium TVC, Animasi, AI viral.

Chip bawaan "Semua". Nomor kartu 01 sampai 24 tetap urutan asli, jadi nomor
tidak berubah saat disaring. Bila format terpilih tersembunyi oleh filter,
satu baris catatan menyebut namanya.

**Status kunci:** pil `stabilo-lembut` bergaris tinta berisi ikon gembok dan
"Terkunci", diikuti tombol tenang "Ubah". Saat belum dikunci: tombol kecil
"Kunci karakter". Sama persis untuk karakter, lokasi, dan produk.

**Keadaan kosong:** ilustrasi pastel (langit/persik/redup) dengan ikon garis,
judul 15/700, satu kalimat apa yang akan muncul di sini, dan satu tombol aksi.
Penghitung "(0)" tidak ditampilkan di tombol perpustakaan yang masih kosong.

**Lembar naskah film** (signature, wajib dipertahankan): nomor adegan raksasa
Fraunces 01 sampai 04 dan strip perforasi vertikal. v4 menata isi kartu jadi
tiga lapis: (1) yang diucapkan dan teks di layar, (2) prompt visual dengan
aktivitas dan tombol Salin prompt, (3) grup lanjutan "Atur adegan" berisi
sambungan adegan, gambar scene, cuplikan, dan kunci realisme.

- *Desktop:* keempat adegan bertumpuk. Tiap kartu: strip perforasi, panel nomor
  184px berlatar `redup` (nomor 96px, pil waktu, judul adegan, pil "Prompt
  disalin" bila sudah), lalu lapis ucapan dan lapis prompt berdampingan,
  dipisah garis `garis-hangat`, dan grup "Atur adegan" selebar kartu di bawahnya.
- *HP:* tab 01 sampai 04 di atas (tab yang sudah disalin berlatar
  `stabilo-lembut` dengan centang, tab aktif tinta), satu adegan per layar,
  ketiga lapis bertumpuk.
- Tombol "Salin prompt adegan 0X" adalah tombol sekunder selebar kolom, satu
  per adegan. Sisipkan cuplikan dan Buat gambar scene pindah ke dalam grup.

**Kepala aplikasi HP:** logo, pil nama proyek, pil status API berlabel
("API belum diatur" disingkat "Atur API"), dan tombol Menu. Panduan, Tersimpan,
Proyek baru, dan Perpustakaan pindah ke lembar Menu. Mengganti empat tombol ikon
tanpa label.

**Gerak:** hanya `transform` dan `opacity`, `cubic-bezier(0.22, 1, 0.36, 1)`,
180 sampai 220ms. Grup lanjutan membuka dengan chevron berputar dan isi yang
memudar masuk. Hormati `prefers-reduced-motion`.

## Do's and Don'ts

Lakukan:

- Satu tombol lime per layar, untuk aksi maju.
- Tampilkan isian wajib dulu, kumpulkan sisanya di satu Grup lanjutan per bagian.
- Sebut isi yang sudah terisi di kepala Grup lanjutan, buka sendiri bila ada peringatan.
- Pakai panel `redup` tanpa garis untuk kelompok di dalam kartu.
- Tulis bantuan maksimal dua baris, 13px, bahasa lisan kreator.
- Pertahankan semua ID dan selector yang dipakai tes otomatis.

Jangan:

- Teks di bawah 12px, atau kalimat di bawah 13px.
- Kartu bergaris di dalam kartu bergaris.
- Lebih dari satu elemen stabilo penuh selain langkah aktif dan segmen aktif.
- Fraunces di bawah 17px, atau untuk label dan tombol.
- Placeholder abu-abu #9CA3AF.
- Gradien, kaca buram, bayangan blur, emoji sebagai ikon, ALL CAPS, em dash.
- Kata klise: revolusioner, canggih, seamless, elevate, tak tertandingi.

## Catatan penerapan

Penyesuaian dari rencana di atas saat dikodekan (4 Des 2026):

- **Kartu format** tingginya minimal 76px (bukan 72px) dan deskripsinya
  dibatasi dua baris, bukan satu, karena beberapa deskripsi panjang (Vlog
  candid). Teks lengkap ada di tooltip. Desktop lebar (1180px ke atas) tiga
  kolom, tablet dua kolom, HP satu kolom.
- **Kartu adegan:** panel nomor memuat nomor, pil waktu, dan pil "Prompt
  disalin". Judul adegan tidak ditambahkan karena data adegan belum punya
  judul. Nada bicara dan catatan kamera ikut lapis ucapan. Tombol salin
  berlabel "Salin prompt adegan 0X", berganti "Salin lagi adegan 0X".
- **Atur adegan** tertutup bawaan dan tidak terbuka sendiri; keadaan buka
  diingat per adegan selama halaman terbuka (bukan per proyek). Pil hitungan
  menghitung posisi akhir dan gambar scene. Grup terbuka sendiri saat gambar
  scene sedang dibuat.
- **Buka Google Flow** (Langkah 6) dan **Ekspor backup** (pengingat backup)
  memakai tombol tinta, bukan stabilo.
- Kelas v4 yang memakai `display` (`work-card`, `step-hint`, `filter-chip`,
  dan lainnya) diberi aturan `.hidden` sendiri, karena gaya inline menimpa
  `.hidden` Tailwind. Ini memperbaiki kartu Lokasi yang tetap tampil di tab
  Tokoh 2.
- Tes lama membuka grup lanjutan dan tab "Lewat suara" lebih dulu lewat
  `scripts/grup-v4.mjs`, seperti pengguna sungguhan.
