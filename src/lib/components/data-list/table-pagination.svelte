<script lang="ts" generics="T">
  // Paginasi bernomor untuk tabel data admin yang berpotensi ratusan baris (siswa, orang tua, jadwal, guru, dll.).
  // Gaya selaras dengan paginasi riwayat sesi guru: slot angka tetap agar tombol `<` dan `>` tidak bergeser.
  import ChevronLeft from "@lucide/svelte/icons/chevron-left";
  import ChevronRight from "@lucide/svelte/icons/chevron-right";
  import { onMount, tick, type Snippet } from "svelte";
  import { Button } from "#lib/components/ui/button/index.js";
  import { selectClassName } from "#lib/styles.js";
  import { cn } from "#lib/utils.js";

  type PageItem = number | "ellipsis-start" | "ellipsis-end";

  let {
    items,
    desktopSize = 20,
    mobileSize = 10,
    pageSizeOptions,
    unit = "data",
    label = "Navigasi halaman",
    footerClass,
    class: className,
    children,
  }: {
    items: T[];
    /** Jumlah baris per halaman di layar md ke atas. */
    desktopSize?: number;
    /** Jumlah baris per halaman di layar HP. */
    mobileSize?: number;
    /** Pilihan batas baris per halaman (misalnya `[10, 20, 50]`). Jika kosong, pemilih tidak tampil. */
    pageSizeOptions?: number[];
    /** Satuan di keterangan "Menampilkan 1–20 dari 250 {unit}". */
    unit?: string;
    /** Label aksesibilitas untuk elemen `<nav>`. */
    label?: string;
    /** Kelas tambahan untuk baris footer paginasi (misalnya border-t dan padding di dalam kartu). */
    footerClass?: string;
    /** Kelas tambahan untuk pembungkus utama paginasi. */
    class?: string;
    children: Snippet<[T[]]>;
  } = $props();

  let isDesktop = $state(true);
  let customSize = $state<number | null>(null);
  // `$derived` yang boleh diisi: otomatis kembali ke halaman 1 saat `items` berubah (misalnya setelah filter/cari).
  let currentPage = $derived.by(() => {
    void items;
    return 1;
  });
  let topEl = $state<HTMLDivElement | null>(null);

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

  const defaultPerPage = $derived(isDesktop ? desktopSize : mobileSize);
  const sizeOptions = $derived(
    pageSizeOptions?.length ? [...new Set([...pageSizeOptions, defaultPerPage])].sort((a, b) => a - b) : [],
  );
  const perPage = $derived(customSize ?? defaultPerPage);
  const totalPages = $derived(Math.max(1, Math.ceil(items.length / perPage)));
  const showFooter = $derived(
    totalPages > 1 || (sizeOptions.length > 0 && items.length > 0 && (customSize !== null || items.length > defaultPerPage)),
  );
  const safePage = $derived(Math.min(currentPage, totalPages));
  const startIndex = $derived((safePage - 1) * perPage);
  const visibleItems = $derived(items.slice(startIndex, startIndex + perPage));
  const startItem = $derived(items.length === 0 ? 0 : startIndex + 1);
  const endItem = $derived(Math.min(startIndex + perPage, items.length));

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

  async function goToPage(page: number) {
    const next = Math.max(1, Math.min(page, totalPages));
    if (next === safePage) return;
    currentPage = next;
    await tick();
    if (topEl && topEl.getBoundingClientRect().top < 80) {
      topEl.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }
</script>

<div bind:this={topEl} class={cn("flex scroll-mt-24 flex-col gap-3", className)}>
  {@render children(visibleItems)}

  {#if showFooter}
    <div class={cn("flex flex-col items-center justify-between gap-2 pt-1 sm:flex-row", footerClass)}>
      <p class="text-xs text-muted-foreground tabular-nums">
        Menampilkan {startItem}–{endItem} dari {items.length}
        {unit}
      </p>

      <div class="flex flex-wrap items-center justify-center gap-3">
        {#if totalPages > 1}
          <nav aria-label={label} class="flex items-center justify-center gap-1">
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
                <span
                  class="flex size-9 items-center justify-center text-sm text-muted-foreground select-none"
                  aria-hidden="true"
                >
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

        {#if sizeOptions.length > 0}
          <label class="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <span>Halaman:</span>
            <select
              aria-label="Jumlah baris per halaman"
              value={String(perPage)}
              onchange={(e) => {
                customSize = Number(e.currentTarget.value);
                currentPage = 1;
              }}
              class={cn(selectClassName, "h-9 w-auto py-1 pr-7 pl-2.5 text-xs font-medium text-foreground")}
            >
              {#each sizeOptions as opt (opt)}
                <option value={String(opt)}>{opt} / hlm</option>
              {/each}
            </select>
          </label>
        {/if}
      </div>
    </div>
  {/if}
</div>
