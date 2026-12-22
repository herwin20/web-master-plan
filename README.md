# Jadwal Overhaul Muara Tawar • React JSX + Google Sheets

Versi mandiri untuk Vercel dengan API serverless di api/data.js. Aplikasi tidak memerlukan proses sinkronisasi manual atau server terpisah. Build statis saja tidak menyediakan API. Pengguna masuk dengan kata sandi aplikasi yang sama. Service account dipakai di server untuk akses Sheets. Gunakan hanya untuk tim tepercaya yang boleh membaca dan menambah data serta mengubah asumsi. Tidak ada peran pengguna terpisah.

## 1. Siapkan Google Sheets

Untuk spreadsheet baru, impor setiap CSV di folder template sebagai tab terpisah sesuai nama tanpa ekstensi. Jangan menimpa riwayat atau master yang sudah ada. Folder template berisi data awal 17 unit dan diabaikan Git. testdata hanya untuk pengujian sintetis.

| Tab | Header baris pertama |
|---|---|
| EOH | No, Tanggal, Tahun, EOH, Unit, NOS |
| BLOK12 dan BLOK5 | No, Unit, EOH_Now, EOH_Limit_C, EOH_Seq |
| BLOK34 | No, Unit, EOH_Now, NOS_Now, EOH_Limit_C, NOS_Limit, EOH_Seq, NOS_Seq |
| ASUMSI | Unit, Konfigurasi, Waktu |

Tab `MONITORING_OH` dibuat otomatis saat aplikasi terhubung. Tab ini menyimpan proyeksi yang disimpan, status dan keterangan pekerjaan, serta tanggal pekerjaan susulan.

Untuk sheet lama dengan lima kolom EOH tambahkan NOS di F1 agar dapat mengirim NOS. Tanpa tab ASUMSI master tetap bisa dibaca, tetapi tombol simpan asumsi memerlukan tab itu. Setiap penyimpanan menambah satu baris JSON dengan waktu UTC. Konfigurasi terakhir dalam urutan baris per unit berlaku. Jangan mengurutkan ulang tab ASUMSI.

Pastikan 38.693 EOH tersimpan sebagai nilai angka 38693. Masukkan tanggal asli Sheets atau YYYY-MM-DD. Riwayat terbaru per unit menjadi acuan jika ada. MASTER_DATE adalah tanggal master jika belum ada input. Gunakan tanggal data sesungguhnya. Bila variabel kosong aplikasi memakai tanggal saat ini WIB.

## 2. Beri akses ke service account

Aktifkan Google Sheets API di Google Cloud dan buat service account. Bagikan spreadsheet khusus aplikasi ke client_email dari JSON sebagai Editor. Tidak perlu memberi peran Editor proyek Google Cloud. Ambil Spreadsheet ID dari bagian URL setelah /d/ dan sebelum /edit.

## 3. Jalankan di komputer

Gunakan Node.js 22.12+ atau 24. Ekstrak ZIP, buka folder EOH-Online di VS Code dan simpan kunci Google di secrets/service-account.json. Buat folder secrets jika belum ada. Salin .env.example menjadi .env.local. Isi SPREADSHEET_ID, MASTER_DATE dan APP_PASSWORD acak minimal 16 karakter. Gunakan huruf dan angka acak panjang. Jangan gunakan awalan VITE_ untuk kunci.

```sh
npm ci
npm test
npm run check:sheets
npm run dev
```

Perintah check:sheets hanya membaca. Buka alamat lokal yang ditampilkan lalu masuk dengan APP_PASSWORD. Sesi aktif 8 jam. Jika Anda perlu membuat kata sandi acak, jalankan node -e "console.log(require('node:crypto').randomBytes(24).toString('hex'))" dan simpan hasilnya secara privat.

## 4. Deploy online dengan Vercel

1. Unggah isi proyek ke repo GitHub privat dengan Git. Periksa git status. Jangan unggah ZIP, folder secrets, template, kunci, atau .env.local. File .gitignore dan .vercelignore sudah disediakan.
2. Impor repo di Vercel. Gunakan root yang berisi package.json dan folder api. Pilih Vite. Pengaturan build sudah ada di vercel.json.
3. Masukkan variabel di Settings → Environment Variables untuk Production. Jadikan kata sandi dan JSON sebagai secret. Jangan beri awalan VITE_.

| Variabel | Isi |
|---|---|
| SPREADSHEET_ID | ID saja |
| GOOGLE_SERVICE_ACCOUNT_JSON | Seluruh isi file JSON asli termasuk kurung kurawal, tanpa tanda kutip tambahan |
| APP_PASSWORD | Kata sandi acak yang kuat untuk masuk aplikasi |
| MASTER_DATE | Tanggal data master, misalnya 2026-12-15 |

4. Deploy atau redeploy setelah konfigurasi berubah. Aktifkan pembatasan akses dan laju permintaan login di hosting jika digunakan lewat internet. Buka URL HTTPS hasil deploy dan pastikan indikator Google Sheets muncul. Verifikasi angka di satu unit. Aplikasi membaca ulang tiap 10 detik saat tab terlihat. Untuk banyak perangkat aktif, perhatikan kuota Google Sheets.
5. Pengujian penyimpanan sebaiknya memakai salinan spreadsheet. Uji input, cek satu baris EOH, ubah satu asumsi dan periksa ASUMSI serta perangkat kedua. Hindari input serentak unit dan tanggal sama. Pemeriksaan duplikasi dan append tidak atomik.

## 5. Perencanaan dan perpindahan data

Pilihan Rencana 5 tahun menampilkan tahun kalender berikutnya hingga lima tahun ke depan. Geser periode dengan tombol panah. Klik unit untuk mengatur tahap, laju dan durasi OH. Draf hanya di browser hingga Simpan asumsi online ditekan. Durasi awal 0 hari. Periksa angka dan riwayat inspeksi aktual sebelum memakai hasil. Tahap yang sudah dilewati dianggap selesai kecuali C/Major/OM. Dua proyeksi EOH dan NOS dihitung terpisah. Tanggal lebih awal menentukan jadwal. Setelah major kedua proyeksi mulai lagi dari nol.

Saat GT yang melewati limit Major dipilih, panel Asumsi meminta konfirmasi apakah OH sudah terlaksana. Jika belum, pilih tanggal OH yang dijadwalkan ulang lalu tekan Simpan; seluruh proyeksi OH berikutnya pada GT itu mengikuti tanggal tersebut dan durasi OH.

Klik GT untuk menyimpan proyeksinya satu per satu ke tab `MONITORING_OH`. Pada proyeksi tersimpan, ubah tanggal lalu simpan untuk menggeser proyeksi aktif berikutnya pada GT yang sama; status Selesai/Batal tidak ikut digeser. Status dan keterangan pekerjaan dapat diperbarui di panel tersebut. Pekerjaan susulan dicatat terpisah dan tidak menggeser jadwal proyeksi.

Paket Vercel ini berdiri sendiri. Data dan asumsi dari situs privat sebelumnya tidak dipindahkan otomatis. Ekspor Riwayat dari web lama, periksa separator titik koma, lalu salin data yang belum ada ke EOH. Masukkan kembali asumsi yang diperlukan. Jangan memakai dua sumber data berbeda untuk pencatatan yang sama.
