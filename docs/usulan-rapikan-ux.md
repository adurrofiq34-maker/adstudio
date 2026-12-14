# Usulan merapikan UI/UX adstudio (desain krem v3 tetap)

Diperiksa 14 Desember 2026 pada `main` versi 1.35.1, memakai proyek contoh Scripta, di desktop 1440px dan HP 375px.
Remake gelap dan gaya "Hidup" dibatalkan. Bahasa visual tetap v3: kertas krem, garis tinta, bayangan stiker, satu tombol lime.

## 1. Yang terukur

Teks yang terlihat dan jumlah kontrol per langkah (desktop, proyek Scripta):

| Langkah | Kata terlihat | Tombol dan isian | Lipatan | Tinggi halaman desktop | Tinggi di HP |
|---|---|---|---|---|---|
| 1 Produk | 405 | 25 | 2 | 2.392px | 4.315px |
| 2 Karakter | 763 | 76 | 5 | 3.767px | 6.045px |
| 3 Format | 407 | 47 | 1 | 1.805px | 3.049px |
| 4 Naskah | 468 | 23 | 2 | 2.186px | 3.823px |
| 5 Storyboard | 546 | 46 | 6 | 2.653px | 3.933px |
| 6 Render | **1.776** | **76** | **11** | **5.007px** | **10.905px** |

Masalah utamanya bukan warna atau font. Masalahnya terlalu banyak teks penjelas, peringatan yang sama muncul berulang, dan beberapa fitur mengerjakan hal yang sama lewat jalan berbeda. Langkah 6 Render paling berat: di HP panjangnya hampir 11 ribu piksel.

## 2. Masalah tata letak dan alur

### Di semua langkah
1. **Tanda selesai di stepper tidak konsisten.** Di proyek Scripta, Format dan Naskah bercentang, tapi Produk tidak, padahal kolom wajibnya lengkap. Pengguna jadi bertanya apa yang kurang. Aturan centang perlu sama untuk semua langkah, dan bila belum lengkap, tampilkan alasannya saat chip disentuh.
2. **Teks kecil abu-abu terlalu banyak.** Ada 109 paragraf `text-xs text-inkMuted` di kode. Hampir setiap tombol punya catatan dua sampai tiga baris di bawahnya. Usulan: satu kalimat bantuan per kartu, sisanya pindah ke Panduan.
3. **Lencana "Baru" menumpuk.** Tombol Buat di Gemini, Tokoh dari nol, dan lembar storyboard masih berlabel Baru. Lencana perlu hilang sendiri setelah satu versi.
4. **Kartu status langkah (kotak garis putus) sudah bagus, tapi kalah menonjol.** Kotak inilah yang menjawab "harus apa sekarang". Usulan: kotak ini menjadi satu-satunya petunjuk di atas kartu dan berisi satu tombol aksi, misalnya "Unggah foto depan".
5. **Isian pilihan memakai tiga gaya.** Ada select bawaan browser (Karakter suara, Sudut cerita, Nada bicara), segmen pil (1 orang / 2 orang), dan kartu pilihan (resep). Pilihan dengan 2 sampai 4 opsi sebaiknya segmen; select hanya untuk daftar panjang.

### Langkah 1 Produk
- Ada tiga pintu ke hal yang sama: tombol "Lihat contoh Scripta" di kanan atas, banner "Ini proyek contoh Scripta" dengan "Mulai proyekku" dan "Lihat contoh dulu". Cukup banner saja.
- Di desktop, kolom kiri (Data produk) selesai jauh lebih pendek daripada kolom kanan, sehingga ada lubang kosong besar di kiri bawah. Usulan: kartu biru "Tanpa API Key atau pakai key gratis?" dipindah ke Panduan, dan "Cara produk tampil" ditaruh di atas Data produk karena pilihan ini mengubah isian lain.

### Langkah 2 Karakter
- Ini langkah dengan kontrol terbanyak (76). Urutan sekarang: Pemeran, lalu Character Sheet, lalu Penampilan, lalu Location Sheet, lalu Cara lanjutan.
- **Lokasi bukan karakter.** Location Sheet lebih cocok tampil sebagai kartu terpisah yang jelas berlabel opsional, atau pindah ke Storyboard, tempat lokasi tiap adegan memang dipilih.
- "Karakter suara" tampil di kartu Pemeran, padahal bawaannya "Ikuti format video" sudah benar untuk hampir semua proyek, dan nada tiap adegan diatur lagi di Storyboard. Pilihan ini cukup di lipatan.
- Di HP, kartu status tercekik: teksnya jadi kolom sempit 9 baris karena pil "0 dari 1 tokoh siap" berdiri di sampingnya. Pil perlu turun ke bawah teks.

### Langkah 3 Format
- Catatan kredit di bawah tabel berisi 6 baris cetakan kecil. Tabelnya sudah cukup jelas; catatan bisa satu kalimat ditambah tautan "Cara hitung kredit".
- Gaya konten tampil tiga kali: dua kartu (Bicara ke kamera, Rekaman candid POV), select "Atau pilih gaya lain", lalu dua kalimat penjelas. Kartu sudah cukup; gaya lain masuk lipatan.

### Langkah 4 Naskah
- Urutan sudah benar (ide, target, arah cerita, editor). Yang mengganggu: tabel panjang dialog per adegan di bawah editor, padahal hitungan yang sama sudah tampil sebagai pil "65 kata dari target ±75" di atas. Tabel cukup muncul bila ada adegan yang kepanjangan.
- Tombol "Tulis ulang (variasi baru)" sejajar dan sebesar tombol utama "Tulis naskah dengan API Key". Tombol ini perlu diturunkan bobotnya.

### Langkah 5 Storyboard
- Ciri lembar naskah film (nomor 01 sampai 04 dan perforasi) tetap.
- Baris teknis "Foto yang dipakai di adegan ini: CHAR_01 (belum ada foto, teks Character Sheet), WARD_01, PROD_01, LOC_01, LOOK_01" adalah jargon internal. Usulan: ganti dengan ikon kecil "Wajah, Produk, Lokasi" yang hijau atau kosong.
- Di atas adegan ada empat cara mengambil prompt: Salin semua prompt, Unduh Prompt Formula (.txt), Unduh lembaran storyboard (.png), dan ZIP di Render. Usulan: Salin semua dan lembar PNG tetap di sini; .txt cukup lewat ZIP.

### Langkah 6 Render
- Peringatan "Sheet belum ada" muncul **empat kali**: kotak merah di Daftar bahan, kotak merah di Persiapan 1, item "Foto dan storyboard ada", dan item "Sheet siap diunggah". Cukup satu.
- Kotak biru "Pakai API Key gratis? Ini jalurnya" ini sudah ada di Langkah 1.
- Paragraf "Unggah foto di AdStudio bukan berarti…" dan "Acuan wajah utama adalah…" berupa dinding teks yang cocoknya di Panduan.
- Setiap kartu adegan punya dua alat pelacak untuk hal yang sama: centang "Klip sudah jadi" dan QC Pass / Revise / Fail.
- Usulan susunan: tiga bagian berurutan, yaitu **Siapkan** (1 daftar centang gabungan Persiapan dan Cek), **Render** (4 kartu adegan), dan **Setelah render** (lipatan). Chip Persiapan, Cek, Adegan, Lanjutan di atas jadi tiga chip saja.

## 3. Fitur yang bisa dibuang atau digabung

Dikelompokkan dari yang paling aman. Semua berdasarkan tumpang tindih di layar, bukan data pemakaian, karena aplikasi tidak mengirim analitik.

### A. Aman dibuang (dobel, tidak ada yang hilang)
1. Tombol "Lihat contoh Scripta" di kanan atas Langkah 1 (banner sudah memuatnya).
2. Kotak biru "Pakai API Key gratis?" di Render (sudah ada di Langkah 1 dan Panduan).
3. Peringatan Sheet yang berulang di Render: sisakan satu.
4. QC Pass / Revise / Fail per adegan; sisakan "Klip sudah jadi".
5. Tombol "Unduh Prompt Formula (.txt)" di Storyboard (isinya sudah ikut ZIP).
6. Tabel panjang dialog per adegan di Naskah, diganti peringatan hanya untuk adegan yang kepanjangan.
7. Lencana "Baru" yang sudah lewat satu versi.

### B. Digabung atau dipindah (fitur tetap ada, tempatnya berubah)
8. Karakter suara (Langkah 2) pindah ke lipatan Cara lanjutan; bawaannya tetap "Ikuti format video".
9. Location Sheet keluar dari Langkah 2 menjadi kartu opsional sendiri, atau pindah ke Storyboard.
10. Persiapan dan Cek sebelum render menjadi satu daftar.
11. Select "Atau pilih gaya lain" di Format masuk lipatan.
12. Paragraf penjelasan panjang di Render dan Karakter pindah ke Panduan.

### C. Perlu keputusanmu (fitur utuh hilang)
13. **Engine lain (Kling, Higgsfield, Seedance)** di Cara lanjutan Storyboard. AGENTS.md menyebut tujuan produk adalah render di Google Flow; engine lain menambah satu cabang di Storyboard dan Render.
14. **Perpustakaan karakter.** Fitur ini berguna bila pembeli memakai tokoh yang sama di banyak proyek. Bila jarang dipakai, ia hanya menambah satu tautan dan satu laci.
15. **2 orang (dialog).** Fitur ini menggandakan isian di Langkah 2 dan menambah cabang di Naskah dan Storyboard.
16. **Mulai dari contoh** (pilih contoh karakter) di Penampilan, karena sudah ada "Isi dari foto depan" dan "Tokoh dari nol".

**Keputusan 14 Desember 2026:** item 13 (engine lain) dan 16 (Mulai dari contoh) **dibuang**. Item 14 (Perpustakaan karakter) dan 15 (2 orang) **tetap ada**, hanya ditampilkan lebih tenang. Kelompok A dan B dibahas satu per satu sebelum dikerjakan.

Item 13 sampai 16 tidak saya sentuh tanpa persetujuanmu, karena pembeli lama mungkin sudah memakainya dan proyek lama mereka menyimpan datanya.

## 4. Urutan kerja yang diusulkan

| Tahap | Isi | Risiko |
|---|---|---|
| 1 | Render: gabung Persiapan dan Cek, buang peringatan dobel, QC, kotak biru, dinding teks | Rendah. Ujian smoke Render perlu disesuaikan |
| 2 | Semua langkah: aturan centang stepper, kartu status dengan satu tombol aksi, potong teks kecil, lencana Baru | Rendah |
| 3 | Produk, Format, Naskah: pintu contoh tunggal, catatan kredit, gaya konten, tabel dialog | Rendah |
| 4 | Karakter dan Storyboard: Karakter suara ke lipatan, Location Sheet dipisah, jargon CHAR_01 diganti ikon | Sedang. Menyentuh data proyek dan prompt |
| 5 | Fitur kelompok C, hanya yang kamu setujui | Sedang sampai tinggi |

Setiap tahap dikerjakan di cabang baru dari `main`, diuji dengan `npm test` dan tangkapan layar 1440px dan 375px. Panduan PDF dan catatan "Yang baru" ikut diperbarui saat naik versi. Urutan rilis yang sudah disepakati (Paket A/B 1.36.0) tetap jalan duluan.
