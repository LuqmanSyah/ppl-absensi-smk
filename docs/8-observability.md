# Memantau Aplikasi dengan Grafana

Dokumen ini menjelaskan cara menyalakan Grafana, membaca isinya, dan menelusuri satu error sampai ke penyebabnya. Alasan memakai Grafana ada di `3-keputusan.md` (D-33). Bagian 1 dan 3 bisa dibaca siapa saja, sisanya untuk programmer.

## 1. Apa yang Dilihat

Aplikasi mencatat tiga jenis data. Masing-masing menjawab pertanyaan yang berbeda.

| Jenis | Menjawab | Contoh |
|---|---|---|
| **Metrik**: angka dari waktu ke waktu | Apakah ada masalah? Sejak kapan? | Lama jawaban naik dari 50 ms menjadi 2 detik sejak pukul 09.10 |
| **Trace**: perjalanan satu permintaan | Bagian mana yang bermasalah? | Halaman `/guru` butuh 2 detik, dan 1,9 detik di antaranya menunggu satu query database |
| **Log**: catatan kejadian | Apa persisnya yang terjadi? | `relation "leave_requests" does not exist` |

Trace tersusun dari **span**. Satu span adalah satu langkah, misalnya memeriksa login, mengambil data halaman, atau satu query database. Panjang batangnya menunjukkan lamanya.

Panel `/dev` (D-32) dan Grafana saling melengkapi. Panel `/dev` selalu ada, tetapi datanya hilang setiap kali aplikasi dinyalakan ulang. Grafana harus dinyalakan sendiri, tetapi menyimpan riwayat dan bisa menunjukkan setiap query.

## 2. Menyalakan

Grafana tidak menyala bersama aplikasi. Unduhan pertamanya besar: sekitar 3,8 GB di disk. Saat dipakai, RAM-nya 0,5 sampai 1,6 GB.

**Cara A: aplikasi dari `bun run dev`.** Isi baris ini di `.env`:

```bash
OTEL_EXPORTER_OTLP_ENDPOINT="http://localhost:4318"
```

Lalu jalankan:

```bash
bun run grafana:up     # tunggu sekitar 30 detik
bun run dev
```

**Cara B: semuanya di Docker.** `.env` tidak perlu diubah.

```bash
bun run docker:observability
```

Buka [http://localhost:3001](http://localhost:3001). Tidak perlu login, dan dashboard **Absensi SMK** langsung tampil. Data baru muncul 5 sampai 20 detik setelah halaman aplikasi dibuka.

| Ingin | Perintah |
|---|---|
| Mematikan Grafana, datanya tetap tersimpan | `bun run grafana:down` |
| Mematikan semua container | `bun run docker:down` |
| Kembali ke Docker tanpa pemantauan | `bun run grafana:down`, lalu `bun run docker:up` |
| Memakai port lain untuk Grafana | Isi `GRAFANA_PORT=3005` di `.env` |

## 3. Membaca Dashboard

Rentang waktunya diatur di kanan atas. Tanda **i** di samping setiap judul berisi penjelasannya.

| Bagian | Yang diperhatikan |
|---|---|
| Empat angka di atas | **Gagal** seharusnya nol. Angka merah berarti ada halaman yang rusak |
| Permintaan per menit | Garis merah (gagal) naik, atau garis hijau tiba-tiba jatuh ke nol |
| Lama jawaban | **p50** naik berarti semua halaman melambat. Hanya **p95** yang naik berarti sebagian halaman saja |
| Halaman paling lambat | `/login` selalu lambat, karena pemeriksaan password sengaja dibuat berat |
| Lama query dan koneksi database | Query melambat, atau **Antre** di atas nol: database tidak sanggup mengikuti |
| Trace yang gagal dan yang lambat | Pintu masuk untuk mencari penyebab (bagian 4) |
| Log | Sama dengan log di terminal |

Kotak **Permintaan** dan **Gagal** dihitung dari log, jadi jumlahnya pasti. Grafik garis dan batang berasal dari metrik. Bentuk naik turunnya benar, tetapi jumlahnya perkiraan, terutama di rentang waktu yang pendek.

## 4. Dari Kode Kejadian ke Penyebabnya

Contoh: seorang guru mengirim foto layar "Terjadi kesalahan, kode kejadian: `efc42778`".

1. Isi kode itu di kotak **Kode kejadian** di kiri atas dashboard. Pastikan rentang waktunya mencakup saat kejadian.
2. Gulir ke bagian **Log**. Baris merah menyebut jenis error-nya.
3. Klik baris itu, lalu tombol **Trace**. Seluruh perjalanan permintaan itu terbuka.
4. Cari span bertanda merah yang letaknya paling dalam. Itulah sumbernya. Klik untuk melihat query-nya.

Untuk halaman yang lambat, mulai dari tabel **Trace yang lambat**, klik kodenya, lalu cari batang yang paling panjang:

- Satu batang query yang panjang: query itu yang lambat.
- Banyak batang query pendek yang berurutan: halaman terlalu sering bolak-balik ke database.
- Batang halaman panjang, tetapi query di dalamnya pendek: waktunya habis di kode aplikasi, atau menunggu giliran koneksi database (lihat garis **Antre**).

## 5. Yang Tidak Ikut Terkirim

- Isi form, cookie, password, dan isi jawaban halaman.
- Bagian alamat setelah tanda `?`, karena bisa berisi kode QR atau nama siswa yang dicari.
- Nilai di dalam query. Yang terlihat hanya bentuknya, misalnya `where "id" = $1`.
- Permintaan ke `/dev` dan `/healthz`, supaya alat pemantau tidak memantau dirinya sendiri.

Nomor pengguna (`userId`) dan perannya tetap ada di log, supaya masalah satu akun bisa ditelusuri.

Grafana bisa dibuka tanpa login. Karena itu alamatnya hanya bisa dibuka dari laptop yang menjalankannya, tidak dari jaringan maupun tunnel. **Jangan membuka port-nya ke luar, dan jangan memakai susunan ini di hosting sungguhan.**

## 6. Jika Tidak Ada Data

| Keadaan | Periksa |
|---|---|
| Dashboard kosong sama sekali | `OTEL_EXPORTER_OTLP_ENDPOINT` di `.env` terisi, dan aplikasi dinyalakan ulang sesudahnya |
| Masih kosong | Tambahkan `OTEL_LOG_LEVEL=info` di `.env`. Pesan gagal kirim muncul di terminal. Bawaannya disembunyikan, supaya log tidak penuh saat Grafana mati |
| Data lama tidak terlihat | Rentang waktu di kanan atas |
| Trace yang baru saja terjadi belum ada | Tunggu 5 sampai 20 detik |

Aplikasi tetap berjalan biasa walaupun Grafana mati. Data selama Grafana mati tidak tersimpan.

## 7. Letak Kodenya

| File | Isinya |
|---|---|
| `docker-compose.observability.yml` | Container Grafana dan alamat tujuan untuk aplikasi di Docker |
| `grafana/dashboards/absensi.json` | Isi dashboard. Perubahan dari layar Grafana tidak tersimpan ke sini: ekspor JSON-nya, lalu ganti isi file ini |
| `src/instrumentation.server.ts` | Dijalankan paling awal. Menyalakan pengiriman jika alamatnya diisi |
| `src/lib/server/observability/` | `telemetry.ts` (pengaturan pengiriman), `span-privacy.ts` (membuang data pribadi), `otel-log.ts` (meneruskan log), `observe.ts` (metrik per halaman) |
