import { redirect } from "@sveltejs/kit";
import { logAudit } from "#lib/server/audit.js";
import { endSession } from "#lib/server/auth.js";
import type { RequestHandler } from "./$types";

// Keluar (MG-07), dari `logout` di src/app/actions/auth.ts. Dikirim dari tombol "Keluar" (user-menu.svelte).
export const POST: RequestHandler = async ({ cookies }) => {
  const session = await endSession(cookies);
  if (session) await logAudit({ userId: session.userId, action: "LOGOUT" });
  redirect(303, "/login");
};
