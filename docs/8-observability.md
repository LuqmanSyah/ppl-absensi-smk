# Memantau Aplikasi

Dokumen ini menjelaskan cara membaca metrik, log, dan trace di panel Developer (`/dev`) dan di Grafana, sampai ketemu penyebab sebuah masalah. Alasan memakai keduanya ada di `3-keputusan.md` (D-32 dan D-33). Ditulis untuk yang baru belajar.

- Baru pertama kali: baca bagian 1, nyalakan dengan bagian 2, lalu ikuti contoh di bagian 7.
- Bingung membaca satu tampilan: bagian 4 (metrik), 5 (log), atau 6 (trace).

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

## 3. Urutan Membaca

Mulai dari yang umum, lalu mengerucut:

1. **Metrik**: apakah ada masalah, di halaman mana, dan sejak kapan?
2. **Trace**: di permintaan itu, langkah mana yang bermasalah?
3. **Log**: apa persisnya pesan kesalahannya?

Sebelum pindah dari metrik ke trace dan log, persempit dulu rentang waktunya (bagian 4.4). Jika sudah punya kode kejadian dari pengguna, langsung mulai dari log.

| Data | Di panel `/dev` | Di Grafana |
|---|---|---|
| Metrik | **Ringkasan**: angka sejak aplikasi menyala | Grafik dari waktu ke waktu |
| Trace | Tidak ada | Tabel **Trace yang gagal** dan **Trace yang lambat** |
| Log | **Error**: hanya yang rusak, 100 terbaru | Bagian **Log**: semua permintaan |
| Siapa melakukan apa | **Aktivitas** | Tidak ada |

Contoh di bagian 4 sampai 6 berasal dari satu uji sungguhan pada 25 Desember 2026. Saat itu satu tabel sengaja dikunci sekitar satu detik, dan tabel izin sengaja dihilangkan sebentar.

## 4. Membaca Metrik

### 4.1 Median dan p95

Bayangkan 100 permintaan diurutkan dari yang tercepat. **Median (p50)** adalah urutan ke-50: yang dirasakan pengguna pada umumnya. **p95** adalah urutan ke-95: yang dirasakan pengguna yang paling lama menunggu. Bandingkan keduanya:

| Alamat | p95 | Median | Terlama | Dibuka | Artinya |
|---|---|---|---|---|---|
| `GET /siswa/riwayat` | 43 ms | 25 ms | 54 ms | 22 | Normal. Semua angkanya berdekatan |
| `POST /login` | 274 ms | 249 ms | 274 ms | 6 | Selalu lambat, dan memang wajar: pemeriksaan password sengaja dibuat berat |
| `GET /admin` | 820 ms | 18 ms | 820 ms | 13 | Biasanya cepat, tetapi pernah sangat lambat. Ini yang perlu diselidiki |

Lihat juga kolom **Dibuka**. Pada 13 permintaan, satu yang lambat sudah cukup untuk menaikkan p95. Jangan menyimpulkan dari data yang sedikit.

### 4.2 Bentuk grafik dan artinya

Rentang waktu diatur di kanan atas. Tanda **i** di samping judul berisi penjelasan setiap grafik.

| Yang terlihat | Kemungkinan | Lanjut ke |
|---|---|---|
| p50 dan p95 naik bersama | Semua halaman melambat: server atau database kewalahan | **Koneksi database** dan **Lama query database** |
| Hanya p95 yang naik | Sebagian halaman saja | **Halaman paling lambat**, lalu **Trace yang lambat** |
| Garis merah (Gagal) naik | Ada yang rusak | **Trace yang gagal** |
| Garis kuning (Ditolak) naik | Alamat salah atau akses ditolak. Bukan kerusakan aplikasi | **Log** |
| Garis hijau jatuh ke nol | Aplikasi mati, atau memang tidak ada yang memakai | Coba buka aplikasinya |
| **Antre** di atas nol | Semua koneksi database terpakai, permintaan lain menunggu giliran | **Trace yang lambat** |
| **RAM aplikasi** naik terus dan tidak pernah turun | Ada data yang menumpuk di memori | Bandingkan dengan rentang waktu yang lebih panjang |

### 4.3 Yang sering menipu

- **p95 menutupi kejadian yang jarang.** Saat uji, empat halaman butuh 0,8 sampai 1 detik karena query yang tertahan. Grafik **Lama query database (p95)** tetap di sekitar 7 ms, karena hanya 6 dari 3.316 query yang lambat. Jadi grafik yang tenang belum berarti aman. Cek juga tabel **Trace yang lambat**.
- **Grafik garis dan batang adalah perkiraan.** Naik turunnya benar, jumlahnya tidak pasti, terutama di rentang yang pendek. Kotak **Permintaan** dan **Gagal** dihitung dari log, jadi jumlahnya pasti.
- **Garis terputus bukan error.** Artinya tidak ada permintaan pada waktu itu.

### 4.4 Persempit waktu sebelum membaca trace dan log

Grafik menghitung semua data. Tabel trace hanya memuat **20 terbaru**, dan bagian **Log** hanya **200 terbaru**, dari rentang waktu yang dipilih. Sepuluh menit yang ramai bisa berisi 3.000 log, jadi awal kejadiannya tidak terlihat. Datanya masih tersimpan, hanya tidak dimuat.

1. Di grafik, cari titik tempat garis mulai naik.
2. Klik dan geser mouse dari sekitar 30 detik sebelum titik itu sampai sedikit sesudahnya. Semua panel ikut pindah ke rentang tersebut. Mulai lebih awal, karena garis bisa terlambat belasan detik dari kejadiannya.
3. Lihat jam di baris paling bawah pada tabel trace atau log. Jika masih jauh dari awal rentang, persempit lagi.
4. Baca dari baris **paling bawah**. Itu yang pertama terjadi.

Untuk kembali ke rentang sebelumnya, tekan tombol kembali di browser.

## 5. Membaca Log

### 5.1 Satu baris log

Setiap permintaan menulis satu baris. Permintaan yang rusak menulis satu baris lagi berisi penyebabnya:

```text
Waktu         Tingkat  Kode      Isi
00:05:15.144  INFO     75a081c4  500 GET /bk (43.1 ms)
00:05:15.143  ERROR    75a081c4  Error tak terduga: DrizzleQueryError relation "leave_requests" does not exist
```

Kode kejadiannya sama, jadi kedua baris itu milik permintaan yang sama. Baris terbaru ada di atas, dan hanya 200 yang dimuat (bagian 4.4).

| Tingkat | Di terminal | Artinya |
|---|---|---|
| INFO | `"level":30` | Catatan biasa |
| WARN | `"level":40` | Perlu diperhatikan, aplikasi masih jalan |
| ERROR | `"level":50` | Ada yang rusak |

| Status | Artinya |
|---|---|
| 200 | Berhasil |
| 303 | Berhasil, lalu diarahkan ke halaman lain, misalnya setelah login |
| 403, 404 | Tidak boleh dibuka, atau tidak ada. Bukan kerusakan aplikasi |
| 500 | Aplikasi rusak |

### 5.2 Menemukan penyebab di dalam error

Satu error sering membungkus error lain. **Penyebab aslinya yang paling dalam:**

- Di `/dev/error`: tulisan **Disebabkan oleh** yang paling bawah. Judul barisnya sudah memakai pesan ini.
- Di Grafana: klik barisnya, lalu baca `err_cause_message` dan `err_cause_code`. `err_message` hanya bungkusnya, berisi query yang gagal.

| Pesan | Artinya |
|---|---|
| `relation "..." does not exist` (42P01) | Tabelnya tidak ada. Biasanya migrasi belum dijalankan |
| `column "..." does not exist` (42703) | Kolomnya tidak ada. Penyebabnya biasanya sama |
| `ECONNREFUSED` | Database mati, atau alamatnya salah |
| `terminating connection due to administrator command` (57P01) | Database sedang dimatikan atau dinyalakan ulang |

Kode seperti 42P01 berasal dari PostgreSQL. Jika tidak ada di tabel ini, cari di internet dengan kata "PostgreSQL" di depannya.

Baris `at ...` menunjukkan letak error di kode. Untuk error database, isinya sering hanya nama paket (`drizzle-orm`, `pg-pool`), bukan file kita. Nama file halamannya dilihat di trace (bagian 6.2).

### 5.3 Mencari log tertentu di Grafana

Untuk satu kode kejadian, isi kotak **Kode kejadian** di kiri atas dashboard. Untuk pencarian lain, buka menu **Explore**, pilih **Loki**, tekan **Code**, lalu tempel salah satu isi di kolom kanan:

```text
Semua error                   {service_name="absensi-smk"} | severity_text="error"
Permintaan lebih dari 300 ms  {service_name="absensi-smk"} | ms > 300
Satu halaman                  {service_name="absensi-smk"} | route="/guru"
Satu pengguna                 {service_name="absensi-smk"} | userId="7"
Kata di dalam pesan error     {service_name="absensi-smk"} | err_cause_message =~ ".*leave_requests.*"
```

Mencari kata dengan `|= "leave_requests"`, seperti di banyak contoh internet, hasilnya kosong. Cara itu hanya mencari di kalimat utama ("Error tak terduga"), sedangkan pesan error disimpan di kolom terpisah.

## 6. Membaca Trace

### 6.1 Cara melihatnya

Ini trace halaman `/siswa` yang butuh 804 ms, disederhanakan:

```text
GET /siswa                       804 ms  ████████████████████
└─ authenticate                  804 ms  ████████████████████
   ├─ pg.query:SELECT              2 ms  ▏
   └─ resolve                    802 ms  ████████████████████
      └─ load                    801 ms  ████████████████████
         ├─ pg.query:SELECT      0,4 ms  ▏
         ├─ pg.query:SELECT      788 ms  ███████████████████    ← penyebabnya
         └─ 7 query lain       3–7 ms                       ▕
```

1. **Yang menjorok ke kanan adalah bagian dari baris di atasnya.** Lama di baris atas sudah mencakup semua yang di bawahnya, jadi jangan dijumlahkan.
2. **Posisi batang menunjukkan kapan langkah itu mulai.** Batang yang mulai di titik yang sama berjalan bersamaan. Batang yang bertangga berjalan satu per satu.
3. **Ikuti batang panjang sampai yang paling dalam.** Di contoh ini berhenti di satu query. Tujuh query sesudahnya cepat, dan hanya ikut menunggu.
4. **Untuk error, ikuti tanda merah sampai yang paling dalam.** Tombol **Go to span** langsung menuju ke sana.

Perhatikan satuannya: 1 s = 1.000 ms, dan 1 ms = 1.000 µs.

### 6.2 Nama langkah

| Nama | Artinya |
|---|---|
| `GET /siswa` | Seluruh permintaan |
| `...observeRequest` | Pencatat waktu. Abaikan, karena membungkus semuanya |
| `...authenticate` | Memeriksa login, lalu melanjutkan ke halaman. Karena itu batangnya hampir sepanjang permintaan |
| `sveltekit.resolve` | Menyiapkan halaman |
| `sveltekit.load` | Mengambil data halaman. Klik untuk melihat nama file kodenya di `sveltekit.load.node_id`, misalnya `src/routes/siswa/+page.server.ts` |
| `sveltekit.form_action` | Memproses form yang dikirim |
| `pg.query:SELECT absensi` | Satu query ke database `absensi`. Klik untuk melihat isinya di `db.query.text` |

### 6.3 Bentuk dan artinya

| Bentuk | Kemungkinan |
|---|---|
| Satu batang query yang panjang | Query itu berat, atau sedang menunggu tabel yang dikunci proses lain |
| Banyak batang query pendek yang bertangga | Halaman terlalu sering bolak-balik ke database, misalnya satu query untuk setiap siswa |
| `load` panjang, query di dalamnya pendek | Waktunya habis di kode aplikasi, atau menunggu giliran koneksi (cek **Antre**) |
| Satu batang query merah | Query itu gagal. Pesannya dilihat di log |

**Selalu bandingkan dengan trace yang normal.** Buka halaman yang sama saat sedang cepat. Jika query yang sama biasanya 5 ms, isinya tidak bermasalah, dan yang perlu dicari adalah apa yang menahannya saat itu.

Untuk mencari trace tertentu: menu **Explore**, pilih **Tempo**, tekan **TraceQL**, lalu tempel isi di kolom kanan:

```text
Semua permintaan ke satu halaman         { name = "GET /guru" }
Hanya yang lambat                        { name = "GET /siswa" && duration > 300ms }
Satu kode kejadian                       { .request_id = "75a081c4" }
Query lambat ke tabel tertentu           { .db.query.text =~ ".*leave_requests.*" && duration > 100ms }
Permintaan dengan lebih dari 20 langkah  { resource.service.name = "absensi-smk" } | count() > 20
```

Hasilnya dibatasi 20, dan **bukan** yang terbaru. Tambahkan ` with (most_recent=true)` di akhir untuk mendapat yang terbaru, atau naikkan **Limit** di bagian **Options**.

## 7. Dua Contoh Lengkap

**Pengguna mengirim kode kejadian `75a081c4`**

1. Cari kodenya di `/dev/error`. Penyebabnya langsung terbaca: `relation "leave_requests" does not exist`, di `GET /bk`.
2. Jika tidak ada di sana (aplikasi sudah dinyalakan ulang), isi kode itu di dashboard Grafana. Rentang waktunya harus mencakup saat kejadian.
3. Di bagian **Log**, klik baris merah, lalu tombol **Trace**.
4. Ikuti tanda merah sampai yang paling dalam untuk melihat query dan nama file halamannya.

**Pengguna mengeluh halamannya lambat**

1. Di `/dev`, cari halamannya di **Halaman paling lambat**. Bandingkan p95 dengan median: selalu lambat, atau hanya kadang-kadang?
2. Di Grafana, lihat **Lama jawaban**: sejak kapan, dan semua halaman atau hanya sebagian?
3. Persempit rentang waktu ke sekitar awal kejadian (bagian 4.4).
4. Buka salah satu **Trace yang lambat** untuk halaman itu, lalu ikuti batang yang panjang.
5. Bandingkan dengan trace halaman yang sama saat sedang cepat.

## 8. Yang Tidak Ikut Terkirim

- Isi form, cookie, password, dan isi jawaban halaman.
- Bagian alamat setelah tanda `?`, karena bisa berisi kode QR atau nama siswa yang dicari.
- Nilai di dalam query. Yang terlihat hanya bentuknya, misalnya `where "id" = $1`.
- Permintaan ke `/dev` dan `/healthz`, supaya alat pemantau tidak memantau dirinya sendiri.

Nomor pengguna (`userId`) dan perannya tetap ada di log, supaya masalah satu akun bisa ditelusuri.

Grafana bisa dibuka tanpa login. Karena itu alamatnya hanya bisa dibuka dari laptop yang menjalankannya, tidak dari jaringan maupun tunnel. **Jangan membuka port-nya ke luar, dan jangan memakai susunan ini di hosting sungguhan.**

## 9. Jika Tidak Ada Data

| Keadaan | Periksa |
|---|---|
| Dashboard kosong sama sekali | `OTEL_EXPORTER_OTLP_ENDPOINT` di `.env` terisi, dan aplikasi dinyalakan ulang sesudahnya |
| Masih kosong | Tambahkan `OTEL_LOG_LEVEL=info` di `.env`. Pesan gagal kirim muncul di terminal. Bawaannya disembunyikan, supaya log tidak penuh saat Grafana mati |
| Data lama tidak terlihat | Rentang waktu di kanan atas |
| Trace yang baru saja terjadi belum ada | Tunggu 5 sampai 20 detik |

Aplikasi tetap berjalan biasa walaupun Grafana mati. Data selama Grafana mati tidak tersimpan.

## 10. Letak Kodenya

| File | Isinya |
|---|---|
| `docker-compose.observability.yml` | Container Grafana dan alamat tujuan untuk aplikasi di Docker |
| `grafana/dashboards/absensi.json` | Isi dashboard. Perubahan dari layar Grafana tidak tersimpan ke sini: ekspor JSON-nya, lalu ganti isi file ini |
| `src/instrumentation.server.ts` | Dijalankan paling awal. Menyalakan pengiriman jika alamatnya diisi |
| `src/lib/server/observability/` | `telemetry.ts` (pengaturan pengiriman), `span-privacy.ts` (membuang data pribadi), `otel-log.ts` (meneruskan log), `observe.ts` (metrik per halaman) |
