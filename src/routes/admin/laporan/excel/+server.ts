// Ekspor rekap kehadiran ke Excel (S3-03, FR-16, MG-15), dari src/app/admin/laporan/excel/route.ts.
// Isi file harus sama persis dengan aplikasi lama: urutan baris, judul kolom, angka, dan lebar kolom.
import { parseReportKind } from "#lib/attendance/labels.js";
import { getClassReport, parsePeriod } from "#lib/server/attendance/report.js";
import { buildClassReportExcel } from "#lib/server/attendance/report-excel.js";
import { logAudit } from "#lib/server/audit.js";
import { requireRole } from "#lib/server/auth.js";
import { getClassesOn } from "#lib/server/queries/academic.js";
import { schoolNow } from "#lib/server/school-time.js";
import type { RequestHandler } from "./$types";

export const GET: RequestHandler = async ({ locals, url }) => {
  const admin = requireRole(locals, "ADMIN");
  const params = url.searchParams;
  const { from, to } = parsePeriod(params.get("dari"), params.get("sampai"), schoolNow().date);
  const cls = (await getClassesOn(to)).find((c) => c.name === params.get("kelas"));
  if (!cls) {
    return new Response("Kelas tidak ditemukan pada tahun ajaran periode ini.", { status: 400 });
  }
  const kind = parseReportKind(params.get("jenis"));
  const report = await getClassReport(cls, from, to, kind);
  const { buffer, filename } = await buildClassReportExcel(report, from, to);

  await logAudit({ userId: admin.id, action: "REPORT_EXPORT", detail: { className: cls.name, from, to, kind } });
  return new Response(buffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
};
