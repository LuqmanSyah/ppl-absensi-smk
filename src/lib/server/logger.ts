// Logger aplikasi (pino), disalin dari src/lib/logger.ts. `import "server-only"` tidak perlu lagi:
// semua file di #lib/server/ otomatis ditolak SvelteKit jika terbawa ke kode browser.
import pino, { type LoggerOptions } from "pino";
import { recordError } from "./observability/error-log.js";
import { forwardLog } from "./observability/otel-log.js";
import { requestContext } from "./observability/request-context.js";
import { safeError } from "./observability/safe-error.js";
import { telemetryEnabled } from "./observability/telemetry-enabled.js";

const options: LoggerOptions = {
  level: process.env.LOG_LEVEL ?? (process.env.NODE_ENV === "production" ? "info" : "debug"),
  // Kode kejadian ditambahkan sendiri ke setiap baris log yang ditulis selama sebuah permintaan.
  mixin: () => ({ ...requestContext.getStore() }),
  // Tanpa ini, pino menulis semua kolom error, termasuk nilai query database (lihat safe-error.ts).
  serializers: { err: safeError },
  hooks: {
    // Semua `logger.error` (level 50) dan `logger.fatal` ikut tampil di panel Developer.
    logMethod(args, method, level) {
      if (level >= 50) recordError(args);
      method.apply(this, args);
    },
  },
};

/** Log selalu ditulis ke terminal. Jika pemantauan menyala, baris yang sama juga dikirim ke Grafana (OB-02). */
export const logger = telemetryEnabled
  ? pino(
      options,
      pino.multistream([
        { level: "trace", stream: pino.destination(1) },
        { level: "trace", stream: { write: forwardLog } },
      ]),
    )
  : pino(options);
