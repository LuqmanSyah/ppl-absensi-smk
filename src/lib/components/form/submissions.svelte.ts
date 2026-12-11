// Nomor kiriman form terakhir di browser ini, dipakai bersama oleh ActionForm, ConfirmActionButton, dan pesan
// hijau di atas halaman (flash-message.svelte).
//
// Satu halaman bisa punya beberapa form, dan setiap form menyimpan pesan hasilnya sendiri. Tanpa nomor ini, pesan
// form yang dikirim lebih dulu tetap tampil setelah form lain dikirim, sehingga di layar ada pesan merah lama dan
// pesan berhasil yang baru sekaligus (catatan uji 7 Desember 2026). Pesan hanya ditampilkan jika berasal dari
// kiriman terakhir.
//
// Nilainya hanya berubah di browser (saat form dikirim), jadi aman dipakai bersama di server.
let latest = $state(0);

export const formSubmissions = {
  /** Nomor kiriman terakhir. */
  get latest() {
    return latest;
  },
  /** Dipanggil tepat sebelum sebuah form dikirim. Hasilnya disimpan bersama pesan hasil form itu. */
  next() {
    return ++latest;
  },
};
