/** `true` jika data pemantauan dikirim ke luar aplikasi. Nilai kosong (`OTEL_...=`) sama dengan tidak diisi. */
export const telemetryEnabled = Boolean(process.env.OTEL_EXPORTER_OTLP_ENDPOINT);
