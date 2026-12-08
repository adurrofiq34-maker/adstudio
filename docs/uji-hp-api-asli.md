# Daftar cek uji HP dengan API asli

Uji ujung ke ujung adstudio di HP sungguhan, Langkah 1 sampai 6, memakai API Key dan kode
lisensi milikmu sendiri. Tes otomatis (`npm test`) hanya memakai jawaban AI tiruan, jadi daftar
ini yang membuktikan aplikasi benar-benar jalan di tangan pembeli.

Cara pakai: kerjakan dari atas ke bawah. Centang kolom **Lolos** bila semua kriteria di baris itu
terpenuhi. Bila gagal, tulis apa yang terlihat di kolom **Catatan** (teks pesan persis, langkah
ke berapa, dan tangkapan layar bila ada).

## 0. Data uji

| Isian | Nilai |
|---|---|
| Tanggal uji | |
| Versi studio (lihat tautan "Yang baru di versi ..." di bawah halaman) | |
| HP dan sistem (misal Android 14, iPhone iOS 18) | |
| Browser dan versinya | |
| Jaringan (Wi-Fi / 4G, nama operator) | |
| Penyedia teks yang dipakai (Gemini / DeepSeek / keduanya) | |

## 1. Persiapan

| # | Lakukan | Lolos bila | Lolos | Catatan |
|---|---|---|---|---|
| 1.1 | Siapkan API Key Gemini dari Google AI Studio dan, bila ada, API Key DeepSeek. | Kedua kunci tersalin di catatan HP, belum ditempel ke mana pun. | [ ] | |
| 1.2 | Cek saldo atau kuota di akun Gemini dan DeepSeek. Perkiraan pemakaian satu putaran uji: 4 gambar karakter, 2 sampai 4 gambar adegan (opsional), dan sekitar 5 sampai 8 panggilan teks. | Kuota cukup untuk satu putaran. | [ ] | |
| 1.3 | Pakai browser biasa, bukan jendela penyamaran (data penyamaran hilang saat ditutup, jadi 9.4 tidak bisa diuji). Bila HP ini pernah membuka studio, ekspor backup dulu, lalu hapus data situs adstudio.stackdevv.com di setelan browser supaya mulai seperti pembeli baru. Buka `/studio/`. | Halaman aktivasi lisensi tampil. | [ ] | |
| 1.4 | Masukkan kode lisensimu dan aktifkan. | Studio terbuka, tidak ada pesan galat, proyek contoh Scripta tampil. | [ ] | |
| 1.5 | Catat waktu buka (lihat bagian 9). | Angka tercatat. | [ ] | |

## 2. Pengaturan API

| # | Lakukan | Lolos bila | Lolos | Catatan |
|---|---|---|---|---|
| 2.1 | Sebelum mengisi kunci, lihat indikator status di header. | Tertulis belum diatur, bukan "API Terhubung". | [ ] | |
| 2.2 | Buka Pengaturan API, tempel kunci Gemini, simpan, lalu pilih Uji koneksi. | Muncul pesan berhasil. Indikator berubah ke terhubung. | [ ] | |
| 2.3 | Lakukan hal yang sama untuk DeepSeek (bila punya). | Muncul pesan berhasil. | [ ] | |
| 2.4 | Ganti satu huruf kunci Gemini, simpan, Uji koneksi. Lalu kembalikan kunci yang benar. | Pesan ramah pemula yang menyebut Gemini dan menyarankan memeriksa kunci. Tidak ada kode seperti 400, 401, atau kata Inggris teknis. Ada tombol Buka panduan. | [ ] | |
| 2.5 | Buka Panduan & Cara Dapat API Key. | Langkah untuk Gemini dan DeepSeek terbaca utuh, tautan bisa diketuk. | [ ] | |
| 2.6 | Atur penyedia teks ke Otomatis (Gemini lebih dulu). | Pilihan tersimpan setelah halaman dimuat ulang. | [ ] | |

## 3. Langkah 1: Produk

| # | Lakukan | Lolos bila | Lolos | Catatan |
|---|---|---|---|---|
| 3.1 | Pilih Kosongkan formulir, lalu isi produk sungguhan: nama, harga, target pembeli, masalah, manfaat. | Semua kolom bisa diketik tanpa keyboard menutupi kolom aktif. | [ ] | |
| 3.2 | Ceritakan lewat suara: rekam 20 sampai 30 detik, lalu Isi formulir dari cerita. | Izin mikrofon diminta sekali. Transkrip muncul dan bisa disunting. Kolom terisi masuk akal sesuai cerita. | [ ] | |
| 3.3 | Unggah foto produk lalu Isi dari foto produk (butuh Gemini). | Product Sheet terisi ciri fisik produk (kemasan, warna, tulisan label) yang sesuai foto. | [ ] | |
| 3.4 | Muat ulang halaman. | Semua isian Langkah 1 tetap ada. | [ ] | |

## 4. Langkah 2: Karakter

| # | Lakukan | Lolos bila | Lolos | Catatan |
|---|---|---|---|---|
| 4.1 | Unggah foto acuan wajah lalu Isi dari foto. | Kolom wajah dan penampilan terisi sesuai foto. | [ ] | |
| 4.2 | Lengkapi pemeran, gaya pose, lokasi adegan, lalu Salin sheet. | Character Sheet (Bahasa Inggris) tersalin, bisa ditempel di aplikasi catatan. | [ ] | |
| 4.3 | Pilih Buat Karakter (4 Variasi), jangan tinggalkan layar. | Tombol menampilkan status proses. Dalam 2 menit muncul 4 gambar. Wajah, rambut, dan pakaian sama di keempatnya. Pose 03 memegang atau memakai produk. | [ ] | |
| 4.4 | Kunci layar HP 10 detik saat proses berjalan (ulangi 4.3 sekali lagi bila perlu). | Setelah layar dibuka, hasil tetap muncul atau ada pesan jelas untuk mencoba lagi. Aplikasi tidak macet. | [ ] | |
| 4.5 | Unduh semua (4 gambar). | 4 file tersimpan di galeri atau folder unduhan HP. | [ ] | |
| 4.6 | Simpan ke perpustakaan, lalu muat ulang halaman. | Keempat gambar masih ada di Langkah 2 dan di Perpustakaan Karakter. | [ ] | |
| 4.7 | (Opsional) Coba mode unggah manual: unggah 4 gambar dari galeri. | Keempat slot terisi dan tetap ada setelah dimuat ulang. | [ ] | |

## 5. Langkah 3: Format

| # | Lakukan | Lolos bila | Lolos | Catatan |
|---|---|---|---|---|
| 5.1 | Pilih jumlah adegan 4, rasio 9:16, satu format konten. | Pilihan aktif ditandai lime. Tidak ada geser ke samping. | [ ] | |
| 5.2 | Pilih Buat naskah dan storyboard. | Pindah ke langkah berikutnya, naskah terisi tanpa pesan galat. | [ ] | |
| 5.3 | (Opsional) Pilih 2 format sekaligus lalu buat. | Muncul 2 proyek terpisah di Proyek Tersimpan. | [ ] | |

## 6. Langkah 4: Naskah

| # | Lakukan | Lolos bila | Lolos | Catatan |
|---|---|---|---|---|
| 6.1 | Atur struktur naskah 5 bagian, jenis hook, dan level awareness, lalu Tulis Naskah. | Naskah Bahasa Indonesia sesuai jumlah adegan, dialog per adegan pas untuk 8 detik, hook ada di adegan 1. | [ ] | |
| 6.2 | Tulis ulang (variasi baru). | Naskah berubah bentuk, bukan hanya beda satu dua kata. | [ ] | |
| 6.3 | Ganti penyedia teks ke DeepSeek di Pengaturan API, lalu Tulis ulang. | Naskah berhasil dibuat lewat DeepSeek. | [ ] | |
| 6.4 | Ganti penyedia teks ke Gemini, lalu Tulis ulang. | Naskah berhasil dibuat lewat Gemini. | [ ] | |
| 6.5 | Sunting satu kalimat dialog, lalu muat ulang halaman. | Suntingan tetap ada. | [ ] | |

## 7. Langkah 5: Storyboard

| # | Lakukan | Lolos bila | Lolos | Catatan |
|---|---|---|---|---|
| 7.1 | Buka Langkah 5. | Tampilan lembar naskah film: nomor adegan besar dan strip perforasi. Di HP satu adegan per layar dengan tombol 01 sampai 04. | [ ] | |
| 7.2 | Ketuk tombol 01 sampai 04 bergantian. | Adegan berganti tanpa lompat ke atas halaman. | [ ] | |
| 7.3 | Baca prompt tiap adegan. | Bahasa Inggris, menyebut karakter, lokasi, dan produk yang sama, dialog dari naskah ikut, posisi akhir adegan nyambung ke adegan berikutnya. | [ ] | |
| 7.4 | Nyalakan template formula viral, lalu baca lagi satu prompt. | Prompt tersusun jadi blok berlabel. Matikan lagi, prompt kembali seperti semula. | [ ] | |
| 7.5 | Susun ulang scene. | Storyboard tersusun ulang tanpa pesan galat. | [ ] | |
| 7.6 | (Opsional, memakai kuota gambar) Buat gambar scene untuk adegan 01. | Gambar muncul dan wajah sama dengan karakter Langkah 2. | [ ] | |

## 8. Langkah 6: Siap ke Flow

| # | Lakukan | Lolos bila | Lolos | Catatan |
|---|---|---|---|---|
| 8.1 | Salin prompt adegan 01, tempel di aplikasi catatan. | Teks utuh tertempel. Tombol berubah jadi Salin lagi dan ditandai lime. | [ ] | |
| 8.2 | Salin semua prompt yang tersedia (sheet, prompt gambar, prompt adegan). | Setiap tombol salin memberi tanda berhasil dan isinya benar saat ditempel. | [ ] | |
| 8.3 | Buat caption, lalu Salin caption dan Salin hashtag. | Caption Bahasa Indonesia sesuai produk, hashtag terpisah. | [ ] | |
| 8.4 | Baca Persiapan sekali di Flow, Uji A/B, dan Gabungkan semua klip. | Teks terbaca utuh di layar 375px, tidak terpotong, tidak ada geser ke samping. | [ ] | |
| 8.5 | (Opsional, memakai kredit Flow) Tempel prompt adegan 01 di Google Flow dan render. | Video sesuai prompt: karakter, produk, dan dialog benar. | [ ] | |

## 9. Cek di semua langkah

| # | Lakukan | Lolos bila | Lolos | Catatan |
|---|---|---|---|---|
| 9.1 | Di tiap langkah, geser layar ke kiri dan kanan. | Tidak ada geser ke samping. | [ ] | |
| 9.2 | Di tiap langkah, lihat bilah bawah. | Bilah Kembali / Lanjut selalu terlihat dan tidak menutupi tombol lain. Semua tombol mudah diketuk jempol. | [ ] | |
| 9.3 | Nyalakan mode pesawat, lalu pilih Tulis ulang di Langkah 4. Matikan lagi mode pesawat. | Pesan bahwa koneksi terganggu dan draf aman. Tidak ada "Failed to fetch". Setelah internet kembali, Tulis ulang berhasil. | [ ] | |
| 9.4 | Tutup tab sepenuhnya, buka lagi studio. | Proyek, gambar, dan kunci API masih ada. Lisensi tidak diminta ulang. | [ ] | |
| 9.5 | Proyek Tersimpan: Ekspor backup (.json). | File .json tersimpan di HP. | [ ] | |
| 9.6 | Hapus proyek uji, lalu Impor backup (.json) dari file tadi. | Proyek kembali lengkap dengan 4 gambar karakter. | [ ] | |
| 9.7 | Putar HP ke mode lanskap lalu kembali tegak. | Tata letak menyesuaikan, tidak ada bagian hilang. | [ ] | |
| 9.8 | Kirim satu Laporan kendala percobaan, isi "uji HP, abaikan". | Muncul tanda terkirim. Masukan tampil di `/admin/` bagian Masukan pembeli (tandai selesai setelahnya). | [ ] | |
| 9.9 | Pengaturan API: Hapus kunci. | Kunci hilang, indikator kembali belum diatur. Proyek contoh Scripta tetap bisa dibuka sampai Langkah 6. | [ ] | |

## 10. Waktu buka studio (stopwatch)

Ukur dari jari mengetuk alamat situs sampai proyek di Langkah 1 terlihat dan bisa diketuk.
Ulangi 3 kali, tulis yang di tengah. Lisensi sudah aktif, jadi halaman aktivasi tidak ikut dihitung.

- **Buka dingin**: tutup aplikasi browser sepenuhnya (geser dari daftar aplikasi terbaru), lalu buka
  lagi dan ketik alamat `/studio/`.
- **Muat ulang**: di tab studio yang sedang terbuka, tarik layar ke bawah atau ketuk muat ulang.

| Kondisi | Coba 1 | Coba 2 | Coba 3 | Tengah | Terasa lambat? |
|---|---|---|---|---|---|
| Wi-Fi, buka dingin | | | | | |
| Wi-Fi, muat ulang | | | | | |
| 4G, buka dingin | | | | | |
| 4G, muat ulang | | | | | |

Bandingkan angka ini dengan hasil simulasi di `docs/ukur-muat/`. Bila angka HP jauh lebih buruk,
tulis di Catatan supaya target perbaikan muatnya diatur ulang.

## 11. Kesimpulan

| Isian | Nilai |
|---|---|
| Jumlah baris lolos | |
| Jumlah baris gagal | |
| Kendala yang harus diperbaiki sebelum rilis berikutnya | |
