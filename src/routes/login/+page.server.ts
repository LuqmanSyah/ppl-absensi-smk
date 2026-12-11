// Login (MG-07), dari `login` di src/app/actions/auth.ts.
import { fail, redirect } from "@sveltejs/kit";
import argon2 from "argon2";
import { and, desc, eq, gt, sql } from "drizzle-orm";
import { z } from "zod";
import { config } from "#lib/server/config.js";
import { loginLockState } from "#lib/login-throttle.js";
import { ACCOUNT_PATH, ROLE_HOME } from "#lib/roles.js";
import { removeInvisible } from "#lib/validation/common.js";
import { auditValues } from "#lib/server/audit.js";
import { createSession } from "#lib/server/auth.js";
import { db, type Tx } from "#lib/server/db.js";
import { knownDeviceId, rememberDevice } from "#lib/server/known-device.js";
import { auditLogs } from "#lib/server/schema.js";
import type { Actions } from "./$types";

const loginSchema = z.object({
  username: z
    .string()
    .overwrite(removeInvisible)
    .trim()
    .min(1, "Username wajib diisi.")
    .max(50, "Username maksimal 50 karakter."),
  password: z.string().min(1, "Password wajib diisi.").max(200, "Password terlalu panjang."),
});

export type LoginState = {
  message?: string;
  fieldErrors?: { username?: string[]; password?: string[] };
  username?: string;
};

const INVALID_LOGIN = "Username atau password salah.";

// Hash pengganti untuk username yang tidak ada, agar waktu respons tetap mirip
// dan penyerang tidak bisa menebak username mana yang terdaftar.
let dummyHash: Promise<string> | undefined;

/**
 * Waktu login gagal untuk username ini dalam jendela pembatasan, setelah login berhasil terakhir.
 * Password salah dari perangkat dikenal (`did`) dihitung terpisah dari perangkat lain (known-device.ts).
 */
async function recentFailures(tx: Tx, username: string, userId: number | undefined, did: string | null) {
  const windowStart = new Date(Date.now() - config.loginLockMinutes * 60_000);
  const lastLogin = userId
    ? await tx.query.auditLogs.findFirst({
        where: { userId, action: "LOGIN" },
        orderBy: { createdAt: "desc" },
        columns: { createdAt: true },
      })
    : undefined;
  const since = lastLogin && lastLogin.createdAt > windowStart ? lastLogin.createdAt : windowStart;

  const rows = await tx
    .select({ createdAt: auditLogs.createdAt })
    .from(auditLogs)
    .where(
      and(
        eq(auditLogs.action, "LOGIN_FAILED"),
        // Tanggal dibandingkan lewat kolomnya, supaya Drizzle mengirimnya sebagai waktu UTC (docs/6-catatan-programmer.md bagian 2.3).
        gt(auditLogs.createdAt, since),
        sql`${auditLogs.detail} ->> 'username' = ${username}`,
        did ? sql`${auditLogs.detail} ->> 'device' = ${did}` : sql`${auditLogs.detail} ->> 'device' IS NULL`,
      ),
    )
    .orderBy(desc(auditLogs.createdAt));
  return rows.map((r) => r.createdAt);
}

/**
 * Memeriksa kunci, lalu mencatat percobaan ini sebagai gagal sebelum password diperiksa. Keduanya berjalan
 * bergiliran per username (advisory lock), jadi percobaan yang dikirim bersamaan tidak bisa sama-sama lolos
 * pemeriksaan kunci. Jika password ternyata benar, catatannya diubah menjadi LOGIN.
 */
async function startAttempt(username: string, userId: number | undefined, did: string | null) {
  return db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${`login:${username}`}))`);
    const lock = loginLockState(
      await recentFailures(tx, username, userId, did),
      new Date(),
      config.loginMaxAttempts,
      config.loginLockMinutes,
    );
    const detail = { username, device: did ?? undefined };
    if (lock.locked) {
      await tx.insert(auditLogs).values(auditValues({ userId, action: "LOGIN_BLOCKED", detail }));
      return { locked: true as const, retryAfterMinutes: lock.retryAfterMinutes };
    }
    const [row] = await tx
      .insert(auditLogs)
      .values(auditValues({ userId, action: "LOGIN_FAILED", detail }))
      .returning({ id: auditLogs.id });
    return { locked: false as const, auditId: row.id };
  });
}

export const actions: Actions = {
  default: async ({ request, cookies }) => {
    const formData = await request.formData();
    const parsed = loginSchema.safeParse({
      username: formData.get("username"),
      password: formData.get("password"),
    });
    if (!parsed.success) {
      return fail(400, {
        fieldErrors: z.flattenError(parsed.error).fieldErrors,
        username: String(formData.get("username") ?? ""),
      } satisfies LoginState);
    }

    const { username, password } = parsed.data;
    const user = await db.query.users.findFirst({
      where: { username },
      columns: { id: true, role: true, isActive: true, passwordHash: true, mustChangePassword: true },
    });
    const did = await knownDeviceId(cookies, user?.id);

    // Cek kunci sebelum memeriksa password, agar penebakan berhenti total selama dikunci.
    const attempt = await startAttempt(username, user?.id, did);
    if (attempt.locked) {
      return fail(400, {
        message: `Terlalu banyak percobaan login yang gagal. Coba lagi dalam ${attempt.retryAfterMinutes} menit.`,
        username,
      } satisfies LoginState);
    }

    dummyHash ??= argon2.hash("dummy-password-for-timing");
    const passwordOk = await argon2.verify(user?.passwordHash ?? (await dummyHash), password);

    // Password salah: catatan LOGIN_FAILED dari startAttempt dibiarkan.
    if (!user || !passwordOk) return fail(400, { message: INVALID_LOGIN, username } satisfies LoginState);
    if (!user.isActive) {
      await db
        .update(auditLogs)
        .set({ detail: { username, ...(did && { device: did }), reason: "inactive" } })
        .where(eq(auditLogs.id, attempt.auditId));
      return fail(400, { message: "Akun Anda dinonaktifkan. Hubungi Admin TU.", username } satisfies LoginState);
    }

    await db.update(auditLogs).set({ action: "LOGIN", detail: null }).where(eq(auditLogs.id, attempt.auditId));
    await createSession(cookies, user);
    await rememberDevice(cookies, user.id, did);
    // Siswa hasil impor (password awal = NIS) wajib mengganti password lebih dulu (PU-14).
    redirect(303, user.mustChangePassword ? ACCOUNT_PATH : ROLE_HOME[user.role]);
  },
};
