// Membuang data pribadi dari trace sebelum dikirim. SvelteKit dan paket pencatat query menulis alamat lengkap dan
// pesan error apa adanya, sehingga kode QR, nama yang dicari, atau nilai query bisa ikut (lihat safe-error.ts).
import type { ReadableSpan } from "@opentelemetry/sdk-trace";
import { cleanMessage, stackFrames } from "./safe-error.js";

const withoutQuery = (url: string) => url.replace(/[?#].*$/s, "");

/** Mengubah isi span di tempat. Dipanggil setelah span selesai dan sebelum masuk antrean pengiriman. */
export function scrubSpan(span: Pick<ReadableSpan, "attributes" | "events" | "status">) {
  for (const [key, value] of Object.entries(span.attributes)) {
    // `http.url`, `url.full`, dan `sveltekit.*.result.location` (tujuan pengalihan halaman).
    if (typeof value === "string" && /(\.url|^url\..+|\.location)$/.test(key)) span.attributes[key] = withoutQuery(value);
  }

  let message: string | undefined;
  for (const { attributes } of span.events) {
    if (!attributes) continue;
    const text = attributes["exception.message"];
    const stack = attributes["exception.stacktrace"];
    if (typeof text !== "string") continue;
    if (typeof stack === "string") attributes["exception.stacktrace"] = stackFrames(stack, text) ?? "";
    // Untuk error PostgreSQL, `exception.type` berisi kodenya, misalnya 22P02.
    message = cleanMessage(text, String(attributes["exception.type"] ?? ""));
    attributes["exception.message"] = message;
  }
  // Pesan status menyalin pesan error yang sama, tanpa kodenya, jadi dipakai versi yang sudah dibersihkan.
  if (span.status.message) span.status.message = message ?? cleanMessage(span.status.message, undefined);
}
