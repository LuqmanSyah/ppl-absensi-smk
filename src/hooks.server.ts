// Pintu depan setiap request (MG-07), pengganti src/proxy.ts dan `cache()` di src/lib/dal.ts:
// pengguna dibaca sekali dari cookie sesi, lalu aturan pengalihan halaman diterapkan.
// Setiap `load` dan action tetap memanggil requireRole sendiri (aturan 1 di docs/6-catatan-programmer.md).
import { error, redirect } from "@sveltejs/kit";
import { sequence, type Handle, type ServerInit } from "@sveltejs/kit/hooks";
import { pathRedirect } from "#lib/server/access.js";
import { scheduleAttachmentCleanup } from "#lib/server/attachments.js";
import { loadCurrentUser } from "#lib/server/auth.js";
import { SESSION_COOKIE } from "#lib/server/jwt.js";
import { observeError, observeRequest } from "#lib/server/observability/observe.js";

// Contoh: node_modules/@fontsource-variable/plus-jakarta-sans/files/plus-jakarta-sans-latin-wght-normal.woff2
const LATIN_FONT = /-latin-wght-normal\.woff2$/;

/** Dijalankan sekali saat server menyala. I4-16: pembersihan lampiran izin setiap hari, tanpa cron. */
export const init: ServerInit = () => {
  scheduleAttachmentCleanup();
};

const authenticate: Handle = async ({ event, resolve }) => {
  // Karakter null di alamat (`%00`) ditolak PostgreSQL dan membuat halaman error 500, misalnya di kolom pencarian.
  // Isian form dibersihkan di skema zod (removeInvisible di #lib/validation/common.ts).
  if (event.url.href.includes("%00")) error(400, "Alamat halaman tidak valid.");

  event.locals.user = await loadCurrentUser(event.cookies.get(SESSION_COOKIE));

  // SvelteKit mengubah redirect ini menjadi bentuk yang benar untuk setiap jenis request, termasuk
  // action dari form `use:enhance`. Jadi berbeda dengan proxy.ts, action tidak perlu dikecualikan.
  // Kodenya 307 untuk GET, sama dengan `NextResponse.redirect()` di proxy.ts (diperiksa tes R-05 lewat
  // unduhan Excel). Kiriman form tetap 303, supaya browser membuka tujuannya dengan GET, bukan mengulang POST.
  const target = pathRedirect(event.url.pathname, event.locals.user);
  if (target) redirect(event.request.method === "GET" || event.request.method === "HEAD" ? 307 : 303, target);

  const response = await resolve(event, {
    // Seperti next/font di aplikasi lama: file font huruf latin ikut dimuat lebih awal, bersama JS dan CSS
    // (bawaan SvelteKit). File untuk huruf lain (latin-ext, vietnamese, dan seterusnya) hanya diunduh jika dipakai.
    // Tanpa ini, teks di dalam <select> tampil 1 piksel lebih rendah di Chrome (dicek lewat screenshot, MG-16).
    preload: (file) => (file.type === "font" ? LATIN_FONT.test(file.filename) : file.type === "js" || file.type === "css"),
  });

  // Halaman dan data milik pengguna yang login tidak disimpan browser. Tanpa ini, tombol Back setelah Keluar
  // masih menampilkan halaman lama (misalnya beranda siswa) dari cache, di komputer yang dipakai bergantian.
  if (event.locals.user && !response.headers.has("cache-control")) {
    response.headers.set("cache-control", "private, no-store");
  }
  return response;
};

/** Pencatatan dipasang paling luar, supaya permintaan yang dialihkan atau gagal di `authenticate` ikut tercatat. */
export const handle = sequence(observeRequest, authenticate);

export const handleError = observeError;
