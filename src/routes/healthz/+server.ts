// Pemeriksaan kesehatan untuk Docker (healthcheck di docker-compose.yml): aplikasi hidup dan database bisa dijawab.
// Terbuka tanpa login, jadi jawabannya tidak menyebut penyebabnya. Penyebabnya ada di log.
import { sql } from "drizzle-orm";
import { db } from "#lib/server/db.js";
import { logger } from "#lib/server/logger.js";
import type { RequestHandler } from "./$types";

export const GET: RequestHandler = async () => {
  const headers = { "cache-control": "no-store" };
  try {
    await db.execute(sql`SELECT 1`);
    return new Response("ok", { headers });
  } catch (err) {
    // `warn`, bukan `error`: diulang tiap 10 detik, jadi akan memenuhi daftar error di panel Developer.
    logger.warn({ err }, "Pemeriksaan kesehatan gagal: database tidak menjawab");
    return new Response("database tidak menjawab", { status: 503, headers });
  }
};
