# Panduan pembeli Studio Video Realistis

Versi 1.6.0, 6 Desember 2026

Panduan ini menemanimu dari pertama membuka aplikasi sampai semua klip video (2 sampai 8 adegan) siap digabung untuk TikTok, Instagram Reels, Shopee Video, atau YouTube. Semua langkah ditulis berurutan, jadi kamu bisa mengikuti sambil membuka aplikasi di perangkat lain.

Aplikasi ini menyiapkan bahan: karakter yang konsisten, naskah 15 sampai 60 detik, dan prompt per adegan. Proses merender video tetap dilakukan di Google Flow memakai akun Google milikmu sendiri.

## Isi panduan

1. Membuka aplikasi dan mencoba contoh Scripta
2. Membuat API Key Google Gemini (disarankan)
3. API Key DeepSeek (opsional)
4. Tujuh langkah di aplikasi
5. Memakai karakter dan prompt di Google Flow
6. Backup dan pindah perangkat
7. Butuh bantuan

## 1. Membuka aplikasi dan mencoba contoh Scripta

Buka aplikasi di **adstudio.stackdevv.com/studio** (tautan ini juga ada di pesan setelah pembelian) memakai Chrome (Android) atau Safari (iPhone). Simpan ke layar utama supaya cepat dibuka lagi. Aplikasi berjalan di browser, tidak perlu memasang apa pun.

Penting: proyek dan API Key tersimpan di browser perangkat itu, bukan di server kami. Kalau kamu membersihkan data browser atau berganti perangkat tanpa mengekspor backup, proyeknya hilang. Cara backup ada di bagian 6.

Sebelum memasang API Key, kamu bisa mencoba seluruh alur. Di Langkah 1, klik **Muat contoh Scripta**. Formulir langsung terisi data produk contoh, naskahnya ikut tersedia, dan kamu bisa berjalan sampai Langkah 7 memakai data itu.

Untuk mencoba Langkah 7 tanpa API Key, buka Langkah 2, pilih **Unggah Karakter Manual**, lalu unggah empat foto apa saja sebagai pengganti. Semua tombol, unduhan ZIP, dan penghitung progres bisa kamu coba dari situ.

## 2. Membuat API Key Google Gemini (disarankan)

Cukup satu kunci Gemini untuk memakai semua fitur: menulis naskah, memecah storyboard, mengisi Product Sheet dari foto produk, dan membuat gambar karakter di dalam aplikasi.

1. Buka Google AI Studio dengan akun Google milikmu.
2. Buka halaman API Keys, lalu pilih **Create API key**.
3. Kembali ke aplikasi, klik **Pengaturan API** di pojok kanan atas.
4. Tempel kunci di kolom **Gemini API Key**, klik **Simpan pengaturan**, lalu **Uji koneksi**.

Kalau muncul pesan bahwa kunci belum diisi atau tidak valid, periksa lagi apakah ada spasi atau huruf yang terpotong saat menyalin. Kunci yang benar ditandai hijau setelah uji koneksi.

Ada satu hal yang perlu kamu tahu sejak awal. Menulis naskah dan storyboard bisa memakai kuota gratis Gemini, tetapi pembuatan gambar karakter di Langkah 2 memerlukan penagihan (billing) aktif di proyek Google Cloud tempat kunci itu dibuat. Kalau kunci ditolak saat membuat gambar, buat kunci baru di proyek yang sama setelah penagihan aktif.

Kalau kamu belum ingin mengaktifkan penagihan, pakai mode **Unggah Karakter Manual**. Aplikasi memberi empat prompt pose yang bisa kamu jalankan gratis di aplikasi Gemini biasa, lalu hasilnya kamu unggah ke aplikasi. Hasilnya sama untuk keperluan Flow.

Jangan pernah mengirim API Key lewat chat, tangkapan layar, atau dokumen bersama. Kunci itu setara sandi dompet saldo akunmu.

## 3. API Key DeepSeek (opsional)

Bagian ini boleh dilewati. DeepSeek hanya bisa menulis naskah dan memecah storyboard. DeepSeek tidak bisa membuat gambar atau membaca foto produk. Biasanya lebih hemat untuk pemakaian teks yang panjang, tapi tidak ada kuota gratis, jadi kamu harus mengisi saldo dulu.

1. Buka platform DeepSeek di `platform.deepseek.com`, lalu masuk atau buat akun.
2. Isi saldo kredit di menu penagihan. Besaran paket dan harganya mengikuti halaman resmi DeepSeek, bisa berubah kapan saja.
3. Buka menu API Keys, buat kunci baru, lalu salin kuncinya. Kunci biasanya hanya ditampilkan sekali.
4. Di **Pengaturan API**, buka **Pilihan lain: DeepSeek (opsional)**, tempel kuncinya, klik **Simpan pengaturan**, lalu **Uji koneksi**.

Kalau kunci Gemini dan DeepSeek sama-sama terisi, muncul pilihan **Penyedia untuk naskah dan storyboard**: **Otomatis**, **Gemini**, atau **DeepSeek**. Pilihan Otomatis memakai Gemini lebih dulu, lalu DeepSeek bila kunci Gemini kosong. Gambar dan Product Sheet dari foto tetap memakai Gemini.

## 4. Tujuh langkah di aplikasi

**Langkah 1, Produk.** Isi nama produk, harga, target pembeli, dan satu kalimat masalah yang diselesaikan produkmu. Keempat isian ini yang menentukan sudut cerita naskah. Kamu juga bisa mengunggah sampai tiga **foto produk** (opsional). Foto ini dipakai sebagai acuan kemasan di gambar scene dan di Google Flow. Affiliator bisa memakai foto dari halaman toko seller. Di bawahnya ada **Product Sheet** (opsional): satu kalimat ciri fisik produk, seperti bentuk kemasan, warna, ukuran, dan tulisan di label, yang dikunci di semua adegan. Tulis sendiri, atau klik **Isi dari foto produk** agar Gemini membacanya dari foto. Kalau ingin melihat contoh yang sudah jadi, klik **Muat contoh Scripta**. Setelah selesai, klik **Lanjut ke Karakter**.

**Langkah 2, Karakter.** Pilih cara menyiapkan gambar: **Buat dengan Gemini** atau **Unggah Karakter Manual**. Supaya cepat, klik salah satu **preset** (misalnya Mahasiswi berhijab atau Pekerja kantoran) untuk mengisi kolom secara otomatis. Atur jenis kelamin, rentang usia, gaya pembawaan, ciri wajah, pakaian, dan latar. Lalu klik **Buat Karakter (4 Variasi)**. Hasilnya empat pose dari orang yang sama plus Character Sheet berbahasa Inggris yang otomatis disisipkan ke setiap prompt adegan. Kalau karakternya akan dipakai di proyek lain, klik **Simpan ke Perpustakaan**.

**Langkah 3, Format.** Pilih jumlah adegan dulu: **2 adegan** (±15 detik), **4 adegan** (±30 detik, bawaan), **6 adegan** (±45 detik), atau **8 adegan** (±60 detik). Tiap adegan satu klip 8 detik di Flow, dan kartunya menampilkan perkiraan kredit. Pilih juga rasio **vertikal 9:16** atau **lanskap 16:9**. Lalu pilih satu dari 24 pendekatan cerita: ulasan gaya kreator, buka paket, iklan komersial, cerita pendek, testimoni, vlog sehari-hari, drama singkat, komedi ringan, review tangan (POV), selfie di cermin, ASMR produk, gaya podcast, talking head edukasi, coba langsung, demo produk, review tempat, iklan studio, balas komentar, AI viral, story viral, a day in life, premium TVC, animasi, atau vlog candid. Semua format bisa dibuat vertikal 9:16 atau lanskap 16:9.

**Langkah 4, Ide (opsional).** Isi target market, masalah, dan solusi, lalu klik **Buat 10 ide**. Tanpa API Key, 10 ide disusun dari templat. Buka satu ide, isi **Custom Background semua adegan** bila perlu, lalu klik **Pakai ide ini**: naskah ditulis ulang mengikuti ide itu dan tampil di **Langkah 5 Naskah**. Baca dan edit dulu di sana, lalu lanjut ke **Langkah 6 Storyboard**. Di sini juga ada pilihan **Gaya visual** untuk semua adegan. Sudah punya naskah? Klik **Lewati, saya sudah punya naskah**.

**Langkah 5, Naskah.** Klik **Tulis Naskah** untuk membuat naskah sesuai durasi yang dipilih, atau **Tulis ulang (variasi baru)** bila ingin sudut cerita lain. Kamu tetap bisa menyunting hasilnya langsung di kotak naskah, termasuk mengganti harga atau kalimat penutup. Angka **Estimasi baca** membantu memastikan durasinya pas. Setelah puas, klik **Pecah ke Storyboard**.

**Langkah 6, Storyboard.** Naskah dipecah menjadi 2, 4, 6, atau 8 adegan sesuai pilihanmu, masing-masing 8 detik. Setiap adegan punya prompt visual bahasa Inggris, dialog bahasa Indonesia, teks layar untuk subtitle, dan catatan kamera. Tombol **Susun ulang scene** membuat pembagian baru, **Salin semua prompt** menyalin semuanya sekaligus, dan **Unduh Prompt Formula (.txt)** menyimpan seluruh bahan ke satu berkas. Setiap adegan juga punya kotak **Gambar scene** (opsional): klik **Buat gambar scene** bila Gemini API Key dengan billing aktif sudah terpasang, atau klik **Salin prompt gambar**, buat gambarnya di aplikasi Gemini dengan melampirkan foto karakter dan produk, lalu unggah hasilnya. Di menu **Aktivitas atau lokasi adegan**, pilihan **Custom Background** membuat satu adegan pindah ke latar yang kamu tulis sendiri, dan pilihan **Gaya visual** di atas berlaku untuk semua adegan.

**Langkah 7, Render.** Ini meja kerja terakhir. Bagian atas berisi persiapan yang cukup dilakukan sekali: mengunduh foto karakter dan produk, membuka Flow, mendaftarkan karakter, dan mengubah pengaturan video. Bagian bawah berisi kartu untuk setiap adegan dengan tombol salin prompt dan penanda klip yang sudah jadi.

## 5. Memakai karakter dan prompt di Google Flow

Ikuti urutan ini sekali di awal proyek, lalu ulangi bagian prompt untuk setiap adegan.

1. Buka `flow.google.com` dan masuk dengan akun Google milikmu.
2. Klik **+ Project baru** di halaman awal Flow.
3. Di sidebar kiri, buka menu **Karakter**, klik **Upload**, lalu unggah empat foto karakter dari Langkah 7. Beri nama persis seperti yang tertulis di aplikasi, misalnya `@karakter_scripta`, lalu klik **Selesai**.
4. Ubah pengaturan video di kolom prompt: **Video**, **Bahan**, rasio **9:16**, model **Omni 1.2 Flash**, resolusi **720p**, durasi **8 detik**, dan **x1**. Pilihan x1 membuat pemakaian kredit separuh dari bawaan x2.
5. Salin prompt adegan pertama dari aplikasi, tempel di kolom **Apa yang ingin Anda buat?**, lalu klik tombol panah dan tunggu klip selesai.
6. Setelah klip jadi, centang **Klip sudah jadi** di aplikasi supaya kamu tidak mengulang adegan yang sama. Tombol di bawah layar HP otomatis menunjuk adegan berikutnya.
7. Ulangi langkah 5 dan 6 untuk adegan berikutnya sampai adegan terakhir. Unduh semua klip dari Flow, lalu gabungkan berurutan di CapCut atau editor pilihanmu. Teks layar tiap adegan sudah tertulis di kartu adegan.

Soal kredit: satu klip 8 detik di 720p memakai sekitar 24 kredit, jadi dua adegan sekitar 48 kredit, empat adegan 96, enam adegan 144, dan delapan adegan 192 pada tampilan Flow per 28 November 2026. Angka ini bisa berubah kapan saja. Akun Google gratis punya kuota harian terbatas, jadi empat adegan mungkin perlu diselesaikan dalam dua hari. Jumlah kredit pasti selalu tampil di panel pengaturan Flow sebelum kamu menekan tombol generate.

Kalau di akunmu tidak ada menu **Karakter**, aktifkan sakelar **Saya tidak memakai menu Karakter Flow** di Langkah 7. Aplikasi akan menghapus awalan nama karakter dari prompt, dan kamu mengunggah satu sampai tiga foto lewat tombol **+** lalu **Upload media** di setiap adegan.

## 6. Backup dan pindah perangkat

Panel **Proyek Tersimpan** menyimpan semua proyek di browser ini. Data itu bisa hilang bila kamu membersihkan riwayat dan data situs, memakai mode penyamaran, atau berganti perangkat.

1. Buka panel Proyek Tersimpan, klik **Ekspor backup**. Berkas `.json` masuk ke folder Unduhan.
2. Simpan berkas itu di tempat aman, misalnya Google Drive atau laptop.
3. Untuk pindah perangkat, buka aplikasi di perangkat baru, buka panel yang sama, klik **Impor backup**, lalu pilih berkas tadi.

API Key tidak ikut di dalam backup. Setelah pindah perangkat, isi ulang kunci di Pengaturan API dan klik Uji koneksi. Foto karakter ikut di dalam berkas backup, jadi ukurannya bisa beberapa megabita.

Aplikasi akan mengingatkanmu untuk mengekspor backup bila sudah lama tidak melakukannya. Jangan menutup pengingat itu tanpa mengekspor.

## 7. Butuh bantuan

Kirim email ke **contact@stackdevv.com**. Supaya cepat dibantu, sertakan:

- versi aplikasi yang tertulis di bagian bawah halaman,
- langkah yang sedang kamu kerjakan dan tombol yang kamu klik,
- isi pesan yang muncul, atau tangkapan layar,
- jenis perangkat dan browser yang dipakai.

Jangan sertakan API Key di email atau tangkapan layar. Kalau perlu menunjukkan kunci, tutup dulu sebagian besar karakternya.

## Yang tidak dilakukan aplikasi

Supaya tidak ada yang salah harap, ini batas aplikasi yang perlu kamu tahu.

- Aplikasi tidak merender video. Proses itu dilakukan di Google Flow memakai akun Google milikmu.
- Aplikasi tidak menyimpan proyek di server kami dan tidak mengirim data ke mana pun selain penyedia API yang kamu pilih sendiri.
- Aplikasi tidak menjamin hasil AI langsung sempurna. Naskah, pose, dan prompt perlu kamu periksa, dan hasil video tetap bergantung pada model di Google Flow.
- Aplikasi tidak menjual kredit Google Flow maupun saldo DeepSeek. Semua pembayaran ke penyedia dilakukan langsung di akun masing-masing.
