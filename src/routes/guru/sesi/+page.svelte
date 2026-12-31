<script lang="ts">
  import CalendarDays from "@lucide/svelte/icons/calendar-days";
  import ChevronLeft from "@lucide/svelte/icons/chevron-left";
  import ChevronRight from "@lucide/svelte/icons/chevron-right";
  import ClipboardList from "@lucide/svelte/icons/clipboard-list";
  import Search from "@lucide/svelte/icons/search";
  import X from "@lucide/svelte/icons/x";
  import { onMount } from "svelte";
  import { compareClassNames } from "#lib/academic.js";
  import LiveBadge from "#lib/components/attendance/live-badge.svelte";
  import { Button } from "#lib/components/ui/button/index.js";
  import { Input } from "#lib/components/ui/input/index.js";
  import { selectClassName } from "#lib/styles.js";
  import { cn } from "#lib/utils.js";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();

  const MOBILE_PER_PAGE = 5;
  const DESKTOP_PER_PAGE = 10;

  type PageItem = number | "ellipsis-start" | "ellipsis-end";

  let isDesktop = $state(false);
  let selectedClass = $state("");
  let selectedMonth = $state("");
  let searchQuery = $state("");
  let currentPage = $state(1);
  let listTopEl = $state<HTMLDivElement | null>(null);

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

  const classOptions = $derived([...new Set(data.sessions.flatMap((s) => s.classes))].sort(compareClassNames));
  const monthOptions = $derived([...new Set(data.sessions.map((s) => s.month))]);
  const normalizedQuery = $derived(searchQuery.trim().toLowerCase());

  const filteredSessions = $derived(
    data.sessions.filter(
      (s) =>
        (selectedClass === "" || s.classes.includes(selectedClass)) &&
        (selectedMonth === "" || s.month === selectedMonth) &&
        (normalizedQuery === "" ||
          s.heading.toLowerCase().includes(normalizedQuery) ||
          s.date.toLowerCase().includes(normalizedQuery)),
    ),
  );

  const perPage = $derived(isDesktop ? DESKTOP_PER_PAGE : MOBILE_PER_PAGE);
  const totalPages = $derived(Math.max(1, Math.ceil(filteredSessions.length / perPage)));
  const safePage = $derived(Math.min(currentPage, totalPages));

  const startIndex = $derived((safePage - 1) * perPage);
  const visibleSessions = $derived(filteredSessions.slice(startIndex, startIndex + perPage));
  const startItem = $derived(filteredSessions.length === 0 ? 0 : startIndex + 1);
  const endItem = $derived(Math.min(startIndex + perPage, filteredSessions.length));

  // Jumlah slot dibuat tetap (5 slot di HP saat > 5 halaman, 7 slot di desktop saat > 7 halaman)
  // dengan ukuran tiap slot seragam agar tombol `<` dan `>` tidak bergeser saat pindah halaman.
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
    // Hanya scroll halus ke atas jika bagian atas daftar sudah tergulung melewati header sticky.
    if (listTopEl && listTopEl.getBoundingClientRect().top < 64) {
      listTopEl.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  function resetFilters() {
    selectedClass = "";
    selectedMonth = "";
    searchQuery = "";
    currentPage = 1;
  }
</script>

<div bind:this={listTopEl} class="flex scroll-mt-20 flex-col gap-5 pb-4 lg:pb-0">
  <div class="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
    <div>
      <h1 class="text-2xl font-bold">Riwayat sesi</h1>
      {#if filteredSessions.length > 0}
        <p class="mt-0.5 text-sm text-muted-foreground tabular-nums">
          Menampilkan {startItem}–{endItem} dari {filteredSessions.length} sesi
        </p>
      {/if}
    </div>

    <div class="grid grid-cols-2 gap-2 md:flex md:items-center">
      <select
        bind:value={selectedClass}
        onchange={() => (currentPage = 1)}
        aria-label="Filter kelas"
        class={cn(selectClassName, "truncate text-sm md:w-40")}
      >
        <option value="">Semua Kelas</option>
        {#each classOptions as cls (cls)}
          <option value={cls}>{cls}</option>
        {/each}
      </select>
      <select
        bind:value={selectedMonth}
        onchange={() => (currentPage = 1)}
        aria-label="Filter bulan"
        class={cn(selectClassName, "truncate text-sm md:w-44")}
      >
        <option value="">Semua Bulan</option>
        {#each monthOptions as month (month)}
          <option value={month}>{month}</option>
        {/each}
      </select>
      <div class="relative col-span-2 md:w-48">
        <Search
          class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          type="search"
          bind:value={searchQuery}
          oninput={() => (currentPage = 1)}
          placeholder="Cari mapel atau tanggal..."
          aria-label="Cari riwayat sesi"
          class="pr-8 pl-9 text-sm [&::-webkit-search-cancel-button]:hidden"
        />
        {#if searchQuery}
          <button
            type="button"
            onclick={() => {
              searchQuery = "";
              currentPage = 1;
            }}
            aria-label="Hapus pencarian"
            class="absolute inset-y-0 right-0 flex w-8 items-center justify-center rounded-r-lg text-muted-foreground hover:text-foreground"
          >
            <X class="size-4" aria-hidden="true" />
          </button>
        {/if}
      </div>
    </div>
  </div>

  {#if data.sessions.length === 0}
    <div
      class="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed bg-card/50 px-6 py-10 text-center"
    >
      <span class="flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary" aria-hidden="true">
        <ClipboardList class="size-6" />
      </span>
      <p class="text-sm font-medium text-foreground">Belum pernah membuka sesi absensi.</p>
      <p class="text-sm text-muted-foreground">Riwayat sesi absensi yang pernah Anda buka akan muncul di sini.</p>
    </div>
  {:else if filteredSessions.length === 0}
    <div
      class="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed bg-card/50 px-6 py-10 text-center"
    >
      <span class="flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary" aria-hidden="true">
        <ClipboardList class="size-6" />
      </span>
      <p class="text-sm font-medium text-foreground">Tidak ada sesi absensi pada filter ini.</p>
      <p class="text-sm text-muted-foreground">Coba pilih kelas, bulan, atau kata kunci yang lain.</p>
      <Button variant="outline" size="sm" class="mt-1" onclick={resetFilters}>Reset filter</Button>
    </div>
  {:else}
    {#key `${safePage}-${selectedClass}-${selectedMonth}-${normalizedQuery}`}
      <ul class="session-page-enter flex flex-col gap-2.5">
        {#each visibleSessions as s (s.id)}
          <li>
            <a
              href="/guru/sesi/{s.id}"
              class="surface group flex items-center justify-between gap-3 p-4 transition-colors hover:border-primary/30 hover:bg-muted/30"
            >
              <span class="flex min-w-0 items-center gap-3.5">
                <span
                  class="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary transition-colors group-hover:bg-primary/15"
                  aria-hidden="true"
                >
                  <CalendarDays class="size-5" />
                </span>
                <span class="flex min-w-0 flex-col gap-0.5">
                  <span class="flex flex-wrap items-center gap-2 font-semibold break-words text-foreground">
                    {s.heading}
                    {#if s.open}<LiveBadge />{/if}
                  </span>
                  <span class="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm text-muted-foreground">
                    <span>{s.date}, {s.time}</span>
                    <span class="inline-flex items-center gap-1.5 font-medium text-foreground/80 tabular-nums">
                      <span
                        class={cn("size-1.5 rounded-full", s.attendanceCount > 0 ? "bg-primary" : "bg-destructive")}
                        aria-hidden="true"
                      ></span>
                      {s.attendanceCount} siswa absen
                    </span>
                  </span>
                </span>
              </span>
              <span
                class="hidden shrink-0 rounded-lg border bg-background px-3.5 py-1.5 text-xs font-medium text-foreground shadow-2xs transition-colors group-hover:bg-muted sm:inline-flex"
              >
                Lihat Detail
              </span>
            </a>
          </li>
        {/each}
      </ul>
    {/key}

    {#if totalPages > 1}
      <nav aria-label="Navigasi halaman riwayat sesi" class="flex items-center justify-center gap-1 pt-2">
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
</div>

<style>
  @media (prefers-reduced-motion: no-preference) {
    .session-page-enter {
      animation: session-fade-in 160ms cubic-bezier(0.22, 1, 0.36, 1);
    }
  }

  @keyframes session-fade-in {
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
