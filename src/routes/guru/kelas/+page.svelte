<script lang="ts">
  // MD-04: rekap kehadiran kelas wali (src/app/guru/kelas/page.tsx).
  import AlertTriangle from "@lucide/svelte/icons/alert-triangle";
  import ChevronRight from "@lucide/svelte/icons/chevron-right";
  import Clock from "@lucide/svelte/icons/clock";
  import ClassReportTable from "#lib/components/attendance/class-report-table.svelte";
  import ReportKindTabs from "#lib/components/attendance/report-kind-tabs.svelte";
  import { Button } from "#lib/components/ui/button/index.js";
  import { Input } from "#lib/components/ui/input/index.js";
  import { cn } from "#lib/utils.js";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
</script>

{#if !data.homeroom}
  <div class="surface flex flex-col gap-2 p-6">
    <h1 class="text-2xl font-bold">Kelas Saya</h1>
    <p class="text-sm text-muted-foreground">Anda belum ditetapkan sebagai wali kelas. Hubungi Admin TU.</p>
  </div>
{:else}
  {@const { classes, cls, requested, from, to, report, kind, attention, pending, semesterText, excelQuery } = data.homeroom}
  <div class="flex flex-col gap-4">
    {#if pending > 0}
      <a
        href="/guru/izin"
        class="surface flex items-center justify-between gap-3 border-warning/40 bg-warning/10 px-4 py-3 text-sm transition-colors hover:bg-warning/15"
      >
        <span class="flex items-center gap-2.5 text-[color-mix(in_oklch,var(--warning),black_32%)] dark:text-warning">
          <AlertTriangle class="size-4.5 shrink-0" aria-hidden="true" />
          <span><strong>{pending}</strong> pengajuan izin/sakit menunggu konfirmasi Anda.</span>
        </span>
        <span
          class="inline-flex shrink-0 items-center gap-1 rounded-lg border border-warning/40 bg-card/85 px-3 py-1.5 text-xs font-semibold text-[color-mix(in_oklch,var(--warning),black_30%)] shadow-2xs transition-colors hover:bg-card dark:text-warning"
        >
          Tinjau
          <ChevronRight class="size-3.5" aria-hidden="true" />
        </span>
      </a>
    {/if}

    {#if requested !== null}
      <p role="status" class="surface border-warning/40 bg-warning/10 p-3.5 text-sm" data-testid="not-homeroom">
        Anda bukan wali kelas <strong>{requested}</strong>. Ditampilkan kelas wali Anda, <strong>{cls.name}</strong>.
      </p>
    {/if}

    {#if classes.length > 1}
      <nav class="flex flex-wrap gap-2" aria-label="Pilih kelas">
        {#each classes as c (c.id)}
          <a
            href="/guru/kelas?kelas={encodeURIComponent(c.name)}&dari={from}&sampai={to}"
            aria-current={c.id === cls.id ? "page" : undefined}
            class={cn(
              "rounded-full border px-4 py-2 text-sm font-medium transition-colors",
              c.id === cls.id ? "border-primary bg-primary text-primary-foreground shadow-2xs" : "bg-card hover:bg-muted",
            )}
          >
            {c.name}
          </a>
        {/each}
      </nav>
    {/if}

    <section class="surface flex flex-col gap-5 p-5 sm:p-6">
      <div class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 class="text-2xl font-bold tracking-tight">Kelas Saya · {cls.name}</h1>
          <p class="mt-0.5 text-sm text-muted-foreground">Rekap Kehadiran Siswa — {semesterText}</p>
        </div>
        <div class="[&>nav]:mb-0">
          <ReportKindTabs {kind} query={{ kelas: cls.name, dari: from, sampai: to }} />
        </div>
      </div>

      <form method="get" class="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <input type="hidden" name="kelas" value={cls.name} />
        {#if kind === "HARIAN"}
          <input type="hidden" name="jenis" value="harian" />
        {/if}

        <div class="flex flex-col gap-3 md:flex-row md:items-end">
          <div class="flex flex-col gap-1.5">
            <span class="text-xs font-medium text-muted-foreground">Rentang Tanggal</span>
            <div class="grid grid-cols-2 items-center gap-2 sm:flex">
              <Input type="date" name="dari" value={from} aria-label="Dari tanggal" class="h-9 text-sm sm:w-38" />
              <span class="hidden text-xs text-muted-foreground sm:inline" aria-hidden="true">—</span>
              <Input type="date" name="sampai" value={to} aria-label="Sampai tanggal" class="h-9 text-sm sm:w-38" />
            </div>
          </div>

          <p
            class="inline-flex min-h-9 items-center gap-1.5 rounded-lg border bg-muted/40 px-3 py-1.5 text-xs text-muted-foreground"
            data-testid="report-meta"
          >
            <Clock class="size-3.5 shrink-0" aria-hidden="true" />
            <span>
              {report.sessionCount}
              {kind === "HARIAN" ? "hari absen harian" : "sesi"} · {report.rows.length} siswa · Kriteria: Perlu perhatian jika Alpa
              ≥ {attention.alpaMin}
              atau Terlambat ≥ {attention.lateMin}
            </span>
          </p>
        </div>

        <Button type="submit" class="h-9 w-full px-5 lg:w-auto">Tampilkan</Button>
      </form>
    </section>

    <ClassReportTable
      {report}
      {attention}
      cardLayout
      desktopPageSize={10}
      mobilePageSize={5}
      pageSizeOptions={[10, 20, 50]}
      excelHref="/guru/kelas/excel?{excelQuery}"
      showColumnFilter
      studentHref={(id) => `/guru/kelas/siswa/${id}?dari=${from}&sampai=${to}`}
    />
  </div>
{/if}
