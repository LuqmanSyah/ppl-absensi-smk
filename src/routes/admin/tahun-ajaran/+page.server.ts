// I4-02: daftar tahun ajaran beserta kedua semesternya (MG-11), dari src/app/admin/tahun-ajaran/page.tsx.
import { count, eq } from "drizzle-orm";
import { isoDate, pickCurrent, rangeCovers } from "#lib/academic.js";
import { requireRole } from "#lib/server/auth.js";
import { db } from "#lib/server/db.js";
import { schoolNow } from "#lib/server/school-time.js";
import { classes, schedules } from "#lib/server/schema.js";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ locals }) => {
  requireRole(locals, "ADMIN");
  const [years, scheduleCounts] = await Promise.all([
    db.query.academicYears.findMany({
      orderBy: { startDate: "desc" },
      with: { semesters: { orderBy: { number: "asc" } } },
      extras: { classCount: (t) => db.$count(classes, eq(classes.academicYearId, t.id)) },
    }),
    // `groupBy` Prisma menjadi select biasa dengan `.groupBy()`.
    db.select({ semesterId: schedules.semesterId, count: count() }).from(schedules).groupBy(schedules.semesterId),
  ]);
  const schedulesBySemester = new Map(scheduleCounts.map((s) => [s.semesterId, s.count]));
  const today = schoolNow().date;
  const current = pickCurrent(years, today);

  const statusOf = (startDate: Date, endDate: Date, active: boolean) =>
    active ? ("ACTIVE" as const) : isoDate(startDate) > today ? ("UPCOMING" as const) : ("ENDED" as const);

  return {
    years: years.map((y) => {
      const isCurrent = current?.id === y.id;
      return {
        id: y.id,
        name: y.name,
        startDate: y.startDate,
        endDate: y.endDate,
        classCount: y.classCount,
        isCurrent,
        status: statusOf(y.startDate, y.endDate, isCurrent),
        semesters: [1, 2].map((n) => {
          const s = y.semesters.find((x) => x.number === n);
          if (!s) return null;
          const running = rangeCovers(s, today);
          return {
            id: s.id,
            number: n,
            startDate: s.startDate,
            endDate: s.endDate,
            running,
            status: statusOf(s.startDate, s.endDate, running),
            schedules: schedulesBySemester.get(s.id) ?? 0,
          };
        }),
      };
    }),
  };
};
