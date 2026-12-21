---
name: hersa-design-system
description: Implementasikan tampilan Hersa Dashboard, sidebar responsif dan sakelar tema terang/gelap yang tersimpan saat membuat, merapikan, mengaudit, atau menyamakan UI/UX dashboard engineering (WLC, RJPU, EOH), toko online seperti Bensco, serta aplikasi Flutter Android. Gunakan untuk permintaan tema Hersa, konsistensi lintas aplikasi, Plus Jakarta Sans dari npm, perbaikan font 404 di Vercel, anti-slop, animasi halus, komponen responsif, atau mode gelap dalam proyek Hersa. Lewati untuk tugas backend atau perhitungan murni.
---

# Hersa Design System v2.1

Jaga agar aplikasi terasa satu keluarga melalui tipografi, warna, bentuk kontrol, ikon, dan umpan balik. Sesuaikan tata letak dengan pekerjaan pengguna. Ikuti permintaan eksplisit dan batas merek tiap proyek.

## Hasil yang harus terlihat

Untuk permintaan “terapkan Hersa”, “samakan seperti dashboard HTML” atau “redesign”, kerjakan implementasi pada layar yang benar-benar dipakai. Jika hanya diminta memperbaiki font, bug atau satu komponen, batasi pekerjaan pada permintaan itu. Hormati permintaan audit tanpa perubahan.

- Temukan rute aktif, komponen yang dirender, stylesheet terakhir yang dimuat, layout bersama, menu mobile dan portal dialog. Ambil tampilan awal bila bisa. Petakan setiap bagian lama ke komponen sasaran. Pilih acuan berikut sesuai layar dan buka pada ukuran yang sama. Baca jalur relatif dari folder SKILL.md. Bila pratinjau tidak dapat dibuka, periksa HTML dan CSS acuan.

  - Dashboard engineering web — gunakan `references/Hersa_Dashboard.html` untuk sidebar, KPI, grafik, tabel, dan tema.
  - Toko online web — buka `references/Hersa_UI.html`, pilih tab **Toko online**. Bandingkan header, pencarian, kategori, kartu produk, favorit dan keranjang pada desktop serta ponsel.
  - Flutter Android — buka `references/Hersa_UI.html`, pilih tab **Android**. Gunakan tata letak ponsel, navigasi bawah dan pola interaksi sebagai acuan visual. Implementasikan dengan widget Flutter dan Material 3, tanpa membungkus HTML dalam WebView. Untuk dashboard Android, gabungkan hierarki data dari acuan dashboard dengan pola navigasi Android.
  - Bandingkan mode terang dan gelap di setiap acuan. Jangan salin pemilih tab demo, data simulasi atau bingkai ponsel ke aplikasi. Utamakan ketentuan persistensi tema dan aksesibilitas di bawah.
- Edit markup, susunan grid, gaya dan handler pada aplikasi pengguna. Hubungkan komponen baru ke entry point dan rute aktif. Jangan berhenti setelah memasang font, membuat file CSS, menambahkan variabel atau membuat halaman demo terpisah.
- Pada implementasi tema penuh, sediakan tombol tema yang langsung dapat ditemukan, dua palet lengkap, perubahan seketika dan penyimpanan pilihan. Buat mekanisme ini jika belum ada. Periksa tampilan yang benar-benar dirender pada kedua mode.
- Jangan mengganti data pengguna dengan simulasi dari acuan. Gunakan fitur serta metrik yang ada. Jika data tidak mendukung suatu visual, jelaskan adaptasinya dan gunakan komponen setara yang berguna. Jangan menambah tombol mati.
- Bila hanya tersedia file instruksi tanpa source aplikasi, jelaskan bahwa implementasi proyek belum dilakukan. Jangan mengklaim perubahan UI dari pembaruan instruksi saja.

## Mulai dari proyek yang ada

1. Baca panduan proyek dan periksa entry point, tema, komponen bersama, dependensi, rute, serta layar yang diminta. Cari hersa.css, hersa_theme.dart, konfigurasi font dan contoh layar yang disetujui bila tersedia. Jangan menganggap berkas tersebut sudah terpasang.
2. Tentukan tindakan utama layar dan catat perilaku yang harus tetap bekerja. Untuk audit saja, laporkan temuan beserta lokasi dan perbaikan yang disarankan. Untuk implementasi, ubah kode dalam lingkup yang diminta.
3. Gunakan ulang komponen dan mekanisme tema proyek. Jika hanya satu halaman yang diminta, batasi CSS pada halaman itu atau gunakan varian komponen agar halaman lain tetap stabil. Untuk seluruh aplikasi, rapikan tema dan komponen bersama lebih dahulu.
4. Pertahankan nama, logo, bahasa, dan identitas organisasi. Gunakan monogram H hanya pada produk bermerek Hersa atau bila diminta. Jangan menambah nama pengembang, watermark, maupun menu demo ke produk pengguna.
5. Pertahankan API, Google Sheets, autentikasi, hak akses, penyimpanan, rumus, pembulatan, satuan, stok, harga, dan alur transaksi. Pertahankan framework. Tambahkan Fontsource untuk web sesuai langkah berikut dan hindari dependensi lain yang tidak diperlukan.

## Standar visual

Saat diminta menyamakan tampilan, petakan token lama ke nilai acuan di bawah. Pertahankan pengecualian merek yang diminta. Definisikan nilai sekali di lapisan tema. Gunakan nama semantik di komponen.

| Peran | CSS | Terang | Gelap |
|---|---|---|---|
| Latar halaman | --bg | #F6F8FC | #0C1321 |
| Permukaan | --surface | #FFFFFF | #141E30 |
| Teks utama | --ink | #111D35 | #EFF5FF |
| Teks pendukung | --muted | #607089 | #A4B4CC |
| Garis pemisah | --line | #E4E9F1 | #2A374C |
| Tautan, fokus, harga | --blue | #215FF2 | #72AAFF |
| Latar pilihan aktif | --soft | #EBF2FF | #20375D |

- Tombol utama memakai #215FF2 dan teks putih pada kedua tema. Gunakan #144DD2 saat hover. Bedakan fokus, ditekan, sibuk dan nonaktif. Utamakan satu aksi utama per kelompok.
- Gunakan Plus Jakarta Sans. Pakai bobot 400–500 untuk isi, 600 untuk kontrol, 700 untuk judul, 700–800 untuk angka utama. Ukuran acuan dalam px web atau sp Flutter adalah 24–28 untuk judul halaman, 16–20 untuk bagian, 14–16 untuk isi, 13–14 untuk tabel dan 12 untuk keterangan. Hormati skala teks perangkat.
- Gunakan ritme jarak 4, 8, 12, 16, 20, 24, 32. Beri ruang halaman 24–32 di desktop dan 16 di ponsel. Radius kartu 16, input dan tombol 10. Tinggi kontrol desktop minimal 40 px. Sediakan area sentuh minimal 48 px CSS atau 48 dp di Android.
- Gunakan ikon garis konsisten, misalnya Lucide di web dan Material Outlined di Flutter. Sertakan nama aksesibel pada tombol ikon. Gunakan teks dan ikon untuk membedakan normal, peringatan, dan gangguan. Pertahankan arti warna alarm yang sudah berlaku.
- Hindari kartu berlapis, gradien dekoratif berulang, bayangan berat, chip di setiap label, emoji pengganti ikon, dan grafik tanpa sumber. Gunakan ruang kosong dan garis tipis untuk memisahkan informasi. Gunakan warna kuat pada promosi toko jika produk tetap menjadi fokus.

## Pilih pola layar

### Dashboard engineering mengikuti Hersa_Dashboard.html

Bangun urutan visual berikut untuk halaman ringkasan. Gunakan layout bersama pada halaman detail dan form, tanpa mengulang semua KPI di tiap rute.

| Bagian | Desktop | Tablet dan ponsel |
|---|---|---|
| Sidebar | Tetap di kiri, lebar 230 px, ringkas 76 px. Logo dan nama produk di atas, menu berkelompok, navigasi aktif biru di atas --soft, tombol tema dan bantuan di bawah. | Pada lebar hingga 960 px, gunakan drawer tertutup saat awal, backdrop, tutup saat memilih rute, Escape atau klik di luar. Kembalikan fokus ke pemicu. |
| Header | Tinggi 68 px, tombol panel dan breadcrumb di kiri, ikon tema serta fitur akun yang tersedia di kanan. | Tinggi 57 px hingga 620 px. Pertahankan tombol menu, judul singkat dan tombol tema tanpa harus membuka drawer. |
| Konten | Maksimum 1620 px, padding 28px 30px. Judul 26/700, waktu pembaruan di bawah, filter dan aksi utama sejajar di kanan. | Padding 19px 13px dan judul 23/700 pada ponsel. Pindahkan filter dan aksi ke baris bawah. |
| KPI | Empat kolom jika ada empat indikator. Ikon garis dalam bidang 33 px berwarna lembut, label, angka 24–34/700, satuan lebih kecil, konteks dan sparkline kanan. | Dua kolom hingga 960 px. Hingga 620 px gunakan angka 22 px dan sparkline di bawah. Satu kolom bila angka terpotong. |
| Analisis | Panel kiri 2,12 bagian dan kanan 1 bagian minimal 295 px. Tinggi plot sekitar 229 px. | Satu kolom hingga 960 px. Plot 200 px di ponsel, label waktu disederhanakan. |
| Tabel | Kartu lebar penuh, judul dan jumlah di kiri, pencarian plus filter di kanan. Kepala tabel --bg, garis antarbaris, angka rata kanan, detail via tombol. | Toolbar membungkus. Batasi scroll horizontal pada wadah tabel, pertahankan akses ke kolom identitas dan detail. |

- Gunakan tombol menu yang mengubah lebar sidebar dan margin konten secara bersamaan. Tampilkan tooltip untuk ikon saat ringkas. Tandai rute aktif dengan aria-current dan status buka dengan aria-expanded. Pisahkan state ringkas desktop dari drawer. Gunakan inert atau mekanisme dialog agar drawer tersembunyi tidak menerima fokus. Hitung ulang ukuran grafik saat panel berubah.
- Hubungkan grafik tren ke riwayat aktual, garis biru #336FFC, area transparan 23% ke 1%, pembanding putus-putus #9BADC9 jika tersedia. Gunakan legenda, satuan dan tooltip yang dapat diakses. Tampilkan pilihan 24 jam, 7 hari dan 30 hari hanya jika data mendukungnya. Sinkronkan label sumbu dengan periode.
- Gunakan donat diameter sekitar 159 px, lubang 76%, total di pusat dan daftar kategori beserta jumlah serta persentase. Pada status unit acuan gunakan #2966F5 untuk operasi, #15B99B untuk siaga, #F6A631 untuk pemeliharaan. Jaga makna alarm lokal. Klik kategori untuk menyaring daftar jika didukung, sediakan reset. Jika tidak ada komposisi bermakna, isi panel dengan ringkasan relevan.
- WLC dapat memakai indikator biaya dan tren tahunan yang benar-benar dihitung aplikasi. Jangan mengganti nilai biaya dengan MW atau memaksakan periode harian. Pertahankan aksi edit, simpan, filter, pengurutan dan ekspor sesuai kewenangan.


- Susun judul, waktu pembaruan, filter, KPI yang relevan, tren dan tabel detail sesuai prioritas. Untuk desktop, gunakan sidebar sekitar 230 px yang bisa diciutkan bila navigasinya banyak. Ubah menjadi drawer di layar sempit.
- Ratakan angka ke kanan, gunakan tabular figures dan tampilkan satuan, misalnya MW, MWh, EOH atau Rp. Bedakan nol, data kosong dan data kedaluwarsa. Tampilkan periode pembanding secara eksplisit.
- Pertahankan cakupan filter. Contoh pada EOH, tanggal setiap blok tetap independen dan dibatasi oleh data terbaru blok terkait. Pada WLC, bandingkan hasil perhitungan untuk input yang sama sebelum dan sesudah perubahan.
- Sediakan alternatif sentuh dan keyboard untuk tooltip. Biarkan tabel lebar bergulir di kontainernya sendiri. Jaga identitas unit dan aksi penting tetap mudah ditemukan.

### Toko online

- Gunakan header merek, pencarian, sakelar matahari/bulan yang terlihat, favorit dan keranjang bila tersedia. Pakai kontainer maksimum 1220 px, jarak produk 17 px desktop dan 10 px ponsel. Gunakan banner promosi hanya bila ada konten nyata. Terapkan tema juga pada detail, varian, drawer keranjang dan checkout. Pertahankan warna asli foto produk.

- Prioritaskan pencarian, kategori, foto produk, nama, harga, ketersediaan dan keranjang. Gunakan rasio foto konsisten. Mulai dengan 2 kolom di ponsel dan 4 di desktop. Kurangi kolom jika judul atau harga terpotong.
- Tampilkan detail varian, jumlah, subtotal dan biaya sebelum konfirmasi jika alurnya tersedia. Pertahankan isi keranjang saat berpindah halaman. Cegah submit ganda dan tampilkan kesalahan yang bisa ditindaklanjuti.
- Tampilkan hanya fitur yang didukung. Jika katalog hanya untuk melihat barang, pertahankan pemesanan lewat saluran yang berlaku. Jangan menambahkan checkout atau penukaran voucher fiktif.

### Flutter Android

- Tambahkan IconButton matahari/bulan di AppBar yang terhubung ke state di atas MaterialApp. Sediakan theme, darkTheme dan themeMode. Gunakan ThemeMode.system saat belum ada preferensi. Saat diketuk, tentukan kebalikan dari brightness yang sedang tampil, ubah state dan simpan pilihan memakai penyimpanan proyek. Pulihkan saat aplikasi dimulai tanpa mengganti navigator key atau mereset state. Uji restart aplikasi. Terapkan tema juga ke bottom sheet, dialog, grafik, keyboard dan navigasi.

- Terapkan pola dashboard atau toko sesuai fungsi layar. Gunakan SafeArea, LayoutBuilder dan ruang untuk keyboard. Pilih NavigationBar untuk 3–5 tujuan utama yang setara. Pertahankan perilaku tombol kembali, posisi gulir dan state tab.
- Gunakan Material 3 dan Theme.of(context). Petakan warna melalui ColorScheme, teks melalui TextTheme, serta bentuk melalui tema komponen. Gunakan HersaTheme.light dan HersaTheme.dark jika tersedia. Hormati pilihan pengguna dan ThemeMode.system.
- Periksa deklarasi PlusJakartaSans di pubspec.yaml dan kecocokan file bobot 400–800. Gabungkan konfigurasi tanpa menduplikasi bagian flutter atau fonts. Jangan mereferensikan aset yang hilang.

## Implementasi web

### Tema terang dan gelap yang dapat diganti

Gunakan satu sumber status untuk seluruh aplikasi. Jika sudah ada provider, hubungkan tombol ke provider dan petakan selector yang dipakai. Jika belum ada, gunakan pola di bawah. Default kunjungan pertama mengikuti sistem, gunakan terang jika tidak tersedia. Pilihan eksplisit pengguna menang dan bertahan setelah refresh. Tombol bulan menawarkan Mode gelap saat terang, tombol matahari menawarkan Mode terang saat gelap. Sinkronkan semua tombol dan nama aksesibelnya, termasuk sidebar ringkas dan header mobile.

Contoh mandiri untuk web tanpa pengelola tema. Jalankan blok pertama di head sebelum render agar tidak ada kilatan tema. Gunakan mekanisme bootstrap yang diizinkan framework dan CSP. Pada SSR jangan mengakses window di server. Pada React pasang handler lewat state atau provider, bersihkan listener saat unmount dan jangan menggabungkan dua pengendali.

```js
(() => {
  let mode;
  try { mode = localStorage.getItem('hersa.theme'); } catch {}
  const dark = mode === 'dark' ||
    (mode !== 'light' && !!window.matchMedia?.('(prefers-color-scheme: dark)').matches);
  document.documentElement.classList.toggle('dark', dark);
})();
```

Pasang tombol berikut di header. Gunakan ikon garis bulan dan matahari sesuai pustaka proyek. Tampilkan label lengkap di footer sidebar, gunakan label tersembunyi yang aksesibel jika ruang sempit.

```html
<button type="button" data-hersa-theme>
  <span class="h-light-only">☾ Mode gelap</span>
  <span class="h-dark-only">☀ Mode terang</span>
</button>
```

Contoh pengendali untuk HTML biasa, daftarkan sekali. Tombol menggunakan nama aksi dinamis. Saat penyimpanan diblokir, pergantian tetap berfungsi selama sesi halaman.

```js
document.addEventListener('click', event => {
  if (!event.target.closest?.('[data-hersa-theme]')) return;
  const dark = document.documentElement.classList.toggle('dark');
  try { localStorage.setItem('hersa.theme', dark ? 'dark' : 'light'); } catch {}
});
```

### CSS dasar yang terhubung ke komponen

Gunakan contoh sebagai titik awal untuk implementasi tema penuh. Terapkan kelas ke markup aktual atau petakan ke komponen setara. Contoh memakai html.dark. Jika memakai kit lama dengan body.dark, migrasikan deklarasi variabel di body ke :root dan body.dark ke :root.dark, atau sesuaikan seluruh pola ke satu selector aktif. Jangan biarkan variabel di body menutupi nilai gelap dari html. Selaraskan varian dark Tailwind dengan pemicu manual menurut versi yang terpasang.

```css
:root {
  color-scheme: light;
  --bg:#f6f8fc; --surface:#fff; --ink:#111d35; --muted:#607089;
  --line:#e4e9f1; --blue:#215ff2; --soft:#ebf2ff; --nav:230px;
  --hersa-font:"Plus Jakarta Sans Variable",system-ui,sans-serif;
}
:root.dark {
  color-scheme: dark;
  --bg:#0c1321; --surface:#141e30; --ink:#eff5ff; --muted:#a4b4cc;
  --line:#2a374c; --blue:#72aaff; --soft:#20375d;
}
:root:not(.dark) .h-dark-only, :root.dark .h-light-only {display:none}
*, *::before, *::after {box-sizing:border-box}
body {margin:0; background:var(--bg); color:var(--ink); font-family:var(--hersa-font)}
button,input,select,textarea {font-family:inherit;color:inherit}
.h-rail,.h-top,.h-card,.h-dialog,.h-field,[data-hersa-theme] {
  background:var(--surface);color:var(--ink);border:1px solid var(--line);
}
.h-rail {position:fixed;inset:0 auto 0 0;width:var(--nav);z-index:20;overflow:auto;
  display:flex;flex-direction:column;border-width:0 1px 0 0;transition:width .2s,transform .2s}
.h-main {margin-left:var(--nav);min-width:0;transition:margin-left .2s}
.h-top,.h-toolbar {display:flex;align-items:center;justify-content:space-between;gap:12px}
.h-top {min-height:68px;padding:0 24px;border-width:0 0 1px}
.h-toolbar {flex-wrap:wrap}
.h-page {max-width:1620px;padding:28px 30px;margin:auto}
.h-card,.h-dialog {min-width:0;border-radius:16px;padding:21px;box-shadow:0 2px 4px #15255304}
.h-kpis,.h-charts {display:grid;gap:18px;margin:18px 0}
.h-kpis {grid-template-columns:repeat(4,minmax(0,1fr))}
.h-charts {grid-template-columns:minmax(0,2.12fr) minmax(295px,1fr)}
.h-value {font-size:clamp(24px,2.1vw,34px);font-weight:700;letter-spacing:-.03em}
.h-value,.h-table {font-variant-numeric:tabular-nums}
.h-muted,.h-table th {color:var(--muted)}
.h-field,.h-button,[data-hersa-theme] {min-height:40px;border-radius:10px;padding:0 13px}
.h-button,[data-hersa-theme] {cursor:pointer;font-weight:600}
.h-button {background:#215ff2;color:white;border:0}
.h-button:hover {background:#144dd2}
.h-rail [aria-current="page"],[data-hersa-theme]:hover {color:var(--blue);background:var(--soft)}
.h-scroll {overflow-x:auto;max-width:100%}
.h-table {width:100%;border-collapse:collapse;text-align:left}
.h-table th {background:var(--bg)}
.h-table td,.h-table th {padding:14px 21px;border-top:1px solid var(--line)}
.h-table tbody tr:hover {background:var(--soft)}
:focus-visible {outline:2px solid var(--blue);outline-offset:3px}
@media(min-width:961px){
  .h-shell.is-compact {--nav:76px}
  .is-compact .h-nav-label {display:none}
}
@media(max-width:1180px){.h-page{padding:22px 18px}.h-kpis{gap:12px}}
@media(max-width:960px){
  .h-main {margin-left:0}
  .h-rail {transform:translateX(-100%);visibility:hidden}
  .is-open .h-rail {transform:none;visibility:visible}
  .h-kpis {grid-template-columns:repeat(2,minmax(0,1fr))}
  .h-charts {grid-template-columns:minmax(0,1fr)}
}
@media(max-width:620px){
  .h-page {padding:19px 13px}
  .h-top {min-height:57px;padding:0 12px}
  .h-card {padding:15px}
  .h-kpis,.h-charts {gap:10px;margin:14px 0}
  .h-value {font-size:22px}
}
@media(max-width:359px){.h-kpis{grid-template-columns:minmax(0,1fr)}}
@media(pointer:coarse){.h-button,.h-field,[data-hersa-theme]{min-height:48px}}
@media(prefers-reduced-motion:reduce){.h-main,.h-rail{transition:none}}
```

- Susun .h-shell berisi .h-rail dan .h-main. Di dalam .h-main letakkan .h-top lalu .h-page berisi .h-toolbar, .h-kpis, .h-charts dan tabel .h-scroll. Gunakan state untuk menukar is-compact pada desktop atau is-open pada mobile. Tambahkan backdrop dan handler keyboard. CSS saja tidak menjalankan kontrol.
- Telusuri warna yang masih terkunci oleh bg-white, text-black, inline style, !important, CSS Modules, SVG, portal atau komponen pihak ketiga. Perbaiki sumber konflik. Jangan memaksa filter invert atau menimpa seluruh elemen dengan !important.
- Petakan warna grid, label sumbu, legenda, tooltip dan crosshair ke token. Untuk canvas, baca getComputedStyle setelah tema berubah lalu perbarui konfigurasi dan redraw tanpa mengambil ulang data. Pastikan menu dropdown, popover, toast, skeleton, tabel sticky, modal, input tanggal dan kondisi nonaktif ikut berubah. Jangan reset filter, scroll, isian, halaman tabel atau keranjang saat tema diganti.


### Plus Jakarta Sans otomatis melalui npm

Saat mengimplementasikan UI web Hersa pada proyek baru atau lama, langsung pasang dan integrasikan font berikut tanpa menunggu permintaan terpisah. Untuk audit saja, periksa dan laporkan. Untuk Flutter Android, tetap ikuti bagian Flutter di atas.

1. Temukan package.json aplikasi yang dibangun dan lockfile aktif. Pasang sebagai dependensi langsung di workspace aplikasi dengan `npm install @fontsource-variable/plus-jakarta-sans` atau perintah setara pnpm, Yarn atau Bun. Gunakan versi kompatibel yang sudah terpasang bila tersedia. Sertakan perubahan manifest dan lockfile. Jangan membuat lockfile kedua.
2. Impor sekali di entry global yang diproses bundler, misalnya src/main.jsx atau src/main.tsx pada Vite, sebelum CSS tema. Untuk framework lain, gunakan lokasi impor CSS global yang didukung. Jangan impor ulang di setiap halaman.

```js
import '@fontsource-variable/plus-jakarta-sans';
```

3. Gunakan nama keluarga persis seperti deklarasi paket. Gabungkan aturan berikut ke tema aktif setelah reset CSS. Bila sudah ada token font sans, gunakan token itu sebagai sumber tunggal.

```css
:root { --hersa-font: "Plus Jakarta Sans Variable", system-ui, sans-serif; }
body { font-family: var(--hersa-font); }
button, input, select, textarea { font-family: inherit; }
```

4. Migrasikan referensi lama. Periksa properti font shorthand di hersa.css, terutama body, .h-button dan .h-input. Ganti alias Jakarta dengan var(--hersa-font) sambil menjaga ukuran dan bobot. Selaraskan font-sans Tailwind, tema komponen serta label grafik bila relevan. Pertahankan font ikon dan monospace. Untuk perubahan satu halaman, batasi selector pada pembungkus halaman jika tema global belum boleh berubah.
5. Hapus deklarasi @font-face manual, preload HTML, tautan Google Fonts dan impor ganda khusus Plus Jakarta Sans yang telah digantikan. Cari juga nama berkas lama di template HTML dan daftar cache service worker. Jangan hardcode /fonts/plus-jakarta-sans-latin-wght-normal.woff2, URL deployment, jalur node_modules publik, atau nama aset hasil build. Biarkan bundler mengelola URL dan base path. Jangan menghapus aset yang masih dipakai platform lain.
6. Untuk HTML statis tanpa bundler, gunakan langkah build yang menyalin CSS dan file WOFF2 dari paket npm beserta jalur relatif yang benar. Untuk HTML tunggal offline, sematkan data font dari paket dan sertakan lisensinya. Jika instalasi tidak tersedia, laporkan hambatan dan gunakan fallback sistem sementara tanpa membuat URL fiktif.

### Verifikasi font sebelum menyatakan selesai

- Jalankan build produksi dari workspace yang benar. Periksa CSS keluaran dan pastikan setiap sumber Plus Jakarta Sans mengarah ke aset yang ada atau data URI valid. Pastikan tidak ada preload lama yang masih mengarah ke /fonts/.
- Sajikan hasil build melalui HTTP dengan base path yang sesuai. Muat ulang tanpa cache, uji rute utama dan rute dalam jika ada. Periksa Network untuk memastikan berkas yang diminta berisi WOFF2 valid, tanpa 404, redirect login, atau HTML pengganti berstatus 200. Aset inline tidak memerlukan permintaan jaringan.
- Verifikasi Rendered Fonts atau panggil `await document.fonts.load('700 16px "Plus Jakarta Sans Variable"', 'Muara Tawar 123')` dan pastikan hasilnya berisi FontFace berstatus loaded. Periksa juga teks isi dan tombol. Jika deployment tersedia, ulangi di sana. Bedakan hasil lokal dari hasil deployment dalam laporan.

- Gunakan elemen semantik, label input yang terlihat, urutan Tab yang logis, fokus jelas, Escape untuk dialog dan pengembalian fokus ke pemicu. Periksa kontras teks biasa minimal 4,5 banding 1 dan kontrol penting 3 banding 1.

## Interaksi dan verifikasi

- Gunakan transisi 160–240 ms untuk perubahan kecil dan 200–300 ms untuk drawer. Utamakan opacity dan transform. Hormati prefers-reduced-motion serta MediaQuery.disableAnimationsOf(context) jika tersedia. Hindari animasi berulang dan penundaan akses data.
- Tangani pemuatan, kosong, hasil pencarian nihil, gagal, coba lagi, berhasil, serta status nonaktif sesuai konteks. Pertahankan input ketika proses gagal. Gunakan bahasa aplikasi, misalnya “Simpan perubahan” atau “Coba lagi”.
- Uji tema terang dan gelap. Periksa lebar sekitar 360, 390, 768 dan 1366 px sesuai platform, teks panjang, angka besar, pembesaran teks serta keyboard terbuka. Pastikan tidak ada overflow halaman, kontrol tertutup, atau aksi yang hanya tersedia saat hover.
- Jalankan perintah build, lint dan tes yang tersedia pada proyek. Untuk Flutter, jalankan flutter analyze dan flutter test bila tersedia. Coba alur utama dengan data uji tanpa transaksi nyata. Tandai data simulasi pada prototipe.
- Laporkan berkas yang berubah, perilaku yang telah diperiksa dan hal yang belum diuji. Bedakan pratinjau HTML dari pengujian Flutter di emulator atau perangkat.

## Kriteria selesai untuk redesign

1. Bandingkan hasil sebelum dan setelah pada rute yang sama. Periksa perubahan nyata pada hierarki, navigasi, jarak, kartu, tabel atau katalog. Jika layar tampak sama padahal belum memenuhi acuan, telusuri import, selector, urutan CSS, route, cache dan elemen yang tertimpa. Perbaiki lalu uji lagi.
2. Uji layar 1366 px dan 390 px. Buka menu, ubah satu filter atau masukkan teks, klik tombol tema, pastikan nama aksi berubah dan input tetap utuh. Ukur warna hasil render dengan getComputedStyle. Acuan gelap untuk body adalah rgb(12, 19, 33) dan kartu rgb(20, 30, 48). Periksa bahwa teks serta grafik masih terbaca.
3. Muat ulang dan pindah rute. Verifikasi pilihan tetap gelap. Kembalikan ke terang dan periksa body rgb(246, 248, 252) serta kartu putih. Uji ikon setelah sidebar diciutkan dan setelah drawer dibuka atau ditutup. Periksa console dan overflow.
4. Bila browser tersedia, inspeksi visual desktop dan mobile dalam kedua tema. Gunakan data uji aman. Laporkan hasil uji singkat per fitur, termasuk bagian yang belum dapat diuji. Build yang berhasil saja belum membuktikan tema berfungsi.
