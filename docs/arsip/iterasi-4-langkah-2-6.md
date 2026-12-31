# Arsip: Iterasi 4 Langkah 2 sampai 6 (I4-13 sampai I4-22)

> **Arsip.** Pada 11 Desember 2026 lingkup proyek dibekukan supaya tim fokus ke persiapan demo (D-21 di `../3-keputusan.md`).
>
> - **Selesai:** I4-16 (lampiran surat), I4-21 (QR berganti setiap 30 detik), dan I4-22 (dispensasi hanya dari wali kelas dan Admin TU). Bagian kecil yang belum dibuat dari ketiganya ditulis di baris **Belum** masing-masing.
> - **Ditunda:** I4-13, I4-14, I4-15, I4-17, I4-18, I4-19, dan I4-20. Belum dikerjakan sama sekali. Rincian di bawah adalah rancangannya, dipakai lagi jika suatu saat dilanjutkan. Daftarnya ada di `../2-pekerjaan.md` bagian "Ditunda".


## 1. Cara Kerja (Jika Dilanjutkan)

**Cara kerja.** Setiap langkah dikerjakan di branch sendiri, dibuat dari `main`. Setiap langkah yang mengubah database membawa migrasi, dan migrasinya diumumkan ke tim.

**Setelah mengambil (pull) perubahan yang membawa migrasi besar**, setiap anggota tim menjalankan:

```bash
npm install
npm run db:reset   # menghapus data lokal, lalu menjalankan semua migrasi dan mengisi data contoh
```

Untuk migrasi kecil, cukup `npm run db:migrate`. Cara membuat migrasi baru ada di `README.md` bagian "Mengubah Struktur Database".

**Aturan untuk semua pengaturan di halaman Aturan sekolah:**
- Setiap isian menjelaskan artinya dengan contoh nyata, misalnya "Sesi dibuka 07.00 → tepat waktu sampai 07.05".
- Setiap perubahan dicatat di audit log, lengkap dengan nilai lama dan nilai baru.
- Perubahan hanya berlaku ke depan. Status yang sudah tercatat, misalnya Terlambat, tidak dihitung ulang. Kalimat ini ditulis di layar.

## 2. Langkah 2: Aturan Sekolah

### I4-13 Halaman Aturan sekolah (S)

- Halaman Pengaturan mendapat bagian **Aturan sekolah**, berisi:
  - batas terlambat dalam menit (sekarang masih di file environment `LATE_AFTER_MINUTES`);
  - batas menyusulkan izin dalam hari (sekarang masih tertulis di kode, `LEAVE_MAX_BACKDATE_DAYS`);
  - batas "siswa perlu perhatian", yang sudah ada.
- `LATE_AFTER_MINUTES` hanya dipakai sebagai nilai awal, sebelum Admin pernah menyimpan pengaturan.
- Saat angka diubah, contoh di bawah isian ikut berubah, misalnya "Sesi dibuka 07.00 → tepat waktu sampai 07.05".
- Pengaturan lain di `../3-keputusan.md` bagian 2 ditambahkan ke bagian yang sama oleh tiket fiturnya masing-masing.

## 3. Langkah 3: Rekap Rapor

### I4-14 Rekap rapor per semester (M)

- Rekap per kelas per semester dengan kolom:
  - NISN, NIS, Nama, Hari sekolah;
  - Hadir, Sakit, Izin, dan Tanpa Keterangan, dalam hari;
  - Kehadiran %.
- Nama kolom sama dengan e-Rapor. Contohnya "Tanpa Keterangan", bukan "Alpa".
- Cara mengubah hitungan per pelajaran menjadi hitungan per hari ada di `../4-riset-sekolah.md` bagian 5.3. Pertanyaan sekolah nomor 5 sampai 7 (`../3-keputusan.md` bagian 2) menjadi pengaturan.
- **Tempat dan unduhan:**
  - Wali kelas membukanya di Kelas Saya, Admin di Laporan.
  - Tombol **Salin tabel** (siap ditempel ke Excel atau e-Rapor) dan **Unduh Excel**.
- **Mengecek angka:** angka bisa diklik untuk melihat daftar tanggalnya. Dengan begitu wali kelas bisa mencocokkan dengan buku atau WhatsApp sebelum mengisi rapor.
- Jika minimal kehadiran diisi, siswa di bawah batas ditandai dengan teks, bukan hanya warna.

### I4-15 Kunci rekap semester (S)

- Tabel baru `semester_attendance_summaries` (DB-03), dengan migrasi kecil.
- Wali kelas atau Admin mengunci rekap kelas setelah melihat pratinjaunya. Setelah dikunci, rapor memakai angka yang tersimpan.
- **Setelah rekap dikunci:**
  - Izin atau absen manual yang mengubah tanggal di semester itu hanya bisa dilakukan Admin.
  - Jika angka terkini berbeda dari angka yang dikunci, halaman rekap memberi tahu, beserta tombol **Buka kunci** untuk Admin.

## 4. Langkah 4: Alur Izin

### I4-16 Lampiran surat izin dan surat dokter (S)

Melanjutkan PU-16. **Selesai**, digabung ke `main` lewat PR #22. Tempat menyimpan file sudah diputuskan di D-05: folder di server.

- **Isian lampiran selalu tampil** di form izin dan sakit sejak awal, dengan label "(opsional)". Untuk izin, lampirannya surat dari orang tua. Untuk sakit, lampirannya surat dokter.
- **Wajib untuk sakit 5 hari sekolah atau lebih** (keputusan 3 Desember 2026). Angka 5 diatur Admin di halaman Pengaturan, bagian "Lampiran surat izin dan surat dokter" (pindah ke Aturan sekolah jika I4-13 sudah dibuat). Jika sekolah masuk 6 hari seminggu, Admin mengubahnya menjadi 6.
  - **Hari sekolah** dihitung dengan aturan yang sama dengan rekap rapor (`isSchoolDay` di `src/lib/attendance/report-rules.ts`): hari yang ada jadwal untuk kelas siswa, dikurangi hari libur di kalender sekolah. Sabtu, Minggu, dan tanggal merah tidak dihitung.
  - **Sakit yang diperpanjang ikut dihitung**, asalkan bersambung, yaitu pengajuan baru dimulai pada hari sekolah berikutnya setelah pengajuan lama selesai.
  - Contoh:

    | Sakit | Hari sekolah | Surat dokter |
    |---|---|---|
    | Senin sampai Jumat | 5 | Wajib |
    | Rabu sampai Selasa minggu depan | 5 | Wajib |
    | Senin sampai Kamis | 4 | Opsional |
    | Senin sampai Rabu, lalu diperpanjang Kamis sampai Jumat | 3 + 2 = 5 | Wajib untuk pengajuan kedua |
    | Jumat, lalu diperpanjang Senin | Bersambung | Dihitung bersama |

  - Teks bantuan di bawah isian: "Wajib jika sakit 5 hari sekolah atau lebih, misalnya Senin sampai Jumat. Sabtu, Minggu, dan hari libur tidak dihitung."
  - Jika wajib tetapi kosong, form menolak dengan pesan "Sakit 5 hari sekolah atau lebih wajib melampirkan surat dokter."
  - Pemeriksaan ini dilakukan di server, bukan hanya di form.
- **Lampiran bisa disusulkan.** Selama pengajuan belum dikonfirmasi, siswa bisa menambah atau mengganti lampiran lewat tombol **Tambah lampiran** atau **Ganti lampiran** di daftar pengajuannya, karena surat dokter sering baru didapat belakangan (`../4-riset-sekolah.md` bagian 2.3). Orang tua menyusul setelah I4-18.
- **Saat melampirkan:**
  - Foto bisa diambil langsung dari kamera HP atau dipilih dari galeri.
  - Gambar dikecilkan di HP sebelum diunggah (sisi terpanjang 1600 piksel), supaya hemat kuota. Ada pratinjau dan tombol **Hapus pilihan** sebelum dikirim.
  - Jenis file JPG, PNG, atau PDF, maksimal 2 MB. Server memeriksa isi file, bukan hanya namanya. File yang rusak atau tidak lengkap ditolak.
  - Data tersembunyi di foto dibuang sebelum disimpan: lokasi GPS, jenis HP, komentar, dan sejenisnya, termasuk di foto yang ada di dalam PDF. Arah putar foto tetap disimpan.
  - PDF yang berisi script atau file sisipan ditolak. Surat biasa tidak pernah membutuhkannya. Script yang disembunyikan di balik komentar PDF (`%`) juga ditemukan, karena PDF dibaca dengan cara yang sama seperti pembaca PDF (celah ini ditemukan saat uji coba 10 Desember 2026).
- **Wali kelas** melihat lampiran langsung di halaman konfirmasi izin, bisa diperbesar, tanpa perlu mengunduh. Pengajuan tanpa lampiran tetap bisa dikonfirmasi selama lampirannya tidak wajib.
- **Yang boleh membuka file:** siswa yang bersangkutan, orang tuanya, wali kelasnya (kelas hari ini atau kelas pada tanggal izin), Admin TU, dan Guru BK. Orang lain mendapat "tidak ditemukan". File disajikan lewat `/lampiran/[id]` yang memeriksa hak akses, bukan dari folder `static/`.
- **Penyimpanan (D-05):** folder `uploads/` di server (bisa diganti lewat `UPLOAD_DIR`), dengan nama file acak. Semua akses file lewat `src/lib/server/attachments.ts`, supaya nanti bisa dipindah ke penyimpanan awan tanpa mengubah halaman.
- **Kapan file dihapus:**
  - Lampiran diganti: file lama langsung dihapus.
  - Pengajuan dibatalkan: lampirannya langsung dihapus.
  - **Masa simpan berakhir:** lampiran disimpan sampai akhir semester berikutnya setelah semester tanggal izin (angka 1 semester bisa diubah Admin di Pengaturan). Setelah itu filenya dihapus, tetapi data izinnya tetap ada dengan tulisan "Lampiran sudah dihapus karena masa simpan berakhir.". Jika semester berikutnya belum dibuat Admin, file tetap disimpan.
  - File tanpa data izin (misalnya simpan ke database gagal) ikut dibersihkan.
  - Pembersihan berjalan otomatis sekali sehari dan bisa dijalankan Admin lewat tombol **Bersihkan sekarang** di Pengaturan. Di sana juga tampil jumlah dan ukuran lampiran yang tersimpan.
  - Backup (`scripts/backup-db.sh`) ikut menyimpan folder lampiran. Backup lama masih berisi file yang sudah dihapus sampai backup itu terhapus oleh rotasi.

### I4-17 Lebih dari satu orang tua per siswa (S)

- Tabel `student_guardians` (siswa, orang tua, hubungan: Ayah, Ibu, atau Wali) dan kolom `parents.phone`.
- Migrasi kecil memindahkan isi `students.parent_id` ke tabel baru, lalu menghapus kolom lamanya.
- Form siswa bisa menautkan lebih dari satu orang tua. Form orang tua mendapat isian **Nomor WhatsApp**.

### I4-18 Orang tua bisa mengajukan izin (S)

- Orang tua bisa mengajukan izin atau sakit untuk anaknya, dengan form yang sama dengan form siswa. Jika anaknya lebih dari satu, orang tua memilih anak lebih dulu.
- **Pengaturan "Izin dari siswa perlu dikonfirmasi orang tua"** (awalnya mati, menunggu jawaban sekolah nomor 4):
  - Jika aktif dan siswa punya akun orang tua, izin dari siswa berstatus **Menunggu orang tua** sebelum sampai ke wali kelas.
  - Siswa tanpa akun orang tua tetap langsung ke wali kelas.
- Wali kelas melihat siapa yang mengajukan: siswa atau orang tua, beserta namanya.
- Di laporan, status baru ini dihitung sama dengan "Izin menunggu".

### I4-19 Ringkasan alpa dan terlambat untuk orang tua (S)

- Beranda orang tua menampilkan satu kartu per anak, misalnya "Minggu ini: 1 tanpa keterangan, 2 terlambat", beserta tanggal dan mapelnya. Kejadian terbaru di atas.
- Tampilannya berupa daftar dengan huruf besar, tanpa tabel lebar yang harus digeser.
- Notifikasi WhatsApp otomatis belum termasuk.

### I4-22 Dispensasi hanya dari wali kelas dan Admin TU (S)

Dari hasil uji 3 Desember: guru yang bukan wali kelas siswa bisa membuat dispensasi untuknya. Keputusannya di `../3-keputusan.md` bagian 3.6 (pilihan f).

- **Selesai** (digabung ke `main` lewat PR #21):
  - Server menolak dispensasi dari guru untuk siswa yang hari ini tidak terdaftar di kelas walinya, juga jika kiriman form diubah di browser. Penolakan dicatat di audit log (`DISPENSATION_REJECTED`). Admin TU tetap bisa untuk siswa kelas mana pun.
  - Menu Dispensasi hanya tampil untuk wali kelas. Guru lain yang membuka alamatnya mendapat penjelasan "Dispensasi dibuat oleh wali kelas siswa atau Admin TU".
  - Wali kelas hanya bisa memilih kelas walinya. Jika hanya satu kelas, kelasnya langsung terpilih.
  - Dispensasi lama yang dibuat guru sebelum aturan ini tetap bisa dibatalkan pembuatnya atau Admin TU.
  - Tes E2E: D-01, D-03, D-04, W-04 di `e2e/15-masukan-dosen.spec.ts`, dan PU-15 di `e2e/18-hasil-uji-iterasi-3.spec.ts`.
- **Belum:** isian **Nomor surat** di form dispensasi Admin (kolom baru `leave_requests.letter_number`, ikut migrasi langkah 4). Opsional.
- **Uji ulang:** butir 2.10.3 (`2-admin-tu.txt`) dan 3.3.1 sampai 3.3.5 (`3-guru.txt`).

## 5. Langkah 5: Privasi

### I4-20 Persetujuan orang tua dan masa simpan GPS (S)

Bergantung pada D-10.

- Tabel `guardian_consents` (orang tua, siswa, versi kebijakan, waktu setuju).
- Halaman kebijakan privasi singkat dalam bahasa sehari-hari: data apa yang disimpan, untuk apa, siapa yang bisa melihat, dan berapa lama.
- Orang tua diminta menyetujui saat login pertama, dalam satu layar dengan satu tombol. Kebijakannya bisa dibaca lagi dari menu.
- Admin melihat daftar siswa yang orang tuanya belum menyetujui, dan bisa mencatat persetujuan yang diterima lewat kertas.
- **Masa simpan:**
  - Koordinat GPS dihapus setelah rekap semester dikunci (I4-15), ditambah sejumlah hari. Jumlah harinya diatur di Aturan sekolah.
  - Hasil pemeriksaan lokasi (di dalam radius atau tidak, dan jaraknya) tetap disimpan.

## 6. Langkah 6: Keamanan QR

### I4-21 QR yang berganti setiap 30 detik (S)

Tujuannya agar foto QR yang dikirim lewat WhatsApp tidak bisa dipakai teman yang belum datang. Uji coba 10 Desember 2026 membuktikan celah ini: dengan foto QR dan GPS palsu, siswa bisa absen **Hadir** dari jarak 7,7 km. **Selesai**, digabung ke `main` 10 Desember 2026.

- **QR berganti setiap 30 detik.** QR sebelumnya masih diterima 10 detik, untuk menutupi jeda saat memindai dan mengambil lokasi. Isi QR dibuat server dari kode rahasia sesi, jadi tidak bisa ditebak dari QR sebelumnya (`src/lib/server/attendance/qr-code.ts`).
- **Layar guru:**
  - QR berganti sendiri tepat saat waktunya habis, tanpa memuat ulang halaman. Di bawahnya ada tulisan kecil "QR berganti setiap 30 detik · N detik lagi".
  - Jika QR tidak bisa diperbarui (misalnya internet laptop putus), QR memudar dan muncul "QR belum diperbarui dan tidak bisa dipakai. Periksa koneksi internet perangkat ini."
- **Siswa yang memindai QR lama** melihat pesan "QR Code sudah berganti. Pindai lagi QR yang sedang tampil di layar guru, jangan dari foto." Lokasi yang sudah didapat dipakai lagi saat siswa memindai ulang, jadi tidak perlu menunggu GPS lagi. Penolakan ini dicatat di log audit.
- **Absen selesai:** setelah memindai, tombol **Ya, absen selesai** berlaku 2 menit, walaupun QR di layar sudah berganti. Tombol itu hanya berlaku untuk siswa yang memindai.
- **Kiriman yang gagal karena internet putus** (NFR-04) hanya bisa dikirim ulang selama QR-nya masih berlaku. Setelah itu siswa diminta memindai QR lagi.
- **Tanda "Lokasi perlu dicek" di daftar hadir** (guru dan Admin TU). QR yang berganti tidak menahan siswa yang memalsukan GPS di dalam kelas temannya lewat video call, jadi absen dengan data GPS yang tidak wajar ditandai:
  - akurasi GPS di bawah 1 m (GPS HP yang asli selalu meleset beberapa meter);
  - titik yang tepat di pusat lokasi absen (kurang dari 0,5 m);
  - koordinat yang sama persis dengan siswa lain di sesi yang sama.

  Absen tetap diterima, karena ini hanya dugaan. Guru memastikan siswanya ada di kelas. Koordinat siswa tidak ditampilkan. Aturannya di `locationFlags` (`src/lib/attendance/geo.ts`).
- **Belum:**
  - Mode layar penuh untuk proyektor, dengan ukuran QR mengikuti layar.
  - Guru belum bisa membatalkan absen QR yang ternyata palsu. Sekarang hanya absen manual yang bisa dibatalkan.
