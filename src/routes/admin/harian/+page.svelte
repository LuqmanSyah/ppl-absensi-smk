<script lang="ts">
  // D-28: absen harian semua kelas hari ini. Admin TU memantau dan membukanya sebagai cadangan wali kelas.
  import AlertTriangle from "@lucide/svelte/icons/alert-triangle";
  import Clock from "@lucide/svelte/icons/clock";
  import Eye from "@lucide/svelte/icons/eye";
  import Search from "@lucide/svelte/icons/search";
  import Settings from "@lucide/svelte/icons/settings";
  import User from "@lucide/svelte/icons/user";
  import X from "@lucide/svelte/icons/x";
  import AutoRefresh from "#lib/components/attendance/auto-refresh.svelte";
  import LeaveNote from "#lib/components/attendance/leave-note.svelte";
  import LiveBadge from "#lib/components/attendance/live-badge.svelte";
  import { ConfirmActionButton } from "#lib/components/form/index.js";
  import PageHeader from "#lib/components/page-header.svelte";
  import { Button, buttonVariants } from "#lib/components/ui/button/index.js";
  import { Input } from "#lib/components/ui/input/index.js";
  import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "#lib/components/ui/table/index.js";
  import { selectClassName } from "#lib/styles.js";
  import { cn } from "#lib/utils.js";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();

  let searchQuery = $state("");
  let selectedGrade = $state("");
  let selectedStatus = $state("");

  const anyOpen = $derived(data.classes.some((c) => c.session?.open));
  const activeCount = $derived(data.classes.filter((c) => c.session?.open).length);
  const opened = $derived(data.classes.filter((c) => c.session).length);
  const openedPct = $derived(data.classes.length > 0 ? Math.round((opened / data.classes.length) * 100) : 0);
  const missingHomeroom = $derived(data.classes.filter((c) => !c.homeroomName).length);
  const allEnded = $derived(
    data.classes.length > 0 &&
      !anyOpen &&
      data.classes.some((c) => c.closedText !== null) &&
      data.classes.every((c) => !c.homeroomName || c.closedText !== null || c.session !== null),
  );

  const gradeOf = (name: string) => name.trim().split(/\s+/)[0] ?? "";
  const gradeOptions = $derived([...new Set(data.classes.map((c) => gradeOf(c.name)).filter(Boolean))]);

  const normalizedQuery = $derived(searchQuery.trim().toLowerCase());
  const filteredClasses = $derived(
    data.classes.filter((c) => {
      if (normalizedQuery) {
        const hay = `${c.name} ${c.homeroomName ?? ""}`.toLowerCase();
        if (!hay.includes(normalizedQuery)) return false;
      }
      if (selectedGrade && gradeOf(c.name) !== selectedGrade) return false;
      if (selectedStatus === "OPEN" && !c.session?.open) return false;
      if (selectedStatus === "CLOSED" && !(c.session && !c.session.open)) return false;
      if (selectedStatus === "NOT_OPENED" && c.session !== null) return false;
      if (selectedStatus === "NO_HOMEROOM" && c.homeroomName !== null) return false;
      return true;
    }),
  );

  function resetFilters() {
    searchQuery = "";
    selectedGrade = "";
    selectedStatus = "";
  }
</script>

{#if anyOpen}<AutoRefresh seconds={10} />{/if}
<PageHeader
  title="Absen Harian"
  description="{data.date} · Jam Masuk: {data.hours.start} · Jam Pulang: {data.hours
    .end}. Dibuka oleh wali kelas; Admin TU dapat membuka jika wali kelas berhalangan."
/>

<!-- 4 Kartu Ringkasan -->
<div class="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
  <div class="surface flex flex-col justify-between gap-2.5 p-4">
    <div class="flex items-center justify-between gap-2 text-xs">
      <span class="font-medium text-muted-foreground tabular-nums">{opened} / {data.classes.length} Kelas</span>
      <span class="font-semibold text-foreground tabular-nums">{openedPct}% Dibuka</span>
    </div>
    <div class="h-2 w-full overflow-hidden rounded-full bg-muted">
      <div class="h-full rounded-full bg-primary transition-all" style="width: {openedPct}%"></div>
    </div>
    <p class="text-xs text-muted-foreground" data-testid="daily-count">
      {opened} dari {data.classes.length} kelas sudah membuka absen harian hari ini.
    </p>
  </div>

  <div class="surface flex flex-col justify-between gap-1 p-4">
    <span class="text-xs font-medium text-muted-foreground">Jam Operasional</span>
    <span class="text-xl font-bold tracking-tight text-foreground tabular-nums">
      {data.hours.start} – {data.hours.end}
    </span>
    <span class="text-xs text-muted-foreground">
      {#if anyOpen}
        Sesi absen sedang berlangsung
      {:else if allEnded}
        Waktu pulang sudah lewat
      {:else}
        Sesuai pengaturan sekolah
      {/if}
    </span>
  </div>

  <div class="surface flex flex-col justify-between gap-1 p-4">
    <span class="text-xs font-medium text-muted-foreground">Wali Kelas</span>
    <span class="text-xl font-bold tracking-tight text-foreground tabular-nums">
      {missingHomeroom > 0 ? `${missingHomeroom} Belum Diatur` : "Semua Teratur"}
    </span>
    <span class="text-xs text-muted-foreground">
      {missingHomeroom > 0 ? "Harus diatur di menu Kelas" : `${data.classes.length} kelas sudah punya wali kelas`}
    </span>
  </div>

  <div class="surface flex flex-col justify-between gap-1.5 p-4">
    <span class="text-xs font-medium text-muted-foreground">Status Hari Ini</span>
    <div>
      {#if anyOpen}
        <span
          class="inline-flex items-center gap-1.5 rounded-full bg-success/15 px-2.5 py-0.5 text-xs font-semibold text-success"
        >
          <span class="size-1.5 animate-pulse rounded-full bg-success" aria-hidden="true"></span>
          Sedang Berlangsung
        </span>
      {:else if allEnded}
        <span class="inline-flex items-center rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold text-muted-foreground">
          Hari Selesai
        </span>
      {:else}
        <span class="inline-flex items-center rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">
          Siap Dibuka
        </span>
      {/if}
    </div>
    <span class="text-xs text-muted-foreground">
      {#if anyOpen}
        {activeCount} sesi aktif saat ini
      {:else if allEnded}
        Jam pulang telah terlewati
      {:else}
        Menunggu pembukaan sesi
      {/if}
    </span>
  </div>
</div>

<!-- Filter & Tombol Pengaturan -->
<div class="mb-4 flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
  <div class="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
    <div class="relative col-span-2 sm:w-56">
      <Search
        class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden="true"
      />
      <Input
        type="search"
        bind:value={searchQuery}
        placeholder="Cari kelas..."
        aria-label="Cari kelas atau wali kelas"
        class="bg-card pr-8 pl-9 text-sm [&::-webkit-search-cancel-button]:hidden"
      />
      {#if searchQuery}
        <button
          type="button"
          onclick={() => (searchQuery = "")}
          aria-label="Hapus pencarian"
          class="absolute inset-y-0 right-0 flex w-8 items-center justify-center rounded-r-lg text-muted-foreground hover:text-foreground"
        >
          <X class="size-4" aria-hidden="true" />
        </button>
      {/if}
    </div>

    <select bind:value={selectedGrade} aria-label="Filter tingkat" class={cn(selectClassName, "bg-card text-sm sm:w-36")}>
      <option value="">Semua Tingkat</option>
      {#each gradeOptions as g (g)}
        <option value={g}>Tingkat {g}</option>
      {/each}
    </select>

    <select bind:value={selectedStatus} aria-label="Filter status" class={cn(selectClassName, "bg-card text-sm sm:w-44")}>
      <option value="">Semua Status</option>
      <option value="OPEN">Sedang berlangsung</option>
      <option value="CLOSED">Selesai</option>
      <option value="NOT_OPENED">Belum dibuka</option>
      <option value="NO_HOMEROOM">Wali kelas belum diatur</option>
    </select>
  </div>

  <a
    href="/admin/pengaturan"
    class="inline-flex w-fit items-center gap-1.5 rounded-lg border bg-card px-3.5 py-2 text-xs font-medium text-muted-foreground shadow-2xs transition-colors hover:bg-muted"
  >
    <Settings class="size-3.5 shrink-0" aria-hidden="true" />
    <span>Jam Masuk & Pulang diatur di <strong class="font-semibold text-primary">Pengaturan</strong></span>
  </a>
</div>

<div class="surface overflow-x-auto">
  <!-- Di HP setiap kelas menjadi kartu, supaya tombol Buka tidak tersembunyi di kanan. -->
  <Table class="table-stack">
    <TableHeader class="bg-muted/40">
      <TableRow class="hover:bg-transparent">
        <TableHead class="text-xs font-semibold tracking-wider text-muted-foreground uppercase">Kelas & Wali Kelas</TableHead>
        <TableHead class="text-xs font-semibold tracking-wider text-muted-foreground uppercase">Status Absen</TableHead>
        <TableHead class="text-xs font-semibold tracking-wider text-muted-foreground uppercase">Kehadiran Masuk</TableHead>
        <TableHead class="text-xs font-semibold tracking-wider text-muted-foreground uppercase">Absen Pulang</TableHead>
        <TableHead class="text-xs font-semibold tracking-wider text-muted-foreground uppercase">Aksi / Keterangan</TableHead>
      </TableRow>
    </TableHeader>
    <TableBody>
      {#if data.classes.length === 0}
        <TableRow>
          <TableCell colspan={5} class="py-10 text-center text-muted-foreground">
            Belum ada kelas di tahun ajaran berjalan.
          </TableCell>
        </TableRow>
      {:else if filteredClasses.length === 0}
        <TableRow>
          <TableCell colspan={5} class="py-10 text-center">
            <p class="text-sm text-muted-foreground">Tidak ada kelas yang cocok dengan filter ini.</p>
            <Button variant="outline" size="sm" class="mt-2" onclick={resetFilters}>Reset filter</Button>
          </TableCell>
        </TableRow>
      {/if}
      {#each filteredClasses as c (c.id)}
        <TableRow data-testid="daily-row" class="align-middle hover:bg-muted/20">
          <TableCell class="py-4">
            <div class="flex flex-col gap-1">
              <span class="font-bold text-foreground">{c.name}</span>
              {#if c.homeroomName}
                <span class="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                  <User class="size-3.5 shrink-0" aria-hidden="true" />
                  Wali kelas: {c.homeroomName}
                </span>
              {:else}
                <span
                  class="inline-flex items-center gap-1.5 text-xs font-medium text-[color-mix(in_oklch,var(--warning),black_18%)] dark:text-warning"
                >
                  <AlertTriangle class="size-3.5 shrink-0" aria-hidden="true" />
                  Wali kelas belum diatur
                </span>
              {/if}
            </div>
          </TableCell>

          <TableCell class="py-4">
            {#if c.session?.open}
              <LiveBadge />
            {:else if c.session}
              <span
                class="inline-flex items-center gap-1.5 rounded-full bg-success/15 px-2.5 py-0.5 text-xs font-semibold text-success"
              >
                <span class="size-1.5 rounded-full bg-success" aria-hidden="true"></span>
                Selesai
              </span>
            {:else}
              <span
                class="inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground"
              >
                <span class="size-1.5 rounded-full bg-muted-foreground/60" aria-hidden="true"></span>
                Belum Dibuka
              </span>
            {/if}
          </TableCell>

          <TableCell class="py-4">
            {#if c.stats}
              <div class="flex flex-col gap-0.5">
                <span class="font-semibold text-foreground tabular-nums">
                  {c.stats.present}/{c.stats.total} hadir{#if c.stats.terlambat > 0}
                    <span class="font-medium text-[color-mix(in_oklch,var(--warning),black_18%)] dark:text-warning">
                      ({c.stats.terlambat} terlambat)
                    </span>
                  {/if}
                </span>
                <LeaveNote session={c.stats} class="block text-xs" />
              </div>
            {:else}
              <span class="block font-medium text-muted-foreground">-</span>
              <span class="text-xs text-muted-foreground">Belum ada data</span>
            {/if}
          </TableCell>

          <TableCell class="py-4 tabular-nums">
            {#if c.stats}
              <span class="font-semibold text-foreground">{c.stats.pulang}/{c.stats.present}</span>
            {:else}
              <span class="block font-medium text-muted-foreground">-</span>
              <span class="text-xs text-muted-foreground">Belum ada data</span>
            {/if}
          </TableCell>

          <TableCell class="py-4 max-md:pt-1">
            <div class="flex flex-col items-start gap-1.5">
              <div class="flex flex-wrap items-center gap-2">
                {#if c.session}
                  <a
                    href="/admin/sesi/{c.session.id}"
                    class={buttonVariants({ variant: "outline", size: "sm" })}
                    aria-label="Lihat daftar hadir harian {c.name}"
                  >
                    <Eye class="size-3.5" aria-hidden="true" />
                    Lihat daftar hadir
                  </a>
                {/if}
                {#if !c.session?.open}
                  {#if !c.homeroomName}
                    <a href="/admin/kelas" class={buttonVariants({ variant: "outline", size: "sm" })}>
                      <Settings class="size-3.5" aria-hidden="true" />
                      Atur Wali Kelas
                    </a>
                  {:else if c.closedText}
                    <span
                      class="inline-flex items-center gap-1.5 rounded-lg border border-warning/35 bg-warning/10 px-2.5 py-1 text-xs font-medium text-[color-mix(in_oklch,var(--warning),black_22%)] dark:text-warning"
                    >
                      <Clock class="size-3.5 shrink-0" aria-hidden="true" />
                      {c.closedText}
                    </span>
                  {:else}
                    <ConfirmActionButton
                      action="?/open"
                      fields={{ classId: String(c.id) }}
                      label={c.session ? "Buka lagi" : "Buka"}
                      confirmLabel="Buka absen harian {c.name} atas nama wali kelasnya?"
                      variant="default"
                    />
                  {/if}
                {/if}
              </div>
              {#if !c.session?.open && !c.homeroomName}
                <span class="text-xs text-muted-foreground">Atur di menu Kelas</span>
              {/if}
            </div>
          </TableCell>
        </TableRow>
      {/each}
    </TableBody>
  </Table>
</div>
