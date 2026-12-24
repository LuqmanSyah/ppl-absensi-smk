// Bagian error yang aman ditulis ke log dan panel Developer.
//
// Drizzle menulis seluruh nilai query ke pesan error ("Failed query: ... params: ..."), dan PostgreSQL menaruh isi
// baris di `detail`. Nilainya bisa berupa hash password, alasan izin, atau koordinat siswa. Karena itu yang disimpan
// hanya jenis error, pesan tanpa nilai, kode, dan letaknya di kode. Kolom lain tidak ikut.

export type SafeError = { type: string; message: string; code?: string; stack?: string; cause?: SafeError };

const MAX_MESSAGE = 500;
const MAX_CAUSES = 3;

/** Pesan error tanpa nilai query dan tanpa isian pengguna. `code` adalah kode PostgreSQL, jika ada. */
export function cleanMessage(message: string, code: string | undefined) {
  let text = message.split("\nparams:")[0];
  // Kode 22xxx: isian yang bentuknya salah. PostgreSQL mengutip isiannya di akhir pesan,
  // misalnya `invalid input syntax for type integer: "..."`.
  if (code?.startsWith("22")) text = text.replace(/"[\s\S]*"/, '"…"');
  return text.length > MAX_MESSAGE ? `${text.slice(0, MAX_MESSAGE)}…` : text;
}

/** Baris "at ..." saja. Bagian awal stack mengulang pesan error, jadi dibuang dulu. */
export function stackFrames(stack: string, message: string) {
  const start = message ? stack.indexOf(message) : -1;
  const frames = stack.slice(start < 0 ? 0 : start + message.length).split("\n");
  return (
    frames
      .filter((line) => /^\s+at /.test(line))
      .map((line) => line.trim())
      .join("\n") || undefined
  );
}

export function safeError(value: unknown, depth = 0): SafeError {
  // Selain Error, isinya tidak diketahui, jadi hanya jenisnya yang dicatat.
  if (!(value instanceof Error)) return { type: typeof value, message: "Yang dilempar bukan objek Error" };
  const rawCode = (value as { code?: unknown }).code;
  const code = typeof rawCode === "string" ? rawCode : undefined;
  return {
    type: value.name,
    // Koneksi database yang ditolak berupa AggregateError tanpa pesan, hanya kode ECONNREFUSED.
    message: cleanMessage(value.message, code) || code || value.name,
    code,
    stack: value.stack ? stackFrames(value.stack, value.message) : undefined,
    cause: value.cause !== undefined && depth < MAX_CAUSES ? safeError(value.cause, depth + 1) : undefined,
  };
}
