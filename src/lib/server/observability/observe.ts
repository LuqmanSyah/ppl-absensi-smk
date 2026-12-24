// Pencatatan setiap permintaan dan setiap error tak terduga. Dipasang di hooks.server.ts.
//
// Yang dicatat hanya pola alamat (misalnya `/admin/siswa/[id]`), bukan alamat lengkapnya: query bisa berisi kode QR
// atau nama yang dicari. Isi form, cookie, dan header juga tidak dicatat.
import { isHttpError, isRedirect } from "@sveltejs/kit";
import type { Handle, HandleServerError } from "@sveltejs/kit/hooks";
import { dev } from "$app/env";
import { logger } from "../logger.js";
import { newRequestId, requestContext } from "./request-context.js";
import { recordRequest } from "./request-stats.js";

const UNKNOWN_ROUTE = "(alamat tidak dikenal)";

/**
 * Pemeriksaan kesehatan (tiap 10 detik) dan panel Developer (memuat ulang sendiri) tidak ikut dihitung,
 * supaya angkanya menggambarkan pemakaian sekolah, bukan alat pemantaunya.
 */
const isMonitoring = (route: string) => route === "/healthz" || route === "/dev" || route.startsWith("/dev/");

/** Handle paling luar, supaya waktu membaca sesi login dan pengalihan halaman ikut terukur. */
export const observeRequest: Handle = ({ event, resolve }) => {
  const requestId = newRequestId();
  event.locals.requestId = requestId;
  const start = performance.now();

  return requestContext.run({ requestId }, async () => {
    let status = 500;
    try {
      const response = await resolve(event);
      // Data halaman yang gagal dimuat saat pindah halaman tetap berstatus 200, karena error-nya ada di dalam JSON.
      status = event.locals.failed ? 500 : response.status;
      response.headers.set("x-request-id", requestId);
      return response;
    } catch (thrown) {
      if (isRedirect(thrown) || isHttpError(thrown)) status = thrown.status;
      throw thrown;
    } finally {
      const sample = {
        method: event.request.method,
        route: event.route.id ?? UNKNOWN_ROUTE,
        status,
        ms: Math.round((performance.now() - start) * 10) / 10,
      };
      const monitoring = isMonitoring(sample.route);
      if (!monitoring) recordRequest(sample);
      logger[monitoring ? "debug" : "info"](
        { ...sample, userId: event.locals.user?.id, role: event.locals.user?.role },
        "Permintaan selesai",
      );
    }
  });
};

/** Error yang tidak ditangani. `error(404)` dan sejenisnya memang disengaja, jadi tidak dicatat sebagai error. */
export const observeError: HandleServerError = ({ kind, error, event }) => {
  if (kind !== "unknown") return;
  event.locals.failed = true;
  if (dev) console.error(error); // di laptop, bentuk aslinya lebih mudah dibaca daripada JSON
  const requestId = event.locals.requestId;
  logger.error(
    {
      err: error,
      requestId,
      method: event.request.method,
      route: event.route.id ?? UNKNOWN_ROUTE,
      userId: event.locals.user?.id,
      role: event.locals.user?.role,
    },
    "Error tak terduga",
  );
  // Ditampilkan di +error.svelte sebagai "Kode kejadian".
  return { requestId };
};
