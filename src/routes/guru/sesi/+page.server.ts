// Riwayat sesi guru (MG-13), dari src/app/guru/sesi/page.tsx: daftar sesi terakhir beserta jumlah siswa yang absen.
import { eq } from "drizzle-orm";
import { isSessionOpen } from "#lib/attendance/rules.js";
import { SESSION_SOURCE_WITH, sessionClasses, sessionHeading } from "#lib/attendance/source.js";
import { requireRole } from "#lib/server/auth.js";
import { config } from "#lib/server/config.js";
import { db } from "#lib/server/db.js";
import { attendance } from "#lib/server/schema.js";
import { formatDate, formatTime } from "#lib/time.js";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ locals }) => {
  const user = requireRole(locals, "TEACHER");
  const sessions = await db.query.attendanceSessions.findMany({
    where: { teacher: { userId: user.id } },
    orderBy: { openedAt: "desc" },
    limit: 200,
    with: SESSION_SOURCE_WITH,
    // Prisma `_count: { select: { attendances: true } }` menjadi `extras` dengan `db.$count`.
    extras: { attendanceCount: (t) => db.$count(attendance, eq(attendance.sessionId, t.id)) },
  });
  const tz = config.timezone;
  return {
    sessions: sessions.map((s) => ({
      id: s.id,
      heading: sessionHeading(s),
      classes: sessionClasses(s)?.map((c) => c.name) ?? [],
      month: formatDate(s.openedAt, tz, { weekday: undefined, day: undefined }),
      open: isSessionOpen(s),
      date: formatDate(s.openedAt, tz),
      time: formatTime(s.openedAt, tz),
      attendanceCount: s.attendanceCount,
    })),
  };
};
