// Dijalankan SvelteKit sekali, sebelum kode aplikasi lain dimuat (juga di `bun run dev`).
// Tanpa OTEL_EXPORTER_OTLP_ENDPOINT, aplikasi berjalan seperti biasa dan tidak mengirim apa pun.
import { telemetryEnabled } from "#lib/server/observability/telemetry-enabled.js";

if (telemetryEnabled) {
  const { startTelemetry } = await import("#lib/server/observability/telemetry.js");
  startTelemetry();
}
