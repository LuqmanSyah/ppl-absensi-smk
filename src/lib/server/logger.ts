// Logger aplikasi (pino), disalin dari src/lib/logger.ts. `import "server-only"` tidak perlu lagi:
// semua file di #lib/server/ otomatis ditolak SvelteKit jika terbawa ke kode browser.
import pino from "pino";
import { recordError } from "./observability/error-log.js";
import { requestContext } from "./observability/request-context.js";
import { safeError } from "./observability/safe-error.js";

export const logger = pino({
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
});
