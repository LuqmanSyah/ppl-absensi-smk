<script lang="ts">
  // Ringkasan dan riwayat kehadiran satu siswa (student-history.tsx). Dipakai orang tua, admin, wali kelas, dan
  // Guru BK. Datanya dari studentHistoryView (#lib/server/attendance/history.ts): jam dan tanggal sudah berupa teks.
  import ChevronLeft from "@lucide/svelte/icons/chevron-left";
  import ChevronRight from "@lucide/svelte/icons/chevron-right";
  import ClipboardList from "@lucide/svelte/icons/clipboard-list";
  import { onMount } from "svelte";
  import { LEAVE_TYPE_LABEL, formatLeaveRange } from "#lib/attendance/labels.js";
  import type { ReportStatus } from "#lib/attendance/report-rules.js";
  import { PagedList } from "#lib/components/data-list/index.js";
  import { Badge } from "#lib/components/ui/badge/index.js";
  import { Button } from "#lib/components/ui/button/index.js";
  import type { HistoryItem, StudentHistoryView } from "#lib/server/attendance/history.js";
  import { selectClassName } from "#lib/styles.js";
  import { cn } from "#lib/utils.js";
  import CalendarEventList from "./calendar-event-list.svelte";
  import LeaveAttachment from "./leave-attachment.svelte";
  import LeaveStatusBadge from "./leave-status-badge.svelte";
  import ReportBadge, { REPORT_LABEL } from "./report-badge.svelte";

  let { report }: { report: StudentHistoryView } = $props();

  // D-31: daftar lain (kegiatan & absen harian) sepuluh baris per halaman.
  const ROWS_PER_PAGE = 10;

  const WARNING_TEXT = "text-[color-mix(in_oklch,var(--warning),black_18%)] dark:text-warning";
  const MOBILE_PER_PAGE = 5;
  const DESKTOP_PER_PAGE = 10;
  const BASE_STATUSES: ReportStatus[] = ["HADIR", "TERLAMBAT", "IZIN", "SAKIT", "DISPENSASI", "ALPA"];

  type PageItem = number | "ellipsis-start" | "ellipsis-end";

  let isDesktop = $state(false);
  let selectedSubject = $state("");
  let selectedStatus = $state("");
  let currentPage = $state(1);
  let listTopEl = $state<HTMLElement | null>(null);

  onMount(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    isDesktop = mq.matches;
    const handleChange = (e: MediaQueryListEvent) => {
      isDesktop = e.matches;
      currentPage = 1;
    };
    mq.addEventListener("change", handleChange);
    return () => mq.removeEventListener("change", handleChange);
  });

  const c = $derived(report.counts);
  const summary = $derived<[string, number, string][]>([
    ["Hadir", c.HADIR, "text-success"],
    ["Terlambat", c.TERLAMBAT, WARNING_TEXT],
    ["Izin", c.IZIN, "text-info"],
    ["Sakit", c.SAKIT, "text-info"],
    ["Dispensasi", c.DISPENSASI, "text-info"],
    // PU-10 dan D-27: hanya tampil jika ada, supaya biasanya tetap enam kotak.
    ...(c.PKL > 0 ? [["PKL", c.PKL, "text-info"] as [string, number, string]] : []),
    ...(c.MENUNGGU > 0 ? [["Izin menunggu", c.MENUNGGU, WARNING_TEXT] as [string, number, string]] : []),
    ["Alpa", c.ALPA, "text-destructive"],
  ]);
  // Satu baris penuh di tempat lebar: kotak Kehadiran ditambah kotak di atas. Nama kelas ditulis lengkap agar
  // Tailwind menemukannya.
  const wideCols = $derived(
    summary.length >= 8 ? "@5xl:grid-cols-9" : summary.length === 7 ? "@4xl:grid-cols-8" : "@3xl:grid-cols-7",
  );
  const leaveTitle = $derived(
    report.leaves.some((l) => l.type === "PKL") ? "Izin, sakit, dispensasi, dan PKL" : "Izin, sakit, dan dispensasi",
  );

  const subjectOptions = $derived(
    [...new Set(report.items.map((item) => item.subject))].sort((a, b) => a.localeCompare(b, "id")),
  );
  const statusOptions = $derived.by(() => {
    const present = new Set(report.items.map((item) => item.status));
    const extras: ReportStatus[] = [];
    if (present.has("PKL")) extras.push("PKL");
    if (present.has("MENUNGGU")) extras.push("MENUNGGU");
    if (present.has("BELUM")) extras.push("BELUM");
    return [...BASE_STATUSES, ...extras];
  });

  const filteredItems = $derived(
    report.items.filter(
      (item) =>
        (selectedSubject === "" || item.subject === selectedSubject) && (selectedStatus === "" || item.status === selectedStatus),
    ),
  );

  const perPage = $derived(isDesktop ? DESKTOP_PER_PAGE : MOBILE_PER_PAGE);
  const totalPages = $derived(Math.max(1, Math.ceil(filteredItems.length / perPage)));
  const safePage = $derived(Math.min(currentPage, totalPages));

  const startIndex = $derived((safePage - 1) * perPage);
  const visibleItems = $derived(filteredItems.slice(startIndex, startIndex + perPage));
  const startItem = $derived(filteredItems.length === 0 ? 0 : startIndex + 1);
  const endItem = $derived(Math.min(startIndex + perPage, filteredItems.length));

  const pageItems = $derived.by((): PageItem[] => {
    const maxSlots = isDesktop ? 7 : 5;
    if (totalPages <= maxSlots) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    if (!isDesktop) {
      if (safePage <= 3) return [1, 2, 3, "ellipsis-end", totalPages];
      if (safePage >= totalPages - 2) {
        return [1, "ellipsis-start", totalPages - 2, totalPages - 1, totalPages];
      }
      return [1, "ellipsis-start", safePage, "ellipsis-end", totalPages];
    }
    if (safePage <= 4) return [1, 2, 3, 4, 5, "ellipsis-end", totalPages];
    if (safePage >= totalPages - 3) {
      return [1, "ellipsis-start", totalPages - 4, totalPages - 3, totalPages - 2, totalPages - 1, totalPages];
    }
    return [1, "ellipsis-start", safePage - 1, safePage, safePage + 1, "ellipsis-end", totalPages];
  });

  function goToPage(page: number) {
    const next = Math.max(1, Math.min(page, totalPages));
    if (next === safePage) return;
    currentPage = next;
    if (listTopEl && listTopEl.getBoundingClientRect().top < 64) {
      listTopEl.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  function resetFilters() {
    selectedSubject = "";
    selectedStatus = "";
    currentPage = 1;
  }

  /** "Sen, 5 Okt 2026 · Budi Santoso · masuk 07:02 · selesai 08:40". */
  // D-28: absen harian memakai kata "pagi" dan "pulang".
  const detail = (item: HistoryItem, daily: boolean, withDate: boolean) =>
    `${withDate ? `${item.dateText} · ` : ""}${item.teacherName}${item.checkInText ? ` · ${daily ? "pagi" : "masuk"} ${item.checkInText}` : ""}${
      item.checkOutText ? ` · ${daily ? "pulang" : "selesai"} ${item.checkOutText}` : ""
    }`;
</script>

{#snippet sessionList(items: HistoryItem[], daily = false, withDate = true, animated = false)}
  <ul class={cn("flex flex-col gap-2", animated && "history-page-enter")}>
    {#each items as item (item.sessionId)}
      <li class="surface flex flex-wrap items-center justify-between gap-2 p-3 text-sm">
        <div class="min-w-0">
          <p class="font-semibold break-words">{item.subject}</p>
          <p class="text-muted-foreground">{detail(item, daily, withDate)}</p>
          {#if item.manualReason}<p class="text-sm text-muted-foreground">Absen manual: {item.manualReason}</p>{/if}
        </div>
        <div class="flex flex-wrap gap-1">
          <ReportBadge status={item.status} />
          {#if item.manualReason}<Badge variant="outline">Manual</Badge>{/if}
          {#if item.checkoutMissing}<Badge variant="destructive">
              {daily ? "Tidak absen pulang" : "Tidak absen selesai"}
            </Badge>{/if}
        </div>
      </li>
    {/each}
  </ul>
{/snippet}

<div class="flex flex-col gap-5">
  <!-- Label dan angka setiap kotak ditulis bersambung: di React tidak ada spasi di antaranya, dan tes membaca
       teksnya bersambung (misalnya "Sakit1"). Svelte mengubah baris baru di antara tag menjadi spasi, jadi
       Prettier tidak boleh memecahnya. -->
  <!-- Jumlah kolom mengikuti lebar tempat komponen ini dipasang (container query), bukan lebar layar: halaman siswa
       dan orang tua sempit, laporan admin lebar. Setiap kotak butuh sekitar 7 rem agar "Dispensasi" dan
       "Izin menunggu" tidak terpotong, jadi satu baris penuh baru dipakai jika lebarnya cukup. -->
  <div class="@container">
    <div class="grid grid-cols-3 gap-2 @lg:grid-cols-4 {wideCols}" data-testid="student-summary">
      <!-- prettier-ignore -->
      <div class="surface col-span-3 flex items-center justify-between gap-3 border-primary/20 bg-accent/40 p-4 @lg:order-last @lg:col-span-1 @lg:flex-col @lg:items-start @lg:justify-start @lg:gap-0 @lg:p-3"><p class="text-sm font-medium text-accent-foreground">Kehadiran</p><p class="text-2xl font-bold text-primary tabular-nums">{c.percent === null ? "-" : `${c.percent}%`}</p></div>
      {#each summary as [label, value, color] (label)}
        <!-- prettier-ignore -->
        <div class="surface p-3"><p class="text-sm text-muted-foreground">{label}</p><p class="text-2xl font-bold tabular-nums {value > 0 ? color : ''}">{value}</p></div>
      {/each}
    </div>
  </div>
  <p class="text-sm text-muted-foreground" data-testid="leave-days">
    Angka di atas dihitung per pelajaran. Untuk rapor (per hari): sakit <strong class="text-foreground">{c.hariSakit}</strong>
    hari, izin <strong class="text-foreground">{c.hariIzin}</strong> hari.
  </p>
  {#if c.PKL > 0}
    <p class="text-sm text-muted-foreground" data-testid="pkl-note">
      {c.PKL} pelajaran berlangsung saat siswa PKL. Tidak dihitung hadir maupun tidak hadir, jadi tidak memengaruhi persentase.
    </p>
  {/if}
  {#if c.MENUNGGU > 0}
    <p class="text-sm text-muted-foreground" data-testid="pending-note">
      {c.MENUNGGU} pelajaran tertutup izin yang masih menunggu konfirmasi wali kelas. Belum dihitung alpa; jika izinnya ditolak, pelajaran
      itu menjadi alpa.
    </p>
  {/if}
  {#if c.tidakSelesai > 0}
    <p
      class="rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
      data-testid="checkout-missing-note"
    >
      {c.tidakSelesai} kali hadir tetapi tidak absen selesai.
    </p>
  {/if}
  {#if c.manual > 0}
    <p class="text-sm text-muted-foreground" data-testid="manual-note">
      {c.manual} kehadiran dicatat manual oleh guru karena QR Code, HP, atau GPS bermasalah.
    </p>
  {/if}

  <section bind:this={listTopEl} class="flex scroll-mt-20 flex-col gap-3" data-testid="student-lesson-history">
    <div class="flex flex-col gap-2.5 md:flex-row md:items-center md:justify-between">
      <h2 class="font-semibold">Riwayat per pelajaran</h2>
      {#if report.items.length > 0}
        <div class="grid grid-cols-2 gap-2 md:flex md:items-center">
          <select
            bind:value={selectedSubject}
            onchange={() => (currentPage = 1)}
            aria-label="Filter mata pelajaran"
            class={cn(selectClassName, "truncate text-sm md:w-48")}
          >
            <option value="">Semua Mapel</option>
            {#each subjectOptions as subject (subject)}
              <option value={subject}>{subject}</option>
            {/each}
          </select>
          <select
            bind:value={selectedStatus}
            onchange={() => (currentPage = 1)}
            aria-label="Filter status kehadiran"
            class={cn(selectClassName, "truncate text-sm md:w-44")}
          >
            <option value="">Semua Status</option>
            {#each statusOptions as status (status)}
              <option value={status}>{REPORT_LABEL[status]}</option>
            {/each}
          </select>
        </div>
      {/if}
    </div>

    {#if report.items.length === 0}
      <p class="text-sm text-muted-foreground">Belum ada sesi absensi pada periode ini.</p>
    {:else if filteredItems.length === 0}
      <div
        class="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed bg-card/50 px-6 py-8 text-center"
      >
        <span class="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground" aria-hidden="true">
          <ClipboardList class="size-5" />
        </span>
        <p class="text-sm font-medium text-foreground">Tidak ada riwayat pelajaran pada filter ini.</p>
        <p class="text-sm text-muted-foreground">Coba pilih mata pelajaran atau status yang lain.</p>
        <Button variant="outline" size="sm" class="mt-1" onclick={resetFilters}>Reset filter</Button>
      </div>
    {:else}
      <p class="text-xs text-muted-foreground tabular-nums">
        Menampilkan {startItem}–{endItem} dari {filteredItems.length} sesi
      </p>

      {#key `${safePage}-${selectedSubject}-${selectedStatus}`}
        {@render sessionList(visibleItems, false, true, true)}
      {/key}

      {#if totalPages > 1}
        <nav aria-label="Navigasi halaman riwayat pelajaran" class="flex items-center justify-center gap-1 pt-1">
          <Button
            variant="outline"
            size="sm"
            class="size-9 p-0"
            disabled={safePage <= 1}
            aria-label="Halaman sebelumnya"
            onclick={() => goToPage(safePage - 1)}
          >
            <ChevronLeft class="size-4" aria-hidden="true" />
          </Button>

          {#each pageItems as item (item)}
            {#if typeof item === "number"}
              <Button
                variant={item === safePage ? "default" : "outline"}
                size="sm"
                class="h-9 min-w-9 px-2.5 tabular-nums"
                aria-label="Halaman {item}"
                aria-current={item === safePage ? "page" : undefined}
                onclick={() => goToPage(item)}
              >
                {item}
              </Button>
            {:else}
              <span class="flex size-9 items-center justify-center text-sm text-muted-foreground select-none" aria-hidden="true">
                ...
              </span>
            {/if}
          {/each}

          <Button
            variant="outline"
            size="sm"
            class="size-9 p-0"
            disabled={safePage >= totalPages}
            aria-label="Halaman berikutnya"
            onclick={() => goToPage(safePage + 1)}
          >
            <ChevronRight class="size-4" aria-hidden="true" />
          </Button>
        </nav>
      {/if}
    {/if}
  </section>

  {#if report.eventItems.length > 0}
    <section class="flex flex-col gap-2" data-testid="event-history">
      <h2 class="font-semibold">Kehadiran kegiatan sekolah</h2>
      <p class="text-sm text-muted-foreground">
        Dicatat terpisah dan tidak memengaruhi rekap pelajaran: hadir {report.eventCounts.HADIR + report.eventCounts.TERLAMBAT} dari
        {report.eventCounts.total} sesi kegiatan.
      </p>
      <PagedList items={report.eventItems} size={ROWS_PER_PAGE} label="Halaman kehadiran kegiatan sekolah">
        {#snippet children(items)}{@render sessionList(items)}{/snippet}
      </PagedList>
    </section>
  {/if}

  {#if report.dailyItems.length > 0}
    <section class="flex flex-col gap-2" data-testid="daily-history">
      <h2 class="font-semibold">Absen harian (pagi dan pulang)</h2>
      <p class="text-sm text-muted-foreground">
        Dicatat wali kelas dan tidak memengaruhi rekap pelajaran: hadir pagi {report.dailyCounts.HADIR +
          report.dailyCounts.TERLAMBAT} dari {report.dailyCounts.total} hari, terlambat {report.dailyCounts.TERLAMBAT} kali{report
          .dailyCounts.tidakSelesai > 0
          ? `, tidak absen pulang ${report.dailyCounts.tidakSelesai} kali`
          : ""}.
      </p>
      <PagedList items={report.dailyItems} size={ROWS_PER_PAGE} label="Halaman absen harian">
        {#snippet children(items)}{@render sessionList(items, true)}{/snippet}
      </PagedList>
    </section>
  {/if}

  <CalendarEventList events={report.calendar} title="Hari libur dan kegiatan sekolah" />

  {#if report.leaves.length > 0}
    <section class="flex flex-col gap-2">
      <h2 class="font-semibold">{leaveTitle}</h2>
      <PagedList items={report.leaves} size={ROWS_PER_PAGE} label="Halaman izin">
        {#snippet children(leaves)}
          <ul class="flex flex-col gap-2">
            {#each leaves as l (l.id)}
              <li class="surface flex flex-col gap-1 p-3 text-sm">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <span class="font-medium">{LEAVE_TYPE_LABEL[l.type]} · {formatLeaveRange(l.dateFrom, l.dateTo)}</span>
                  <LeaveStatusBadge status={l.status} type={l.type} />
                </div>
                <p class="text-muted-foreground">{l.type === "PKL" ? `Tempat PKL: ${l.reason}` : l.reason}</p>
                <LeaveAttachment attachment={l.attachment} />
              </li>
            {/each}
          </ul>
        {/snippet}
      </PagedList>
    </section>
  {/if}
</div>

<style>
  @media (prefers-reduced-motion: no-preference) {
    :global(.history-page-enter) {
      animation: history-fade-in 160ms cubic-bezier(0.22, 1, 0.36, 1);
    }
  }

  @keyframes history-fade-in {
    from {
      opacity: 0.35;
      transform: translateY(4px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }
</style>
