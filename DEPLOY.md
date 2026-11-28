# Deploy ke Cloudflare Pages

1. Jalankan `npm ci`, `npm run build`, lalu `npm run zip:app` dari folder proyek. ZIP aplikasi ada di `release/adstudio-v<versi>.zip` dan berisi isi folder `dist/`, termasuk fonta lokal.
2. Jalankan `node scripts/smoke-landing.mjs`, lalu `npm run zip:landing` untuk membuat `release/adstudio-landing-v<versi>.zip` dari folder `landing-page/`.
3. Di Cloudflare Dashboard, buka **Workers & Pages > Create application > Get started > Drag and drop your files**. Unggah ZIP aplikasi ke proyek aplikasi. ZIP landing page adalah paket terpisah untuk halaman penjualan. Untuk pembaruan, buat deployment baru dan unggah ZIP terbaru.
4. Buka proyek Pages, pilih **Custom domains > Set up a domain**, lalu masukkan subdomain, misalnya `studio.namadomain.com`. Bila domain dikelola di Cloudflare, konfirmasi DNS yang disiapkan. Bila DNS ada di penyedia lain, buat CNAME subdomain tersebut menuju `<nama-proyek>.pages.dev` sesuai instruksi Cloudflare.
5. Buka subdomain melalui HTTPS di HP dan laptop. Periksa Langkah 1–6, Pengaturan API, unggah foto manual, muat ulang halaman, lalu ekspor dan impor backup.

Data proyek dan API Key tersimpan hanya di browser dan origin yang sama. Sebelum berpindah dari alamat `pages.dev` ke subdomain atau berganti perangkat, ekspor backup dari alamat lama dan impor di alamat baru. API Key perlu diisi lagi pada alamat baru. Hapus data situs/browser dapat menghapus `localStorage` serta IndexedDB, jadi simpan backup JSON secara terpisah.

Alamat Pages dan subdomain dapat dibuka siapa pun yang mengetahui URL. Penjualan dan pembatasan akses pembeli memerlukan mekanisme terpisah.
