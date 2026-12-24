// Aktivitas pengguna dari audit log (FR-18). Aturan data yang boleh tampil ada di observability/activity.ts.
import { and, ilike, inArray, sql, type SQL } from "drizzle-orm";
import type { PgColumn } from "drizzle-orm/pg-core";
import { pageCount } from "#lib/pagination.js";
import { ROLE_LABEL } from "#lib/roles.js";
import { requireRole } from "#lib/server/auth.js";
import { db } from "#lib/server/db.js";
import { ACTIVITY_GROUPS, isActivityGroup, isRejected, rejectionCode } from "#lib/server/observability/activity.js";
import { formatMoment } from "#lib/server/observability/view.js";
import { auditLogs, users } from "#lib/server/schema.js";
import { USER_NAME_WITH } from "#lib/server/user-name.js";
import { userDisplayName } from "#lib/user-name.js";
import type { PageServerLoad } from "./$types";

const PAGE_SIZE = 50;

export const load: PageServerLoad = async ({ locals, url }) => {
  requireRole(locals, "DEVELOPER");
  const query = url.searchParams.get("q")?.trim() ?? "";
  const kind = url.searchParams.get("jenis");
  const group = isActivityGroup(kind) ? kind : null;

  // Ditulis sekali untuk hitungan dan daftar. Kolomnya dari `t`, karena tabel di relational query diberi alias.
  const filter = (t: { action: PgColumn; userId: PgColumn }): SQL | undefined =>
    and(
      group ? sql`${t.action} ~ ${ACTIVITY_GROUPS[group].pattern}` : undefined,
      query
        ? inArray(
            t.userId,
            db
              .select({ id: users.id })
              .from(users)
              .where(ilike(users.username, `%${query}%`)),
          )
        : undefined,
    );

  const total = await db.$count(auditLogs, filter(auditLogs));
  const pages = pageCount(total, PAGE_SIZE);
  const page = Math.min(Math.max(1, Math.trunc(Number(url.searchParams.get("hal"))) || 1), pages);
  const rows = await db.query.auditLogs.findMany({
    where: { RAW: (t) => filter(t) ?? sql`true` },
    orderBy: { id: "desc" },
    limit: PAGE_SIZE,
    offset: (page - 1) * PAGE_SIZE,
    columns: { id: true, action: true, entity: true, entityId: true, detail: true, ipAddress: true, createdAt: true },
    with: { user: { columns: { username: true, role: true }, with: USER_NAME_WITH } },
  });

  return {
    query,
    group,
    groups: Object.entries(ACTIVITY_GROUPS).map(([value, { label }]) => ({ value, label })),
    total,
    page,
    pages,
    rows: rows.map((r) => ({
      id: r.id,
      atText: formatMoment(r.createdAt),
      user: r.user && { name: userDisplayName(r.user), username: r.user.username, roleText: ROLE_LABEL[r.user.role] },
      action: r.action,
      rejected: isRejected(r.action),
      reason: rejectionCode(r.action, r.detail),
      target: r.entity ? `${r.entity}${r.entityId ? ` #${r.entityId}` : ""}` : null,
      ip: r.ipAddress,
    })),
  };
};
