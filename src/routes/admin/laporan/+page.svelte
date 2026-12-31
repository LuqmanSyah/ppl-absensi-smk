<script lang="ts">
  // Rekap kehadiran per kelas (src/app/admin/laporan/page.tsx).
  import Download from "@lucide/svelte/icons/download";
  import Info from "@lucide/svelte/icons/info";
  import { REPORT_DESCRIPTION } from "#lib/attendance/labels.js";
  import ClassReportTable from "#lib/components/attendance/class-report-table.svelte";
  import PeriodFilter from "#lib/components/attendance/period-filter.svelte";
  import ReportKindTabs from "#lib/components/attendance/report-kind-tabs.svelte";
  import PageHeader from "#lib/components/page-header.svelte";
  import { buttonVariants } from "#lib/components/ui/button/index.js";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();

  const select = $derived({
    name: "kelas",
    label: "Kelas",
    value: data.selectedName,
    options: data.classNames.map((c) => ({ value: c, label: c })),
  });

  const totals = $derived(data.report?.totals ?? null);
  const totalPresent = $derived(totals ? totals.HADIR + totals.TERLAMBAT : 0);
  const totalPossible = $derived(data.report ? data.report.sessionCount * data.report.rows.length : 0);
  const pct = $derived(totals?.percent ?? null);
  const ringCircumference = 2 * Math.PI * 16;
  const ringOffset = $derived(pct === null ? ringCircumference : ringCircumference * (1 - pct / 100));
</script>

<PageHeader title="Rekap Kehadiran" description={REPORT_DESCRIPTION}>
  {#snippet action()}
    {#if data.report}
      <!-- Atribut `download` membuat router SvelteKit melewatkan tautan ini, jadi file diunduh oleh browser. -->
      <a href="/admin/laporan/excel?{data.excelQuery}" class={buttonVariants()} download>
        <Download aria-hidden="true" />
        Unduh Excel
      </a>
    {/if}
  {/snippet}
</PageHeader>

<ReportKindTabs kind={data.kind} query={{ kelas: data.selectedName, dari: data.from, sampai: data.to }} />

<!-- Panel Filter & Info Kelas -->
<div class="surface mb-5 flex flex-col gap-3 p-4 sm:p-5">
  <div class="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
    <div class="[&>form]:mb-0">
      <PeriodFilter from={data.from} to={data.to} {select} hidden={data.jenis} />
    </div>
    {#if data.report}
      <p
        class="inline-flex w-fit items-center gap-1.5 rounded-lg border border-primary/20 bg-primary/10 px-3 py-2 text-xs font-semibold text-primary tabular-nums"
        data-testid="report-meta"
      >
        <Info class="size-3.5 shrink-0" aria-hidden="true" />
        <span>
          Kelas {data.report.className} · {data.report.sessionCount}
          {data.kind === "HARIAN" ? "hari absen harian" : "sesi"} · {data.report.rows.length} siswa
        </span>
      </p>
    {/if}
  </div>
</div>

{#if !data.report}
  <div class="surface p-6 text-sm text-muted-foreground">
    Belum ada kelas pada tahun ajaran periode ini.
    <a href="/admin/kelas" class="font-medium text-primary underline underline-offset-4">Buka menu Kelas</a>
  </div>
{:else if totals}
  <!-- 4 Kartu Ringkasan -->
  <div class="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
    <div class="surface flex items-center justify-between gap-3 p-4">
      <div class="flex flex-col gap-0.5">
        <span class="text-2xl font-bold tracking-tight text-foreground tabular-nums">
          {pct === null ? "-" : `${pct}%`}
        </span>
        <span class="text-xs font-medium text-muted-foreground">Kehadiran Kelas</span>
      </div>
      <div class="relative flex size-11 shrink-0 items-center justify-center" aria-hidden="true">
        <svg class="size-11 -rotate-90" viewBox="0 0 40 40">
          <circle cx="20" cy="20" r="16" fill="none" stroke="currentColor" stroke-width="4" class="text-muted" />
          <circle
            cx="20"
            cy="20"
            r="16"
            fill="none"
            stroke="currentColor"
            stroke-width="4"
            stroke-linecap="round"
            stroke-dasharray={ringCircumference}
            stroke-dashoffset={ringOffset}
            class={pct !== null && pct < 75 ? "text-warning" : "text-success"}
          />
        </svg>
      </div>
    </div>

    <div class="surface flex flex-col justify-between gap-1 p-4">
      <span class="text-2xl font-bold tracking-tight text-foreground tabular-nums">{totalPresent}</span>
      <div class="flex items-baseline justify-between gap-2 text-xs text-muted-foreground">
        <span class="font-medium">Total {data.kind === "HARIAN" ? "Hari Hadir" : "Sesi Hadir"}</span>
        <span class="tabular-nums">dari {totalPossible} total</span>
      </div>
    </div>

    <div class="surface grid grid-cols-2 gap-3 p-4">
      <div class="flex flex-col justify-between gap-1">
        <span
          class="text-2xl font-bold tracking-tight tabular-nums {totals.TERLAMBAT > 0
            ? 'text-[color-mix(in_oklch,var(--warning),black_18%)] dark:text-warning'
            : 'text-foreground'}"
        >
          {totals.TERLAMBAT}
        </span>
        <span class="text-xs font-medium text-muted-foreground">Terlambat</span>
      </div>
      <div class="flex flex-col justify-between gap-1 border-l pl-3">
        <span class="text-2xl font-bold tracking-tight tabular-nums {totals.SAKIT > 0 ? 'text-info' : 'text-foreground'}">
          {totals.SAKIT}
        </span>
        <span class="text-xs font-medium text-muted-foreground">Sakit</span>
      </div>
    </div>

    <div class="surface flex items-start justify-between gap-2 p-4">
      <div class="flex flex-col gap-1">
        <span class="text-2xl font-bold tracking-tight tabular-nums {totals.ALPA > 0 ? 'text-destructive' : 'text-foreground'}">
          {totals.ALPA}
        </span>
        <span class="text-xs font-medium text-muted-foreground">Alpa</span>
      </div>
      {#if totals.ALPA > 0}
        <span class="rounded-full bg-destructive/10 px-2.5 py-0.5 text-xs font-semibold text-destructive"> Perlu perhatian </span>
      {:else}
        <span class="rounded-full bg-success/15 px-2.5 py-0.5 text-xs font-semibold text-success">Aman</span>
      {/if}
    </div>
  </div>

  <ClassReportTable report={data.report} studentHref={(id) => `/admin/laporan/siswa/${id}?dari=${data.from}&sampai=${data.to}`} />
{/if}
