// Pencatatan setiap permintaan dan setiap error tak terduga. Dipasang di hooks.server.ts.
//
// Yang dicatat hanya pola alamat (misalnya `/admin/siswa/[id]`), bukan alamat lengkapnya: query bisa berisi kode QR
// atau nama yang dicari. Isi form, cookie, dan header juga tidak dicatat.
import { metrics, SpanStatusCode, ValueType } from "@opentelemetry/api";
import { isHttpError, isRedirect } from "@sveltejs/kit";
import type { Handle, HandleServerError } from "@sveltejs/kit/hooks";
import { dev } from "$app/env";
import { logger } from "../logger.js";
import { isMonitoring } from "./monitoring.js";
import { newRequestId, requestContext } from "./request-context.js";
import { recordRequest } from "./request-stats.js";

const UNKNOWN_ROUTE = "(alamat tidak dikenal)";

// Metrik untuk Grafana. Nama, satuan, dan batas kelompoknya mengikuti standar OpenTelemetry, jadi dashboard bawaan
// Grafana untuk HTTP juga bisa membacanya. Tanpa OTEL_EXPORTER_OTLP_ENDPOINT, keduanya tidak melakukan apa-apa.
const meter = metrics.getMeter("absensi-smk");
const requestDuration = meter.createHistogram("http.server.request.duration", {
  unit: "s",
  description: "Lama permintaan diproses di server",
  advice: { explicitBucketBoundaries: [0.005, 0.01, 0.025, 0.05, 0.075, 0.1, 0.25, 0.5, 0.75, 1, 2.5, 5, 7.5, 10] },
});
meter
  .createObservableGauge("process.memory.usage", { unit: "By", description: "RAM aplikasi", valueType: ValueType.INT })
  .addCallback((result) => result.observe(process.memoryUsage().rss));

/** Handle paling luar, supaya waktu membaca sesi login dan pengalihan halaman ikut terukur. */
export const observeRequest: Handle = ({ event, resolve }) => {
  const requestId = newRequestId();
  event.locals.requestId = requestId;
  const start = performance.now();
  // Bawaan SvelteKit menamai semua trace "sveltekit.handle.root", sehingga sulit dibedakan di daftar.
  const { root } = event.tracing;
  root.updateName(`${event.request.method} ${event.route.id ?? UNKNOWN_ROUTE}`);
  // Kode kejadian yang dilihat pengguna bisa dicari di Grafana sebagai { .request_id = "..." }.
  root.setAttribute("request_id", requestId);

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
      if (!monitoring) {
        recordRequest(sample);
        requestDuration.record(sample.ms / 1000, {
          "http.request.method": sample.method,
          "http.route": sample.route,
          "http.response.status_code": status,
        });
      }
      root.setAttribute("http.response.status_code", status);
      if (status >= 500) root.setStatus({ code: SpanStatusCode.ERROR });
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
