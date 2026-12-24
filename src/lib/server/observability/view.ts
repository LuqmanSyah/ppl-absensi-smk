// Bentuk data untuk halaman panel Developer. Waktu diformat di server, karena zona waktu sekolah hanya ada di server.
import { ROLE_LABEL } from "#lib/roles.js";
import type { Role } from "#lib/enums.js";
import { formatDate, formatTime } from "#lib/time.js";
import { config } from "../config.js";
import type { ErrorEntry } from "./error-log.js";
import type { SafeError } from "./safe-error.js";

/** "24 Des 2026, 14:05:09" */
export function formatMoment(at: Date) {
  const date = formatDate(at, config.timezone, { weekday: undefined, month: "short" });
  return `${date}, ${formatTime(at, config.timezone, { seconds: true })}`;
}

/** Error beserta penyebabnya, dari yang paling luar. Penyebab asli biasanya yang terakhir. */
function chainOf(error: SafeError | undefined) {
  const chain: Omit<SafeError, "cause">[] = [];
  for (let e = error; e; e = e.cause) chain.push({ type: e.type, message: e.message, code: e.code, stack: e.stack });
  return chain;
}

export function errorView(entry: ErrorEntry) {
  return {
    id: entry.id,
    atText: formatMoment(entry.at),
    requestId: entry.requestId ?? null,
    summary: entry.summary,
    place: entry.route ? `${entry.method} ${entry.route}` : null,
    userText: entry.userId ? `${ROLE_LABEL[entry.role as Role] ?? "Pengguna"} #${entry.userId}` : null,
    chain: chainOf(entry.error),
  };
}
