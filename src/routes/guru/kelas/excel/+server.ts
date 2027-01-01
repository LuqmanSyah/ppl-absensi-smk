// Ekspor rekap kehadiran kelas wali ke Excel. Hanya untuk guru wali kelas yang bersangkutan.
import { parseReportKind } from "#lib/attendance/labels.js";
import { getClassReport, parsePeriod } from "#lib/server/attendance/report.js";
import { buildClassReportExcel } from "#lib/server/attendance/report-excel.js";
import { logAudit } from "#lib/server/audit.js";
import { requireTeacher } from "#lib/server/homeroom.js";
import { schoolNow } from "#lib/server/school-time.js";
import type { RequestHandler } from "./$types";

export const GET: RequestHandler = async ({ locals, url }) => {
  const { user, homeroomClasses } = await requireTeacher(locals);
  if (homeroomClasses.length === 0) {
    return new Response("Anda bukan wali kelas.", { status: 403 });
  }
  const params = url.searchParams;
  const requested = params.get("kelas")?.trim() ?? "";
  const cls = requested ? homeroomClasses.find((c) => c.name === requested) : homeroomClasses[0];
  if (!cls) {
    return new Response("Anda bukan wali kelas untuk kelas tersebut.", { status: 403 });
  }
  const { from, to } = parsePeriod(params.get("dari"), params.get("sampai"), schoolNow().date);
  const kind = parseReportKind(params.get("jenis"));
  const report = await getClassReport(cls, from, to, kind);
  const { buffer, filename } = await buildClassReportExcel(report, from, to);

  await logAudit({ userId: user.id, action: "REPORT_EXPORT", detail: { className: cls.name, from, to, kind } });
  return new Response(buffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
};
