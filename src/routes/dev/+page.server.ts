// Ringkasan panel Developer (D-32): kondisi server dan database, halaman paling lambat, dan error terbaru.
// Hanya untuk dibaca. Halaman memuat ulang datanya setiap 10 detik (AutoRefresh).
import { and, count, eq, gt, sql } from "drizzle-orm";
import { requireRole } from "#lib/server/auth.js";
import { db } from "#lib/server/db.js";
import { errorTotal, recentErrors } from "#lib/server/observability/error-log.js";
import { errorView, formatMoment } from "#lib/server/observability/view.js";
import { requestSamples, requestTotal, summarizeRoutes } from "#lib/server/observability/request-stats.js";
import { auditLogs, loginSessions, users } from "#lib/server/schema.js";
import type { PageServerLoad } from "./$types";

const startedAt = new Date(Date.now() - process.uptime() * 1000);
const DAY_MS = 24 * 60 * 60_000;
const megabytes = (bytes: number) => Math.round(bytes / 1024 / 1024);

async function databaseStatus() {
  const start = performance.now();
  const { rows } = await db.execute<{ bytes: string }>(sql`SELECT pg_database_size(current_database()) AS bytes`);
  const pool = db.$client;
  return {
    pingMs: Math.round((performance.now() - start) * 10) / 10,
    sizeMb: megabytes(Number(rows[0].bytes)),
    connections: pool.totalCount,
    maxConnections: pool.options.max,
    waiting: pool.waitingCount,
  };
}

export const load: PageServerLoad = async ({ locals }) => {
  requireRole(locals, "DEVELOPER");
  const now = new Date();
  const [database, failedLogins, [online]] = await Promise.all([
    databaseStatus(),
    db.$count(auditLogs, and(eq(auditLogs.action, "LOGIN_FAILED"), gt(auditLogs.createdAt, new Date(now.getTime() - DAY_MS)))),
    // Satu orang bisa login di beberapa perangkat, jadi yang dihitung akunnya.
    db
      .select({ value: count(sql`DISTINCT ${users.id}`) })
      .from(loginSessions)
      .innerJoin(users, eq(users.id, loginSessions.userId))
      .where(gt(loginSessions.expiresAt, now)),
  ]);
  const samples = requestSamples();
  const routes = summarizeRoutes(samples);

  return {
    startedText: formatMoment(startedAt),
    totals: { requests: requestTotal(), errors: errorTotal(), failedLogins, online: online.value },
    memoryMb: megabytes(process.memoryUsage().rss),
    database,
    sampleCount: samples.length,
    routes: routes.slice(0, 10),
    routeCount: routes.length,
    errors: recentErrors().slice(0, 5).map(errorView),
  };
};
