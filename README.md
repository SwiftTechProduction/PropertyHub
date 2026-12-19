# PropertyHub

Jalankan server dan client dengan `npm run dev`. Database PostgreSQL diatur melalui `PROPERTY_DATABASE_URL` di `server/.env`.

Pesanan transfer manual berlaku selama satu jam. Server yang berjalan terus-menerus memeriksa pesanan setiap menit. Untuk Vercel, atur `CRON_SECRET` pada environment backend agar cron `/api/cron/bookings` dapat memperbarui status setiap menit. Jadwal setiap menit memerlukan paket Vercel yang mendukung frekuensi tersebut. Tanpa cron, pesanan tetap tidak dapat dibayar setelah tenggat dan stok otomatis tersedia kembali, tetapi status tersimpan diperbarui saat daftar pesanan atau proses booking diakses.

Jalankan `npm test` untuk tes booking. Tes ini menggunakan tabel PostgreSQL sementara pada koneksi database yang dikonfigurasi.