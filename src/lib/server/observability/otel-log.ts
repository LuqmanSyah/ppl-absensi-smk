// Meneruskan baris log pino ke OpenTelemetry. Yang diteruskan adalah baris yang sudah jadi, jadi isi log di Grafana
// persis sama dengan `docker compose logs app`, termasuk data pribadi yang sudah dibuang. OpenTelemetry menambahkan
// trace_id dari permintaan yang sedang berjalan, sehingga dari log bisa langsung membuka trace-nya.
import { logs, SeverityNumber, type Attributes } from "@opentelemetry/api";

const SEVERITY: Record<number, [SeverityNumber, string]> = {
  10: [SeverityNumber.TRACE, "trace"],
  20: [SeverityNumber.DEBUG, "debug"],
  30: [SeverityNumber.INFO, "info"],
  40: [SeverityNumber.WARN, "warn"],
  50: [SeverityNumber.ERROR, "error"],
  60: [SeverityNumber.FATAL, "fatal"],
};

type LogLine = { level: number; time: number; msg?: string } & Attributes;

export function forwardLog(line: string) {
  const { level, time, msg, ...attributes } = JSON.parse(line) as LogLine;
  const [severityNumber, severityText] = SEVERITY[level] ?? [SeverityNumber.UNSPECIFIED, String(level)];
  logs.getLogger("pino").emit({ timestamp: time, severityNumber, severityText, body: msg, attributes });
}
