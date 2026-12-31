// D-27: Admin TU mencatat siswa yang sedang PKL (permintaan 13 Desember 2026).
import { fail } from "@sveltejs/kit";
import { z } from "zod";
import type { FormState } from "#lib/forms.js";
import { requireRole } from "#lib/server/auth.js";
import { db } from "#lib/server/db.js";
import { cancelInternship, changeInternshipEnd, createInternship, getInternshipPageData } from "#lib/server/internship.js";
import { appSettings } from "#lib/server/schema.js";
import type { Actions, PageServerLoad } from "./$types";

const PKL_PLACES_KEY = "pkl_places";
const placesSchema = z.object({ places: z.array(z.string().min(2).max(200)).max(100) });

async function getRegisteredPlaces(): Promise<string[]> {
  const row = await db.query.appSettings.findFirst({ where: { key: PKL_PLACES_KEY }, columns: { value: true } });
  const parsed = placesSchema.safeParse(row?.value);
  return parsed.success ? parsed.data.places : [];
}

async function saveRegisteredPlaces(places: string[]) {
  await db
    .insert(appSettings)
    .values({ key: PKL_PLACES_KEY, value: { places }, updatedAt: new Date() })
    .onConflictDoUpdate({ target: appSettings.key, set: { value: { places }, updatedAt: new Date() } });
}

export const load: PageServerLoad = async ({ locals, url }) => {
  requireRole(locals, "ADMIN");
  const [pageData, registeredPlaces] = await Promise.all([
    getInternshipPageData(url.searchParams.get("kelas")),
    getRegisteredPlaces(),
  ]);
  return { ...pageData, registeredPlaces };
};

export const actions: Actions = {
  create: async ({ locals, request }) => createInternship(requireRole(locals, "ADMIN"), await request.formData()),
  end: async ({ locals, request }) => changeInternshipEnd(requireRole(locals, "ADMIN"), await request.formData()),
  cancel: async ({ locals, request }) => cancelInternship(requireRole(locals, "ADMIN"), await request.formData()),

  addPlace: async ({ locals, request }) => {
    requireRole(locals, "ADMIN");
    const name = String((await request.formData()).get("placeName") ?? "").trim();
    if (name.length < 2 || name.length > 200) {
      return fail(400, { message: "Nama tempat PKL harus 2–200 karakter." } satisfies FormState);
    }
    const existing = await getRegisteredPlaces();
    if (existing.some((p) => p.toLowerCase() === name.toLowerCase())) {
      return fail(400, { message: "Tempat PKL ini sudah ada di daftar." } satisfies FormState);
    }
    if (existing.length >= 100) {
      return fail(400, { message: "Daftar tempat PKL sudah penuh (maksimal 100)." } satisfies FormState);
    }
    await saveRegisteredPlaces([...existing, name]);
    return { success: true, message: `"${name}" ditambahkan ke daftar tempat PKL.` } satisfies FormState;
  },

  removePlace: async ({ locals, request }) => {
    requireRole(locals, "ADMIN");
    const name = String((await request.formData()).get("placeName") ?? "").trim();
    const existing = await getRegisteredPlaces();
    await saveRegisteredPlaces(existing.filter((p) => p !== name));
    return { success: true, message: `"${name}" dihapus dari daftar tempat PKL.` } satisfies FormState;
  },
};
