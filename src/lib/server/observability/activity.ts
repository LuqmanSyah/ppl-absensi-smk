// Aturan menampilkan audit log di panel Developer, tanpa database supaya bisa diuji dengan unit test.
import type { JsonValue } from "../schema.js";

/** Kelompok di pilihan "Jenis". Polanya dipakai langsung oleh PostgreSQL (`~`), jadi berupa teks regex. */
export const ACTIVITY_GROUPS = {
  ditolak: { label: "Gagal atau ditolak", pattern: "(_REJECTED|_FAILED|_BLOCKED)$" },
  login: { label: "Login dan password", pattern: "^(LOGIN|LOGOUT|PASSWORD)" },
  absensi: { label: "Absensi", pattern: "^(ATTENDANCE|SESSION)_" },
  izin: { label: "Izin, dispensasi, PKL", pattern: "^(LEAVE|DISPENSATION|INTERNSHIP)_" },
  data: {
    label: "Data dan pengaturan",
    pattern: "^(?!LOGIN|LOGOUT|PASSWORD|ATTENDANCE_|SESSION_|LEAVE_|DISPENSATION_|INTERNSHIP_)",
  },
} as const;

export type ActivityGroup = keyof typeof ACTIVITY_GROUPS;

export const isActivityGroup = (value: string | null): value is ActivityGroup =>
  value !== null && Object.hasOwn(ACTIVITY_GROUPS, value);

const REJECTED = new RegExp(ACTIVITY_GROUPS.ditolak.pattern);
export const isRejected = (action: string) => REJECTED.test(action);

/**
 * Keterangan teknis dari `detail`. Developer perlu tahu kenapa sebuah aksi ditolak, tetapi tidak perlu membaca data
 * pribadi. Karena itu yang ditampilkan hanya kode alasan penolakan; alasan izin, nilai lama dan baru data siswa,
 * lokasi, serta username yang salah ketik (bisa jadi password) tidak ikut.
 */
export function rejectionCode(action: string, detail: JsonValue | null): string | null {
  if (!isRejected(action) || typeof detail !== "object" || detail === null || Array.isArray(detail)) return null;
  for (const value of [detail.code, detail.reason]) {
    if (typeof value === "string" && /^([A-Z][A-Z0-9_]*|inactive)$/.test(value)) return value;
  }
  return null;
}
