<script lang="ts" module>
  /** Arti kolom yang tidak jelas dari namanya. Ditaruh di bagian lipat agar tidak memenuhi layar. */
  /** D-28: arti kolom rekap harian (absen harian wali kelas). */
  const DAILY_NOTES: [string, string][] = [
    ["Hadir, Terlambat", "Absen pagi. Terlambat jika lewat dari jam masuk ditambah batas terlambat."],
    ["Menunggu", "Tidak absen pagi dan izinnya belum dikonfirmasi wali kelas. Menjadi Alpa jika ditolak."],
    ["Alpa", "Absen harian dibuka, tetapi siswa tidak absen pagi dan tidak ada izin, sakit, dispensasi, atau PKL."],
    ["Tidak absen pulang", "Absen pagi tetapi tidak absen pulang. Tidak mengurangi persentase."],
    ["Kehadiran", "(Hadir + Terlambat + Dispensasi) dibagi jumlah hari absen harian dibuka, tanpa hari PKL."],
  ];

  const COLUMN_NOTES: [string, string][] = [
    ["Menunggu", "Tidak absen dan izinnya belum dikonfirmasi wali kelas. Menjadi Alpa jika ditolak."],
    ["Alpa", "Tidak absen dan tidak ada izin, sakit, atau dispensasi."],
    ["Tidak selesai", "Hadir tetapi tidak absen selesai. Tidak mengurangi persentase."],
    ["Manual", "Kehadiran yang ditandai guru."],
    ["PKL", "Pelajaran saat siswa PKL. Tidak dihitung hadir maupun tidak hadir. Kolom ini hanya muncul jika ada siswa PKL."],
    ["Kehadiran", "(Hadir + Terlambat + Dispensasi) dibagi jumlah sesi, tanpa sesi saat PKL."],
    [
      "Hari izin, Hari sakit",
      "Dihitung per hari untuk rapor: hari sekolah kelas itu yang tertutup izin/sakit yang disetujui, tanpa hari libur dan tanpa hari siswa tetap hadir.",
    ],
  ];

  const BASE_COLS = [
    "Hadir",
    "Terlambat",
    "Izin",
    "Sakit",
    "Dispensasi",
    "PKL",
    "Menunggu",
    "Alpa",
    "Tidak selesai",
    "Manual",
    "Kehadiran",
    "Hari izin",
    "Hari sakit",
  ];
</script>

<script lang="ts">
  // Tabel rekap per siswa untuk satu kelas (class-report-table.tsx). Dipakai Admin TU, wali kelas, dan Guru BK.
  import ChevronRight from "@lucide/svelte/icons/chevron-right";
  import Download from "@lucide/svelte/icons/download";
  import Filter from "@lucide/svelte/icons/filter";
  import Search from "@lucide/svelte/icons/search";
  import X from "@lucide/svelte/icons/x";
  import { SvelteSet } from "svelte/reactivity";
  import { needsAttention, type AttentionThresholds } from "#lib/attendance/report-rules.js";
  import { TablePagination } from "#lib/components/data-list/index.js";
  import { Badge } from "#lib/components/ui/badge/index.js";
  import { buttonVariants } from "#lib/components/ui/button/index.js";
  import { Input } from "#lib/components/ui/input/index.js";
  import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "#lib/components/ui/table/index.js";
  import type { ClassReport } from "#lib/server/attendance/report.js";
  import { cn } from "#lib/utils.js";

  let {
    report,
    studentHref,
    attention,
    desktopPageSize,
    mobilePageSize,
    pageSizeOptions,
    excelHref,
    showColumnFilter = false,
    cardLayout = false,
  }: {
    report: ClassReport;
    studentHref: (studentId: number) => string;
    /** Jika diisi, siswa yang melewati batas "perlu perhatian" diberi tanda. */
    attention?: AttentionThresholds;
    /** Jika diisi, daftar siswa dibagi per halaman (desktop dan HP). */
    desktopPageSize?: number;
    mobilePageSize?: number;
    /** Pilihan batas baris per halaman (misalnya `[10, 20, 50]`). */
    pageSizeOptions?: number[];
    /** Jika diisi, tampilkan tombol Unduh Rekap (Excel) di toolbar tabel. */
    excelHref?: string;
    /** Jika true, tampilkan tombol Filter Kolom di desktop. */
    showColumnFilter?: boolean;
    /** Jika true, satukan toolbar, tabel, dan paginasi dalam satu kartu putih pada layar desktop. */
    cardLayout?: boolean;
  } = $props();

  const t = $derived(report.totals);
  // D-27: kolom PKL hanya muncul jika ada siswa PKL pada periode ini, supaya tabel biasa tetap muat di laptop.
  const hasPkl = $derived(t.PKL > 0);
  // D-28: rekap harian tidak punya kolom per hari (Izin dan Sakit sudah per hari), dan absen keduanya disebut absen pulang.
  const daily = $derived(report.kind === "HARIAN");
  const ALL_COLS = $derived(
    BASE_COLS.filter((c) => (hasPkl || c !== "PKL") && !(daily && c.startsWith("Hari "))).map((c) =>
      daily && c === "Tidak selesai" ? "Tidak absen pulang" : c,
    ),
  );
  const hiddenCols = new SvelteSet<string>();
  const showCol = (col: string) => !hiddenCols.has(col);
  const COLS = $derived(ALL_COLS.filter(showCol));
  function toggleCol(col: string) {
    if (hiddenCols.has(col)) hiddenCols.delete(col);
    else hiddenCols.add(col);
  }
  const percent = (value: number | null) => (value === null ? "-" : `${value}%`);

  let query = $state("");
  const normalizedQuery = $derived(query.trim().toLowerCase());
  const filteredRows = $derived(
    normalizedQuery
      ? report.rows.filter((r) => r.name.toLowerCase().includes(normalizedQuery) || r.nis.toLowerCase().includes(normalizedQuery))
      : report.rows,
  );

  type Counts = ClassReport["totals"];

  function primaryStats(c: Counts) {
    return [
      { label: "Hadir", value: c.HADIR, danger: false },
      { label: "Telat", value: c.TERLAMBAT, danger: false },
      { label: "Izin", value: c.IZIN, danger: false },
      { label: "Sakit", value: c.SAKIT, danger: false },
      { label: "Alpa", value: c.ALPA, danger: c.ALPA > 0 },
    ];
  }

  function extraStats(c: Counts) {
    return [
      { label: "Dispensasi", value: c.DISPENSASI },
      ...(hasPkl ? [{ label: "PKL", value: c.PKL }] : []),
      { label: "Menunggu", value: c.MENUNGGU },
      { label: daily ? "Tidak pulang" : "Tidak selesai", value: c.tidakSelesai },
      { label: "Manual", value: c.manual },
      ...(daily
        ? []
        : [
            { label: "Hari izin", value: c.hariIzin },
            { label: "Hari sakit", value: c.hariSakit },
          ]),
    ];
  }
</script>

{#snippet reportViews(visibleRows: ClassReport["rows"])}
  <!-- Tampilan HP: kartu vertikal ringkas agar tidak perlu menggeser 14 (atau 15) kolom ke samping. -->
  <div class="flex flex-col gap-3 md:hidden">
    {#if report.rows.length === 0}
      <div class="surface px-4 py-8 text-center text-sm text-muted-foreground">Tidak ada siswa aktif di kelas ini.</div>
    {:else}
      {#if !normalizedQuery}
        {@const totalExtras = extraStats(t)}
        {@const nonZeroTotalExtras = totalExtras.filter((s) => s.value > 0)}
        <section class="surface bg-muted/35 p-3.5" aria-label="Total kelas">
          <div class="flex items-center justify-between gap-3">
            <div>
              <p class="text-sm font-semibold">Total Kelas</p>
              <p class="text-xs text-muted-foreground">{report.rows.length} siswa</p>
            </div>
            <div class="rounded-lg bg-card px-2.5 py-1 text-right ring-1 ring-border">
              <span class="block text-[10px] leading-tight text-muted-foreground">Kehadiran</span>
              <span class="text-sm font-bold tabular-nums">{percent(t.percent)}</span>
            </div>
          </div>
          <div class="mt-3 grid grid-cols-5 gap-1.5 rounded-lg bg-card p-2 text-center ring-1 ring-border/70">
            {#each primaryStats(t) as stat (stat.label)}
              <div>
                <span class="block text-[11px] text-muted-foreground">{stat.label}</span>
                <span class="text-sm font-semibold tabular-nums {stat.danger ? 'text-destructive' : ''}">{stat.value}</span>
              </div>
            {/each}
          </div>
          <details class="group mt-2.5">
            <summary
              class="flex min-h-9 cursor-pointer list-none items-center justify-between gap-2 text-xs font-medium text-muted-foreground hover:text-foreground [&::-webkit-details-marker]:hidden"
            >
              <span class="inline-flex items-center gap-1">
                <ChevronRight class="size-3.5 transition-transform group-open:rotate-90" aria-hidden="true" />
                Rincian lainnya
              </span>
              {#if nonZeroTotalExtras.length > 0}
                <span class="truncate text-[11px] tabular-nums">
                  {nonZeroTotalExtras.map((s) => `${s.label} ${s.value}`).join(" · ")}
                </span>
              {/if}
            </summary>
            <div class="mt-2 grid grid-cols-3 gap-2 rounded-lg bg-card p-2.5 text-center ring-1 ring-border/70">
              {#each totalExtras as stat (stat.label)}
                <div>
                  <span class="block text-[11px] text-muted-foreground">{stat.label}</span>
                  <span class="text-xs font-semibold tabular-nums">{stat.value}</span>
                </div>
              {/each}
            </div>
          </details>
        </section>
      {/if}

      {#if filteredRows.length === 0}
        <div class="surface px-4 py-8 text-center text-sm text-muted-foreground">
          Tidak ada siswa yang cocok dengan "{query.trim()}".
        </div>
      {/if}

      {#each visibleRows as r (r.id)}
        {@const flagged = attention && needsAttention(r.counts, attention).length > 0}
        {@const extras = extraStats(r.counts)}
        {@const nonZeroExtras = extras.filter((s) => s.value > 0)}
        <article class="surface p-3.5">
          <div class="flex items-start justify-between gap-3">
            <div class="min-w-0">
              <a href={studentHref(r.id)} class="block truncate font-semibold text-foreground underline-offset-4 hover:underline">
                {r.name}
              </a>
              <div class="mt-0.5 flex flex-wrap items-center gap-1.5">
                <span class="font-mono text-xs text-muted-foreground">{r.nis}</span>
                {#if flagged}<Badge variant="destructive">Perlu perhatian</Badge>{/if}
              </div>
            </div>
            <a
              href={studentHref(r.id)}
              class="inline-flex shrink-0 items-center gap-1 rounded-lg bg-muted/60 px-2.5 py-1 text-right hover:bg-muted"
              aria-label="Rincian {r.name}"
            >
              <span>
                <span class="block text-[10px] leading-tight text-muted-foreground">Kehadiran</span>
                <span class="text-sm font-bold tabular-nums">{percent(r.counts.percent)}</span>
              </span>
              <ChevronRight class="size-4 text-muted-foreground" aria-hidden="true" />
            </a>
          </div>

          <div class="mt-3 grid grid-cols-5 gap-1.5 rounded-lg bg-muted/35 p-2 text-center">
            {#each primaryStats(r.counts) as stat (stat.label)}
              <div>
                <span class="block text-[11px] text-muted-foreground">{stat.label}</span>
                <span class="text-sm font-semibold tabular-nums {stat.danger ? 'text-destructive' : ''}">{stat.value}</span>
              </div>
            {/each}
          </div>

          <details class="group mt-2">
            <summary
              class="flex min-h-9 cursor-pointer list-none items-center justify-between gap-2 text-xs font-medium text-muted-foreground hover:text-foreground [&::-webkit-details-marker]:hidden"
            >
              <span class="inline-flex items-center gap-1">
                <ChevronRight class="size-3.5 transition-transform group-open:rotate-90" aria-hidden="true" />
                Rincian lainnya
              </span>
              {#if nonZeroExtras.length > 0}
                <span class="truncate text-[11px] tabular-nums">
                  {nonZeroExtras.map((s) => `${s.label} ${s.value}`).join(" · ")}
                </span>
              {/if}
            </summary>
            <div class="mt-2 grid grid-cols-3 gap-2 rounded-lg bg-muted/35 p-2.5 text-center">
              {#each extras as stat (stat.label)}
                <div>
                  <span class="block text-[11px] text-muted-foreground">{stat.label}</span>
                  <span class="text-xs font-semibold tabular-nums">{stat.value}</span>
                </div>
              {/each}
            </div>
          </details>
        </article>
      {/each}
    {/if}
  </div>

  <!-- Tampilan desktop/web: tabel 14 (atau 15) kolom utuh (tidak diubah strukturnya). -->
  <div class={cn("hidden overflow-x-auto md:block", !cardLayout && "surface")}>
    <Table>
      <TableHeader class="bg-muted/40">
        <TableRow class="hover:bg-transparent">
          <TableHead
            class={cn("align-bottom font-semibold", cardLayout && "text-[11px] tracking-wider text-muted-foreground uppercase")}
          >
            NIS
          </TableHead>
          <TableHead
            class={cn("align-bottom font-semibold", cardLayout && "text-[11px] tracking-wider text-muted-foreground uppercase")}
          >
            {cardLayout ? "Nama Siswa" : "Nama"}
          </TableHead>
          {#each COLS as c (c)}
            <!-- Kolom per hari (PU-11) dipisah garis dari kolom per sesi. Judul dua kata ("Tidak selesai") boleh
                 terlipat, supaya semua kolom muat di layar laptop tanpa digeser. -->
            <TableHead
              class={cn(
                "text-right align-bottom font-semibold whitespace-normal",
                c === "Hari izin" && "border-l",
                cardLayout && "text-[11px] tracking-wider text-muted-foreground uppercase",
              )}
            >
              {c}
            </TableHead>
          {/each}
        </TableRow>
      </TableHeader>
      <TableBody>
        {#if report.rows.length === 0}
          <TableRow>
            <TableCell colspan={COLS.length + 2} class="py-8 text-center text-muted-foreground">
              Tidak ada siswa aktif di kelas ini.
            </TableCell>
          </TableRow>
        {:else if filteredRows.length === 0}
          <TableRow>
            <TableCell colspan={COLS.length + 2} class="py-8 text-center text-muted-foreground">
              Tidak ada siswa yang cocok dengan "{query.trim()}".
            </TableCell>
          </TableRow>
        {/if}
        {#each visibleRows as r (r.id)}
          {@const flagged = attention && needsAttention(r.counts, attention).length > 0}
          {@const unfinCol = daily ? "Tidak absen pulang" : "Tidak selesai"}
          <TableRow class="hover:bg-muted/30">
            <TableCell class="font-mono text-muted-foreground">{r.nis}</TableCell>
            <TableCell>
              <div class={cn(cardLayout ? "flex items-center justify-between gap-2" : "flex flex-col items-start gap-1")}>
                <a href={studentHref(r.id)} class="font-medium underline-offset-4 hover:underline">{r.name}</a>
                {#if flagged}
                  <Badge
                    variant="outline"
                    class="shrink-0 border-warning/40 bg-warning/15 text-[color-mix(in_oklch,var(--warning),black_22%)] dark:text-warning"
                  >
                    Perlu perhatian
                  </Badge>
                {:else if attention}
                  <Badge variant="outline" class="shrink-0 border-success/30 bg-success/10 text-success">Normal</Badge>
                {/if}
              </div>
            </TableCell>
            {#if showCol("Hadir")}
              <TableCell class="text-right tabular-nums">{r.counts.HADIR}</TableCell>
            {/if}
            {#if showCol("Terlambat")}
              <TableCell
                class="text-right tabular-nums {r.counts.TERLAMBAT > 0
                  ? 'font-medium text-[color-mix(in_oklch,var(--warning),black_18%)] dark:text-warning'
                  : ''}"
              >
                {r.counts.TERLAMBAT}
              </TableCell>
            {/if}
            {#if showCol("Izin")}
              <TableCell class="text-right tabular-nums">{r.counts.IZIN}</TableCell>
            {/if}
            {#if showCol("Sakit")}
              <TableCell class="text-right tabular-nums {r.counts.SAKIT > 0 ? 'font-medium text-info' : ''}">
                {r.counts.SAKIT}
              </TableCell>
            {/if}
            {#if showCol("Dispensasi")}
              <TableCell class="text-right tabular-nums">{r.counts.DISPENSASI}</TableCell>
            {/if}
            {#if hasPkl && showCol("PKL")}
              <TableCell class="text-right tabular-nums">{r.counts.PKL}</TableCell>
            {/if}
            {#if showCol("Menunggu")}
              <TableCell class="text-right tabular-nums">{r.counts.MENUNGGU}</TableCell>
            {/if}
            {#if showCol("Alpa")}
              <TableCell class="text-right tabular-nums {r.counts.ALPA > 0 ? 'font-semibold text-destructive' : ''}">
                {r.counts.ALPA}
              </TableCell>
            {/if}
            {#if showCol(unfinCol)}
              <TableCell class="text-right tabular-nums">{r.counts.tidakSelesai}</TableCell>
            {/if}
            {#if showCol("Manual")}
              <TableCell class="text-right tabular-nums">{r.counts.manual}</TableCell>
            {/if}
            {#if showCol("Kehadiran")}
              <TableCell class="text-right font-semibold tabular-nums {flagged ? 'text-destructive' : ''}">
                {percent(r.counts.percent)}
              </TableCell>
            {/if}
            {#if !daily}
              {#if showCol("Hari izin")}
                <TableCell class="border-l text-right tabular-nums">{r.counts.hariIzin}</TableCell>
              {/if}
              {#if showCol("Hari sakit")}
                <TableCell class="text-right tabular-nums">{r.counts.hariSakit}</TableCell>
              {/if}
            {/if}
          </TableRow>
        {/each}
      </TableBody>
      {#if report.rows.length > 0 && !normalizedQuery}
        {@const unfinCol = daily ? "Tidak absen pulang" : "Tidak selesai"}
        <TableFooter class="bg-muted/35 font-semibold">
          <TableRow>
            <TableCell colspan={2}>Total</TableCell>
            {#if showCol("Hadir")}<TableCell class="text-right tabular-nums">{t.HADIR}</TableCell>{/if}
            {#if showCol("Terlambat")}<TableCell class="text-right tabular-nums">{t.TERLAMBAT}</TableCell>{/if}
            {#if showCol("Izin")}<TableCell class="text-right tabular-nums">{t.IZIN}</TableCell>{/if}
            {#if showCol("Sakit")}<TableCell class="text-right tabular-nums">{t.SAKIT}</TableCell>{/if}
            {#if showCol("Dispensasi")}<TableCell class="text-right tabular-nums">{t.DISPENSASI}</TableCell>{/if}
            {#if hasPkl && showCol("PKL")}<TableCell class="text-right tabular-nums">{t.PKL}</TableCell>{/if}
            {#if showCol("Menunggu")}<TableCell class="text-right tabular-nums">{t.MENUNGGU}</TableCell>{/if}
            {#if showCol("Alpa")}<TableCell class="text-right tabular-nums">{t.ALPA}</TableCell>{/if}
            {#if showCol(unfinCol)}<TableCell class="text-right tabular-nums">{t.tidakSelesai}</TableCell>{/if}
            {#if showCol("Manual")}<TableCell class="text-right tabular-nums">{t.manual}</TableCell>{/if}
            {#if showCol("Kehadiran")}<TableCell class="text-right tabular-nums">{percent(t.percent)}</TableCell>{/if}
            {#if !daily}
              {#if showCol("Hari izin")}<TableCell class="border-l text-right tabular-nums">{t.hariIzin}</TableCell>{/if}
              {#if showCol("Hari sakit")}<TableCell class="text-right tabular-nums">{t.hariSakit}</TableCell>{/if}
            {/if}
          </TableRow>
        </TableFooter>
      {/if}
    </Table>
  </div>
{/snippet}

<div class="flex flex-col gap-3">
  <div class={cn("flex flex-col", cardLayout ? "gap-3 md:gap-0 md:rounded-xl md:border md:bg-card md:shadow-xs" : "gap-3")}>
    {#if report.rows.length > 0 || excelHref}
      <div
        class={cn(
          "flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between",
          cardLayout && "md:border-b md:px-4 md:py-3.5",
        )}
      >
        <div class="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-3">
          {#if report.rows.length > 0}
            <div class="relative w-full sm:w-72">
              <Search
                class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                type="search"
                bind:value={query}
                placeholder="Cari nama atau NIS siswa..."
                aria-label="Cari nama atau NIS siswa"
                class="h-9 pr-9 pl-9 text-sm [&::-webkit-search-cancel-button]:hidden"
              />
              {#if query}
                <button
                  type="button"
                  onclick={() => (query = "")}
                  aria-label="Hapus pencarian"
                  class="absolute inset-y-0 right-0 flex w-9 items-center justify-center rounded-r-lg text-muted-foreground hover:text-foreground"
                >
                  <X class="size-4" aria-hidden="true" />
                </button>
              {/if}
            </div>
          {/if}
          {#if normalizedQuery}
            <p class="text-xs text-muted-foreground">
              Menampilkan {filteredRows.length} dari {report.rows.length} siswa
            </p>
          {/if}
        </div>

        {#if excelHref || showColumnFilter}
          <div class="flex flex-wrap items-center gap-2">
            {#if excelHref}
              <a href={excelHref} class={cn(buttonVariants({ variant: "outline", size: "sm" }), "h-9")} download>
                <Download class="size-4" aria-hidden="true" />
                Unduh Rekap (Excel)
              </a>
            {/if}

            {#if showColumnFilter}
              <details class="relative hidden md:block">
                <summary
                  class={cn(
                    buttonVariants({ variant: "outline", size: "sm" }),
                    "h-9 cursor-pointer list-none [&::-webkit-details-marker]:hidden",
                  )}
                >
                  <Filter class="size-4" aria-hidden="true" />
                  Filter Kolom{#if hiddenCols.size > 0}{` (${ALL_COLS.length - hiddenCols.size}/${ALL_COLS.length})`}{/if}
                </summary>
                <div class="surface absolute right-0 z-20 mt-1.5 w-56 p-3 shadow-md">
                  <div class="mb-2 flex items-center justify-between border-b pb-1.5">
                    <span class="text-xs font-semibold">Tampilkan kolom</span>
                    {#if hiddenCols.size > 0}
                      <button
                        type="button"
                        onclick={() => hiddenCols.clear()}
                        class="text-xs font-medium text-primary hover:underline"
                      >
                        Reset
                      </button>
                    {/if}
                  </div>
                  <div class="flex max-h-64 flex-col gap-1.5 overflow-y-auto">
                    {#each ALL_COLS as col (col)}
                      <label class="flex cursor-pointer items-center gap-2 text-xs">
                        <input
                          type="checkbox"
                          checked={showCol(col)}
                          onchange={() => toggleCol(col)}
                          class="size-3.5 rounded border-input accent-primary"
                        />
                        <span>{col}</span>
                      </label>
                    {/each}
                  </div>
                </div>
              </details>
            {/if}
          </div>
        {/if}
      </div>
    {/if}

    {#if desktopPageSize || mobilePageSize}
      <TablePagination
        items={filteredRows}
        desktopSize={desktopPageSize}
        mobileSize={mobilePageSize}
        {pageSizeOptions}
        unit="siswa"
        label="Navigasi halaman daftar siswa"
        class={cardLayout ? "md:gap-0" : undefined}
        footerClass={cardLayout ? "md:border-t md:px-4 md:py-3" : undefined}
      >
        {#snippet children(pageRows)}
          {@render reportViews(pageRows)}
        {/snippet}
      </TablePagination>
    {:else}
      {@render reportViews(filteredRows)}
    {/if}
  </div>
  <details class="group text-sm">
    <summary
      class="inline-flex min-h-11 cursor-pointer list-none items-center gap-1 font-medium text-muted-foreground hover:text-foreground [&::-webkit-details-marker]:hidden"
    >
      <ChevronRight class="size-4 transition-transform group-open:rotate-90" aria-hidden="true" />
      Arti tiap kolom
    </summary>
    <div class="surface flex flex-col gap-3 p-4">
      <p>
        {daily
          ? "Kolom Hadir sampai Manual dihitung per hari, dari absen harian yang dibuka wali kelas. Rekap per pelajaran ada di tab Per pelajaran."
          : "Kolom Hadir sampai Manual dihitung per pelajaran (sesi absensi)."}
      </p>
      <dl class="flex flex-col gap-2">
        {#each daily ? DAILY_NOTES : COLUMN_NOTES as [term, note] (term)}
          <div class="sm:flex sm:gap-3">
            <dt class="font-medium sm:w-40 sm:shrink-0">{term}</dt>
            <dd class="text-muted-foreground">{note}</dd>
          </div>
        {/each}
      </dl>
    </div>
  </details>
</div>
