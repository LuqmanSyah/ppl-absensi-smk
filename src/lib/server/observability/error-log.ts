// Error terbaru sejak aplikasi menyala, untuk panel Developer. Diisi logger.ts: semua yang dicatat dengan
// `logger.error` ikut masuk. Disimpan di RAM, bukan di database, supaya kegagalan database juga tercatat.
// Setelah aplikasi dinyalakan ulang daftarnya kosong; catatan lamanya tetap ada di log (`docker compose logs app`).
import { requestContext } from "./request-context.js";
import { RingBuffer } from "./ring-buffer.js";
import { safeError, type SafeError } from "./safe-error.js";

export type ErrorEntry = {
  /** Nomor urut sejak aplikasi menyala. */
  id: number;
  at: Date;
  /** Kosong jika terjadi di luar permintaan, misalnya pembersihan lampiran terjadwal. */
  requestId?: string;
  /** Kalimat yang ditulis pemanggil logger, misalnya "Gagal menyimpan audit log". */
  summary: string;
  error?: SafeError;
  method?: string;
  route?: string;
  userId?: number;
  role?: string;
};

const entries = new RingBuffer<ErrorEntry>(100);
let total = 0;

const text = (value: unknown) => (typeof value === "string" ? value : undefined);

/** `args` adalah argumen `logger.error(...)`: `(objek, pesan)` atau hanya `(pesan)`. */
export function recordError(args: readonly unknown[]) {
  const [first, second] = args;
  // pino menerima error langsung (`logger.error(err)`) maupun di dalam objek (`{ err }`).
  const fields = first instanceof Error ? { err: first } : ((first ?? {}) as Record<string, unknown>);
  total += 1;
  entries.push({
    id: total,
    at: new Date(),
    requestId: text(fields.requestId) ?? requestContext.getStore()?.requestId,
    summary: text(first) ?? text(second) ?? "Error tanpa keterangan",
    error: fields.err === undefined ? undefined : safeError(fields.err),
    method: text(fields.method),
    route: text(fields.route),
    userId: typeof fields.userId === "number" ? fields.userId : undefined,
    role: text(fields.role),
  });
}

export const recentErrors = () => entries.newestFirst();
export const errorTotal = () => total;
