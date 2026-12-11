-- Izin, sakit, dan dispensasi milik satu siswa yang masih menunggu atau sudah disetujui tidak boleh bertumpang
-- tindih tanggalnya. Server sudah memeriksanya sebelum menyimpan, tetapi pemeriksaan itu bisa kalah oleh
-- dua kiriman yang tiba bersamaan (dua tab, atau HP yang mengirim ulang). Aturan di database ini menolak
-- kiriman kedua dengan kode 23P01. Pengajuan yang ditolak tidak ikut diperiksa.
--
-- Migrasi ini gagal jika database sudah berisi pengajuan dobel. Cari dengan:
--   SELECT a.id, b.id FROM leave_requests a JOIN leave_requests b ON a.student_id = b.student_id AND a.id < b.id
--   WHERE a.status IN ('PENDING','APPROVED') AND b.status IN ('PENDING','APPROVED')
--     AND a.date_from <= b.date_to AND b.date_from <= a.date_to;
-- lalu tolak salah satunya dari halaman konfirmasi izin sebelum menjalankan migrasi lagi.
ALTER TABLE "leave_requests" ADD CONSTRAINT "leave_requests_no_overlap"
  EXCLUDE USING gist ("student_id" WITH =, daterange("date_from", "date_to", '[]') WITH &&)
  WHERE ("status" IN ('PENDING', 'APPROVED'));
