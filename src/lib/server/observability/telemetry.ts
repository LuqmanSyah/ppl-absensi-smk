// OpenTelemetry (OB-02): mengirim trace, metrik, dan log ke alat pemantauan terpisah (Grafana, lihat
// docker-compose.observability.yml). Hanya diimpor oleh instrumentation.server.ts jika alamat tujuannya diisi, jadi
// tanpa itu tidak ada yang dikirim dan paketnya tidak dimuat ke RAM.
//
// File ini berjalan sebelum kode aplikasi, supaya `pg` sempat dibungkus. Jangan mengimpor db.ts atau logger.ts di sini.
import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-proto";
import { PgInstrumentation } from "@opentelemetry/instrumentation-pg";
import { startNodeSdk } from "@opentelemetry/sdk-node";
import { BatchSpanProcessor, ParentBasedSampler, SamplingDecision, type SpanProcessor } from "@opentelemetry/sdk-trace";
import { isMonitoring } from "./monitoring.js";
import { scrubSpan } from "./span-privacy.js";

/** Dipasang sebelum BatchSpanProcessor, jadi yang masuk antrean pengiriman sudah tanpa data pribadi. */
const privacy: SpanProcessor = {
  onStart() {},
  onEnd: scrubSpan,
  forceFlush: () => Promise.resolve(),
  shutdown: () => Promise.resolve(),
};

export function startTelemetry() {
  // Bawaan OpenTelemetry 60 detik. Dipercepat supaya hasil latihan cepat terlihat di grafik.
  process.env.OTEL_METRIC_EXPORT_INTERVAL ??= "15000";
  process.env.OTEL_SERVICE_NAME ??= "absensi-smk";
  // Bawaannya juga mengirim nama pengguna laptop, letak folder, dan perintah yang dijalankan.
  process.env.OTEL_NODE_RESOURCE_DETECTORS ??= "service";

  const sdk = startNodeSdk({
    // Tanpa ini, Grafana yang sedang mati membuat log penuh pesan gagal kirim. Untuk mencari masalah: OTEL_LOG_LEVEL=info.
    logLevel: process.env.OTEL_LOG_LEVEL ?? "none",
    spanProcessors: [privacy, new BatchSpanProcessor({ exporter: new OTLPTraceExporter() })],
    // Permintaan dari alat pemantau tidak dibuatkan trace. Bagian di dalam sebuah permintaan mengikuti induknya.
    sampler: new ParentBasedSampler({
      root: {
        shouldSample: (_context, _traceId, _name, _kind, attributes) => ({
          decision: isMonitoring(String(attributes["http.route"]))
            ? SamplingDecision.NOT_RECORD
            : SamplingDecision.RECORD_AND_SAMPLED,
        }),
        toString: () => "TanpaAlatPemantau",
      },
    }),
    instrumentations: [
      // Query di luar permintaan (misalnya pembersihan lampiran terjadwal) tidak dibuatkan trace sendiri. Waktu
      // menunggu koneksi tidak jadi span terpisah, supaya trace mudah dibaca; jumlah antreannya ada di metrik.
      new PgInstrumentation({ requireParentSpan: true, ignoreConnectSpans: true }),
    ],
  });

  // adapter-node mengirim kejadian ini setelah semua permintaan selesai dilayani. Data yang masih antre dikirim dulu.
  process.once("sveltekit:shutdown", () => void sdk.shutdown().catch(() => {}));
}
