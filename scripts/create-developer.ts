// `bun run db:developer`: membuat akun `developer` untuk panel pemantauan di /dev (D-32).
//
// Terpisah dari seed, karena akun seed memakai password123 sedangkan aplikasi bisa dibuka dari internet lewat tunnel.
// Password diambil dari DEVELOPER_PASSWORD di .env. Tanpa itu, akunnya tidak dibuat.
// Akun yang sudah ada tidak diubah, kecuali dengan `--reset` (lupa password): password disamakan lagi dengan .env,
// dan semua perangkat yang sedang login dikeluarkan.
import { eq } from "drizzle-orm";
import { db } from "#lib/server/db.js";
import { safeError } from "#lib/server/observability/safe-error.js";
import { hashPassword } from "#lib/server/password.js";
import { loginSessions, users } from "#lib/server/schema.js";

const USERNAME = "developer";
const MIN_LENGTH = 12;

async function main() {
  const password = process.env.DEVELOPER_PASSWORD;
  if (!password) {
    console.log("Akun developer dilewati: DEVELOPER_PASSWORD belum diisi di .env.");
    return;
  }
  if (password.length < MIN_LENGTH) throw new Error(`DEVELOPER_PASSWORD harus minimal ${MIN_LENGTH} karakter.`);

  const existing = await db.query.users.findFirst({ where: { username: USERNAME }, columns: { id: true, role: true } });
  if (!existing) {
    await db.insert(users).values({ username: USERNAME, role: "DEVELOPER", passwordHash: await hashPassword(password) });
    console.log(`Akun ${USERNAME} dibuat. Masuk dengan DEVELOPER_PASSWORD.`);
    return;
  }
  if (existing.role !== "DEVELOPER") throw new Error(`Username "${USERNAME}" sudah dipakai akun dengan peran lain.`);
  if (!process.argv.includes("--reset")) {
    console.log(`Akun ${USERNAME} sudah ada, tidak diubah. Lupa password: bun run db:developer --reset`);
    return;
  }
  const passwordHash = await hashPassword(password);
  await db.transaction(async (tx) => {
    await tx.update(users).set({ passwordHash, isActive: true }).where(eq(users.id, existing.id));
    await tx.delete(loginSessions).where(eq(loginSessions.userId, existing.id));
  });
  console.log(`Password akun ${USERNAME} disamakan dengan DEVELOPER_PASSWORD. Perangkat yang login sudah dikeluarkan.`);
}

try {
  await main();
} catch (error) {
  // Error query dari Drizzle memuat nilainya, termasuk hash password, jadi yang ditulis hanya versi amannya.
  const safe = safeError(error);
  console.error(safe.cause?.message ?? safe.message);
  process.exitCode = 1;
} finally {
  await db.$client.end();
}
