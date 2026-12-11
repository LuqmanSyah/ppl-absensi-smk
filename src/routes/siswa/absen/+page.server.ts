// FR-05 sampai FR-10: halaman absen siswa (MG-13), dari src/app/siswa/absen/page.tsx dan actions.ts.
// Token dari link QR (`?t=`) dibaca di sini; pemindaian kamera dan GPS berjalan di browser (attendance-flow.svelte).
import { config } from "#lib/server/config.js";
import { requireRole } from "#lib/server/auth.js";
import { checkQrLink, submitAttendance } from "./attendance.server.js";
import type { Actions, PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ locals, url }) => {
  const user = requireRole(locals, "STUDENT");
  const token = url.searchParams.get("t");
  // QR yang sudah berganti atau palsu langsung diberi tahu, tanpa meminta izin lokasi dulu.
  const tokenProblem = token ? await checkQrLink(user, token) : null;
  return { token: tokenProblem ? null : token, tokenProblem, maxGpsAccuracyM: config.maxGpsAccuracyM };
};

export const actions: Actions = {
  /** Dipanggil attendance-flow.svelte lewat `fetch`. Hasilnya selalu `success` berisi AttendanceResult. */
  kirim: async ({ locals, request }) => submitAttendance(requireRole(locals, "STUDENT"), await request.formData()),
};
