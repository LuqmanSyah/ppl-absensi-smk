// Kode kejadian (request ID) untuk satu permintaan. Kode yang sama ditulis di log, di panel Developer, dan di halaman
// error yang dilihat pengguna, jadi satu laporan "saya dapat error" bisa dicari sampai ke baris log-nya.
//
// AsyncLocalStorage menyimpan kodenya selama permintaan diproses, termasuk setelah `await`. Dengan begitu logger bisa
// menambahkan kode ini sendiri tanpa harus dikirim lewat parameter fungsi. Tidak memakai `$app/server`, karena
// logger.ts juga dipakai skrip di scripts/.
import { AsyncLocalStorage } from "node:async_hooks";
import { randomBytes } from "node:crypto";

export const requestContext = new AsyncLocalStorage<{ requestId: string }>();

/** Kode acak 8 huruf/angka, cukup pendek untuk dibacakan pengguna lewat telepon. */
export const newRequestId = () => randomBytes(4).toString("hex");
