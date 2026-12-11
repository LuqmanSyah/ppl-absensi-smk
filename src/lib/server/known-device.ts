// Perangkat dikenal untuk kunci login (NFR-02). Setelah login berhasil, browser menyimpan cookie bertanda tangan
// berisi id akun dan id acak perangkat. Akun yang dikunci karena banyak password salah dari perangkat lain
// (misalnya siswa yang sengaja mengunci akun gurunya) tetap bisa dibuka dari perangkat ini. Password salah dari
// perangkat dikenal dihitung terpisah, jadi perangkat ini tetap terkunci jika dipakai orang lain untuk menebak.
//
// Satu browser menyimpan satu perangkat dikenal, yaitu akun yang terakhir berhasil login di sana.
import { randomBytes } from "node:crypto";
import type { Cookies } from "@sveltejs/kit";
import { dev } from "$app/env";
import { DEVICE_COOKIE, DEVICE_DURATION_MS, signDevice, verifyDevice } from "./jwt.js";

/** Id perangkat jika browser ini pernah berhasil login sebagai `userId`, selain itu `null`. */
export async function knownDeviceId(cookies: Cookies, userId: number | undefined) {
  if (userId === undefined) return null;
  const device = await verifyDevice(cookies.get(DEVICE_COOKIE));
  return device?.deviceUserId === userId ? device.did : null;
}

/** Dipanggil setelah login berhasil. Masa berlakunya diperpanjang setiap kali login. */
export async function rememberDevice(cookies: Cookies, userId: number, did: string | null) {
  const expires = new Date(Date.now() + DEVICE_DURATION_MS);
  const token = await signDevice({ deviceUserId: userId, did: did ?? randomBytes(12).toString("base64url") }, expires);
  cookies.set(DEVICE_COOKIE, token, { path: "/login", httpOnly: true, sameSite: "lax", secure: !dev, expires });
}
