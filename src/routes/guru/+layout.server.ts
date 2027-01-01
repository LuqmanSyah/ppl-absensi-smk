import type { NavFeature } from "#lib/components/layout/nav-config.js";
import { requireTeacher } from "#lib/server/homeroom.js";
import { countPendingLeaves } from "#lib/server/queries/leave.js";
import type { LayoutServerLoad } from "./$types";

export const load: LayoutServerLoad = async ({ locals }) => {
  const { user, homeroomClasses } = await requireTeacher(locals);
  // Menu "Kelas Saya" dan "Izin" hanya untuk guru yang menjadi wali kelas (MD-04, MD-05).
  const features: NavFeature[] = homeroomClasses.length ? ["homeroom"] : [];
  const homeroomSubtitle = homeroomClasses.length ? `Wali Kelas ${homeroomClasses.map((c) => c.name).join(", ")}` : null;
  const pendingLeaves = homeroomClasses.length ? await countPendingLeaves(homeroomClasses.map((c) => c.id)) : 0;
  const navBadges: Partial<Record<string, number>> = pendingLeaves > 0 ? { "/guru/izin": pendingLeaves } : {};
  return { user, features, homeroomSubtitle, navBadges };
};
