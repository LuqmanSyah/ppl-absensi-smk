<script lang="ts">
  import ArrowRightLeft from "@lucide/svelte/icons/arrow-right-left";
  import Bug from "@lucide/svelte/icons/bug";
  import ChevronRight from "@lucide/svelte/icons/chevron-right";
  import ShieldAlert from "@lucide/svelte/icons/shield-alert";
  import Users from "@lucide/svelte/icons/users";
  import AutoRefresh from "#lib/components/attendance/auto-refresh.svelte";
  import StatTile from "#lib/components/attendance/stat-tile.svelte";
  import { EmptyRow } from "#lib/components/data-list/index.js";
  import PageHeader from "#lib/components/page-header.svelte";
  import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "#lib/components/ui/table/index.js";
  import ErrorList from "./error-list.svelte";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();

  const number = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 });
  const ms = (value: number) => `${number.format(value)} ms`;
  const system = $derived([
    { label: "Menyala sejak", value: data.startedText },
    { label: "RAM aplikasi", value: `${number.format(data.memoryMb)} MB` },
    { label: "Jawaban database", value: ms(data.database.pingMs) },
    { label: "Ukuran database", value: `${number.format(data.database.sizeMb)} MB` },
    {
      label: "Koneksi database",
      value: `${data.database.connections} dari ${data.database.maxConnections}${data.database.waiting ? `, ${data.database.waiting} mengantre` : ""}`,
    },
  ]);
</script>

<div class="flex flex-col gap-6">
  <AutoRefresh seconds={10} />
  <PageHeader
    title="Ringkasan"
    description="Kondisi aplikasi sejak terakhir dinyalakan · data diperbarui otomatis setiap 10 detik"
  />

  <div class="flex flex-col gap-3">
    <div class="grid grid-cols-2 gap-3 lg:grid-cols-4" data-testid="dev-stats">
      <StatTile label="Permintaan" value={data.totals.requests} icon={ArrowRightLeft} tone="primary" />
      <StatTile label="Error" value={data.totals.errors} icon={Bug} tone="danger" />
      <StatTile label="Login gagal 24 jam" value={data.totals.failedLogins} icon={ShieldAlert} tone="warning" />
      <StatTile label="Akun sedang login" value={data.totals.online} icon={Users} tone="info" />
    </div>
    <dl class="surface grid gap-x-6 gap-y-2 px-4 py-3 text-sm sm:grid-cols-2 lg:grid-cols-3" data-testid="dev-system">
      {#each system as s (s.label)}
        <div class="flex items-baseline justify-between gap-3">
          <dt class="text-muted-foreground">{s.label}</dt>
          <dd class="text-right font-semibold tabular-nums">{s.value}</dd>
        </div>
      {/each}
    </dl>
  </div>

  <section class="flex flex-col gap-3" aria-labelledby="slow-heading">
    <div>
      <h2 id="slow-heading" class="text-lg font-semibold">Halaman paling lambat</h2>
      <p class="text-sm text-muted-foreground">
        {#if data.routeCount > data.routes.length}{data.routes.length} dari {data.routeCount} alamat,{:else}Semua alamat,{/if}
        dihitung dari {number.format(data.sampleCount)} permintaan terakhir.
      </p>
    </div>
    <div class="surface overflow-x-auto">
      <Table data-testid="slow-routes">
        <TableHeader>
          <TableRow>
            <TableHead>Alamat</TableHead>
            <TableHead class="text-right">p95</TableHead>
            <TableHead class="text-right">Median</TableHead>
            <TableHead class="text-right">Terlama</TableHead>
            <TableHead class="text-right">Dibuka</TableHead>
            <TableHead class="text-right">Error</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {#if data.routes.length === 0}<EmptyRow colSpan={6}>Belum ada halaman yang dibuka.</EmptyRow>{/if}
          {#each data.routes as r (r.key)}
            <TableRow>
              <TableCell class="font-mono"><span class="text-muted-foreground">{r.method}</span> {r.route}</TableCell>
              <TableCell class="text-right font-semibold tabular-nums">{ms(r.p95Ms)}</TableCell>
              <TableCell class="text-right tabular-nums">{ms(r.medianMs)}</TableCell>
              <TableCell class="text-right tabular-nums">{ms(r.maxMs)}</TableCell>
              <TableCell class="text-right tabular-nums">{number.format(r.count)}</TableCell>
              <TableCell class={["text-right tabular-nums", r.errors > 0 && "font-semibold text-destructive"]}>
                {r.errors}
              </TableCell>
            </TableRow>
          {/each}
        </TableBody>
      </Table>
    </div>
    <details class="group text-sm">
      <summary
        class="inline-flex min-h-11 cursor-pointer list-none items-center gap-1 font-medium text-muted-foreground hover:text-foreground [&::-webkit-details-marker]:hidden"
      >
        <ChevronRight class="size-4 transition-transform group-open:rotate-90" aria-hidden="true" />
        Cara membaca tabel ini
      </summary>
      <p class="surface p-4">
        <strong>Median</strong>: separuh permintaan selesai dalam waktu ini. <strong>p95</strong>: 95 dari 100 permintaan selesai
        dalam waktu ini, jadi menggambarkan pengguna yang paling lama menunggu. Rata-rata tidak dipakai, karena satu permintaan
        yang sangat lambat bisa tersembunyi di dalamnya. Waktu dihitung di server, belum termasuk perjalanan lewat internet. Panel
        ini sendiri dan pemeriksaan kesehatan Docker tidak ikut dihitung.
      </p>
    </details>
  </section>

  <section class="flex flex-col gap-3" aria-labelledby="error-heading">
    <div class="flex items-baseline justify-between gap-2">
      <h2 id="error-heading" class="text-lg font-semibold">Error terbaru</h2>
      <a href="/dev/error" class="text-sm font-medium text-primary underline-offset-4 hover:underline">Lihat semua</a>
    </div>
    <ErrorList errors={data.errors}>Belum ada error sejak aplikasi menyala.</ErrorList>
  </section>
</div>
