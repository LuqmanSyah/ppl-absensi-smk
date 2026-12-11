// Penyimpanan izin, sakit, dan dispensasi milik satu siswa dibuat bergiliran (PU-19 no. 4).
//
// Aturan EXCLUDE `leave_requests_no_overlap` sudah menolak pengajuan yang bertumpang tindih. Namun jika tiga kiriman
// atau lebih tiba bersamaan, transaksi-transaksinya saling menunggu, lalu PostgreSQL membatalkan sebagian dengan
// "deadlock detected" (halaman error 500), bukan pelanggaran EXCLUDE yang bisa diberi pesan. Dengan kunci ini,
// kiriman berikutnya baru menyimpan setelah kiriman sebelumnya selesai, lalu ditolak EXCLUDE dengan kode 23P01.
import { sql } from "drizzle-orm";
import type { Tx } from "./db.js";

/** Angka pembeda kunci izin dari kunci lain (advisory lock memakai pasangan angka). */
const LEAVE_LOCK = 4_160_019;

/** Dipanggil di awal transaksi yang menyimpan pengajuan. Urutan id dibuat tetap supaya dua transaksi tidak saling kunci. */
export async function lockStudentLeaves(tx: Tx, studentIds: number[]) {
  for (const id of [...new Set(studentIds)].sort((a, b) => a - b)) {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(${LEAVE_LOCK}, ${id})`);
  }
}
