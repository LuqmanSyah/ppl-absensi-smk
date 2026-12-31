// Potongan validasi yang dipakai banyak form dan parameter alamat.
import { z } from "zod";

/**
 * Karakter yang tidak terlihat di layar: karakter kendali selain tab dan baris baru (termasuk null, yang
 * ditolak PostgreSQL dan membuat halaman error 500), karakter format seperti zero-width space, dan huruf
 * "kosong" yang biasa dipakai untuk membuat nama atau alasan yang tampak kosong.
 */
const INVISIBLE = /(?![\t\n\r])[\p{Cc}\p{Cf}ᅟᅠ⠀ㅤﾠ]/gu;

/** Membuang karakter tak terlihat. Dipakai sebelum `.trim()`, sehingga alasan berisi zero-width saja dianggap kosong. */
export function removeInvisible(value: string) {
  return value.replace(INVISIBLE, "");
}

/**
 * Tanggal "YYYY-MM-DD" yang benar-benar ada, misalnya bukan 2026-02-30 atau 2026-13-01. `Date.parse` saja
 * tidak cukup, karena menerima 30 Februari (menjadi 2 Maret) yang kemudian ditolak PostgreSQL.
 */
export function isDateString(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const year = Number(value.slice(0, 4));
  if (year < 1900 || year > 2999) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

/** Isian tanggal wajib dari `<input type="date">`. */
export const dateField = (label: string) =>
  z
    .string({ error: `${label} wajib diisi.` })
    .regex(/^\d{4}-\d{2}-\d{2}$/, `${label} wajib diisi.`)
    .refine(isDateString, `${label} tidak valid.`);
