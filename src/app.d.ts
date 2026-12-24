// Tipe bersama SvelteKit: https://svelte.dev/docs/kit/types#app.d.ts
import type { CurrentUser } from "#lib/server/auth.js";

declare global {
  namespace App {
    interface Error {
      /** Kode kejadian, hanya ada pada error tak terduga (observability/observe.ts). Dicari Developer di /dev/error. */
      requestId?: string;
    }
    interface Locals {
      /** Kode kejadian permintaan ini. */
      requestId: string;
      /** `true` jika ada error tak terduga, walaupun status jawabannya 200. */
      failed?: boolean;
      /** Pengguna yang sedang login (diisi hooks.server.ts), atau `null`. */
      user: CurrentUser | null;
    }
    interface PageData {
      /**
       * Judul tab browser tanpa nama aplikasi, misalnya "Masuk". Diisi lewat `load` halaman (+page.ts);
       * kosong berarti nama aplikasi saja. Disusun di routes/+layout.svelte.
       */
      title?: string;
    }
  }
}

export {};
