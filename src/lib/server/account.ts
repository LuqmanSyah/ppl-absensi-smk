// Aktif/nonaktifkan akun (S1-10, MG-10), dari src/app/admin/actions/account.ts. Akun tidak pernah dihapus
// agar riwayat absensi tetap utuh. Dipanggil action `setActive` di halaman detail guru, orang tua, Guru BK,
// dan siswa, yang lebih dulu memanggil requireRole("ADMIN") dan mencari akun dari id di alamat halaman.
import { fail } from "@sveltejs/kit";
import { eq } from "drizzle-orm";
import type { FormState } from "#lib/forms.js";
import { logAudit } from "./audit.js";
import { endUserSessions, type CurrentUser } from "./auth.js";
import { db } from "./db.js";
import { users } from "./schema.js";

const ENTITY_BY_ROLE = {
  STUDENT: { prefix: "STUDENT" },
  TEACHER: { prefix: "TEACHER" },
  PARENT: { prefix: "PARENT" },
  COUNSELOR: { prefix: "COUNSELOR" },
} as const;

/** Isian `active` ("true"/"false") dikirim AccountStatusCard. */
export async function setUserActive(admin: CurrentUser, userId: number, formData: FormData) {
  const active = formData.get("active") === "true";
  const user = await db.query.users.findFirst({ where: { id: userId }, columns: { id: true, role: true, username: true } });
  if (!user) return fail(404, { message: "Akun tidak ditemukan." } satisfies FormState);
  if (user.role === "ADMIN" || user.role === "DEVELOPER") {
    return fail(400, { message: "Akun admin dan developer tidak bisa diubah dari halaman ini." } satisfies FormState);
  }

  await db.update(users).set({ isActive: active }).where(eq(users.id, userId));
  // Akun yang dinonaktifkan keluar dari semua perangkat. Saat diaktifkan lagi, pemiliknya harus login ulang.
  if (!active) await endUserSessions(userId);
  await logAudit({
    userId: admin.id,
    action: `${ENTITY_BY_ROLE[user.role].prefix}_${active ? "ACTIVATE" : "DEACTIVATE"}`,
    entity: "users",
    entityId: user.id,
    detail: { username: user.username },
  });
  return {
    success: true,
    message: active ? "Akun diaktifkan kembali." : "Akun dinonaktifkan. Pengguna tidak bisa login lagi.",
  } satisfies FormState;
}
