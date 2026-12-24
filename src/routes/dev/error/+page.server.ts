// Error sejak aplikasi menyala, bisa dicari dengan "Kode kejadian" yang dilihat pengguna di halaman error.
import { requireRole } from "#lib/server/auth.js";
import { errorTotal, recentErrors } from "#lib/server/observability/error-log.js";
import { errorView } from "#lib/server/observability/view.js";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = ({ locals, url }) => {
  requireRole(locals, "DEVELOPER");
  const query = url.searchParams.get("q")?.trim().toLowerCase() ?? "";
  const all = recentErrors();
  const errors = query ? all.filter((e) => e.requestId?.startsWith(query)) : all;
  return { query, total: errorTotal(), kept: all.length, errors: errors.map(errorView) };
};
