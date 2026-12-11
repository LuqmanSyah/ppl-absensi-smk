// Sesi login dan hak akses (MG-07), pengganti src/lib/dal.ts dan src/lib/session.ts.
// Pengguna dibaca sekali per request di hooks.server.ts lalu disimpan di `locals.user`.
// Panggil `requireRole(locals, ...)` di setiap `load` dan action yang dilindungi (NFR-02).
import { randomBytes } from "node:crypto";
import { redirect, type Cookies } from "@sveltejs/kit";
import { and, eq, lt, ne } from "drizzle-orm";
import { dev } from "$app/env";
import type { Role } from "#lib/enums.js";
import { userDisplayName } from "#lib/user-name.js";
import { roleRedirect } from "./access.js";
import { db } from "./db.js";
import { SESSION_COOKIE, SESSION_DURATION_MS, signSession, verifySession } from "./jwt.js";
import { loginSessions } from "./schema.js";
import { USER_NAME_WITH } from "./user-name.js";

export type CurrentUser = {
  id: number;
  username: string;
  role: Role;
  name: string;
  /** Harus mengganti password dulu sebelum membuka halaman lain (PU-14). */
  mustChangePassword: boolean;
  /** Id sesi login perangkat ini (tabel login_sessions). */
  sessionId: string;
};

/** Pengguna pemilik token sesi, atau `null`. Akun nonaktif dianggap tidak login. */
export async function loadCurrentUser(token: string | undefined): Promise<CurrentUser | null> {
  const session = await verifySession(token);
  if (!session) return null;

  const user = await db.query.users.findFirst({
    where: { id: session.userId },
    columns: { id: true, username: true, role: true, isActive: true, mustChangePassword: true },
    // Masa berlaku sudah diperiksa di token. Di sini cukup memastikan sesinya belum diakhiri (keluar, ganti password).
    with: { ...USER_NAME_WITH, loginSessions: { where: { id: session.sid }, columns: { id: true } } },
  });
  if (!user || !user.isActive || user.loginSessions.length === 0) return null;

  // Peran diambil dari database, bukan dari token, agar perubahan peran langsung berlaku.
  return {
    id: user.id,
    username: user.username,
    role: user.role,
    name: userDisplayName(user),
    mustChangePassword: user.mustChangePassword,
    sessionId: session.sid,
  };
}

/**
 * Memastikan pengguna login dengan salah satu peran yang diizinkan.
 * Pengguna yang masih memakai password awal diarahkan ke halaman ganti password (PU-14),
 * sehingga semua halaman dan action tertutup sampai password diganti.
 */
export function requireRole(locals: App.Locals, ...roles: Role[]): CurrentUser {
  const target = roleRedirect(locals.user, roles);
  if (target) redirect(303, target);
  return locals.user!;
}

/** Pengguna yang sedang login dengan peran apa pun. Untuk halaman yang dipakai semua peran, misalnya /akun. */
export function requireUser(locals: App.Locals): CurrentUser {
  if (!locals.user) redirect(303, "/login");
  return locals.user;
}

/** Membuat sesi login baru untuk perangkat ini, lalu menyimpan tokennya di cookie. */
export async function createSession(cookies: Cookies, user: { id: number; role: Role }) {
  const now = new Date();
  const expires = new Date(now.getTime() + SESSION_DURATION_MS);
  const sid = randomBytes(16).toString("base64url");
  // Sesi lama pengguna ini yang sudah kedaluwarsa ikut dibersihkan, supaya tabelnya tidak terus bertambah.
  await db.delete(loginSessions).where(and(eq(loginSessions.userId, user.id), lt(loginSessions.expiresAt, now)));
  await db.insert(loginSessions).values({ id: sid, userId: user.id, expiresAt: expires });
  cookies.set(SESSION_COOKIE, await signSession({ userId: user.id, role: user.role, sid }, expires), {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    // Sama dengan aplikasi Next.js: aman (HTTPS) di production, biasa saat development.
    secure: !dev,
    expires,
  });
}

/** Keluar: sesi perangkat ini dihapus dari database, jadi salinan tokennya juga tidak bisa dipakai lagi. */
export async function endSession(cookies: Cookies) {
  const session = await verifySession(cookies.get(SESSION_COOKIE));
  cookies.delete(SESSION_COOKIE, { path: "/" });
  if (session) await db.delete(loginSessions).where(eq(loginSessions.id, session.sid));
  return session;
}

/**
 * Mengakhiri sesi login pengguna di semua perangkat, kecuali `exceptSessionId` (perangkat yang sedang dipakai).
 * Dipanggil setelah password diganti dan setelah akun dinonaktifkan.
 */
export async function endUserSessions(userId: number, exceptSessionId?: string) {
  await db
    .delete(loginSessions)
    .where(and(eq(loginSessions.userId, userId), exceptSessionId ? ne(loginSessions.id, exceptSessionId) : undefined));
}
