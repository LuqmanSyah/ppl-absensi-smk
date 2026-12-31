<script lang="ts">
  // D-27: catatan PKL oleh Admin TU. Pilih kelas, centang siswa (biasanya satu kelas sekaligus), isi tanggal dan
  // tempat PKL. Aturannya ditulis di halaman, angkanya sama dengan pemeriksaan di #lib/server/internship.ts.
  import BarChart3 from "@lucide/svelte/icons/bar-chart-3";
  import Building2 from "@lucide/svelte/icons/building-2";
  import Calendar from "@lucide/svelte/icons/calendar";
  import ChevronDown from "@lucide/svelte/icons/chevron-down";
  import Lightbulb from "@lucide/svelte/icons/lightbulb";
  import Plus from "@lucide/svelte/icons/plus";
  import School from "@lucide/svelte/icons/school";
  import Search from "@lucide/svelte/icons/search";
  import Users from "@lucide/svelte/icons/users";
  import X from "@lucide/svelte/icons/x";
  import { enhance } from "$app/forms";
  import { formatLeaveRange } from "#lib/attendance/labels.js";
  import Avatar from "#lib/components/avatar.svelte";
  import InternshipEndForm from "#lib/components/attendance/internship-end-form.svelte";
  import { EmptyRow, TablePagination } from "#lib/components/data-list/index.js";
  import { ActionForm, ConfirmActionButton, FieldError, TextField } from "#lib/components/form/index.js";
  import PageHeader from "#lib/components/page-header.svelte";
  import { Button, buttonVariants } from "#lib/components/ui/button/index.js";
  import { Input } from "#lib/components/ui/input/index.js";
  import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "#lib/components/ui/table/index.js";
  import { selectClassName } from "#lib/styles.js";
  import { INTERNSHIP_MAX_AHEAD_DAYS, INTERNSHIP_MAX_BACKDATE_DAYS, INTERNSHIP_MAX_DAYS } from "#lib/validation/leave.js";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();

  let searchQuery = $state("");
  let addingPlace = $state(false);
  let studentList = $state<HTMLElement>();
  let createFormWrap = $state<HTMLElement>();

  const activeCount = $derived(data.internships.filter((p) => p.state === "BERJALAN").length);
  const upcomingCount = $derived(data.internships.filter((p) => p.state === "BELUM").length);
  const endedCount = $derived(data.internships.filter((p) => p.state === "SELESAI").length);
  const allPlaces = $derived([
    ...new Set([...data.registeredPlaces, ...data.internships.map((p) => p.place.trim()).filter(Boolean)]),
  ]);

  function fillPlace(place: string) {
    const input = createFormWrap?.querySelector<HTMLInputElement>('input[name="place"]');
    if (!input) return;
    input.value = place;
    input.focus();
  }

  const normalizedQuery = $derived(searchQuery.trim().toLowerCase());
  const filteredInternships = $derived(
    normalizedQuery
      ? data.internships.filter(
          (p) =>
            p.student.name.toLowerCase().includes(normalizedQuery) ||
            p.student.nis.toLowerCase().includes(normalizedQuery) ||
            p.place.toLowerCase().includes(normalizedQuery),
        )
      : data.internships,
  );

  function durationDays(from: Date, to: Date) {
    return Math.max(1, Math.round((to.getTime() - from.getTime()) / 86_400_000) + 1);
  }

  /** Centang atau hapus centang semua siswa. Langsung ke DOM supaya tetap ikut dikosongkan saat form direset. */
  function checkAll(checked: boolean) {
    studentList?.querySelectorAll<HTMLInputElement>('input[name="studentIds"]').forEach((c) => (c.checked = checked));
  }
</script>

<PageHeader
  title="Praktek Kerja Lapangan (PKL)"
  description="Catat dan kelola siswa yang sedang melaksanakan PKL agar absensi di sekolah otomatis disesuaikan (tidak dihitung alpa)."
/>

<div class="flex flex-col gap-6">
  <!-- 3 Kartu Ringkasan Atas -->
  <div class="grid grid-cols-1 gap-3 lg:grid-cols-3">
    <section class="surface flex flex-col gap-2 p-4" aria-labelledby="pkl-rules" data-testid="pkl-rules">
      <details class="group">
        <summary
          class="flex cursor-pointer list-none items-center justify-between gap-2 text-sm font-semibold text-foreground [&::-webkit-details-marker]:hidden"
        >
          <span class="inline-flex items-center gap-2">
            <Lightbulb class="size-4 text-primary" aria-hidden="true" />
            <span id="pkl-rules">Aturan Dasar PKL</span>
          </span>
          <ChevronDown class="size-4 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden="true" />
        </summary>
        <ul class="mt-2.5 flex list-disc flex-col gap-1 border-t pt-2.5 pl-4 text-xs text-muted-foreground">
          <li>Dicatat oleh <strong class="text-foreground">Admin TU</strong>, berlaku langsung tanpa persetujuan.</li>
          <li>
            Tanggal mulai paling lama {INTERNSHIP_MAX_BACKDATE_DAYS} hari lalu s.d. {INTERNSHIP_MAX_AHEAD_DAYS} hari ke depan. Maksimal
            {INTERNSHIP_MAX_DAYS} hari.
          </li>
          <li>Siswa yang sudah punya izin, sakit, dispensasi, atau PKL di rentang tanggal itu otomatis dilewati.</li>
          <li>
            Gunakan <strong class="text-foreground">Ubah tanggal selesai</strong> untuk menarik/memperpanjang, atau
            <strong class="text-foreground">Hapus</strong> jika salah input.
          </li>
        </ul>
      </details>
      <p class="text-xs leading-relaxed text-muted-foreground">
        Selama PKL, siswa <strong class="text-foreground">tidak dihitung hadir dan tidak dihitung alpa</strong>. Status di daftar
        hadir: <strong class="text-foreground">PKL</strong>. Maks. {INTERNSHIP_MAX_DAYS} hari.
      </p>
    </section>

    <section class="surface flex flex-col gap-2 p-4">
      <h2 class="inline-flex items-center gap-2 text-sm font-semibold text-foreground">
        <BarChart3 class="size-4 text-primary" aria-hidden="true" />
        Statistik PKL
      </h2>
      <p class="text-xs leading-relaxed text-muted-foreground tabular-nums">
        <strong class="text-foreground">{activeCount}</strong> Siswa Sedang PKL ·
        <strong class="text-foreground">{upcomingCount}</strong> Belum Mulai ·
        <strong class="text-foreground">{endedCount}</strong> Selesai
      </p>
    </section>

    <section class="surface flex flex-col gap-2.5 p-4">
      <div class="flex items-center justify-between gap-2">
        <h2 class="inline-flex items-center gap-2 text-sm font-semibold text-foreground">
          <Building2 class="size-4 text-primary" aria-hidden="true" />
          Tempat PKL Terdaftar
        </h2>
        <button
          type="button"
          onclick={() => (addingPlace = !addingPlace)}
          class="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-primary hover:bg-primary/10"
        >
          {#if addingPlace}
            <X class="size-3.5" aria-hidden="true" />
            Tutup
          {:else}
            <Plus class="size-3.5" aria-hidden="true" />
            Tambah
          {/if}
        </button>
      </div>

      {#if addingPlace}
        <form
          method="POST"
          action="?/addPlace"
          use:enhance={() => {
            return async ({ result, update }) => {
              await update({ navigate: false });
              if (result.type === "success") addingPlace = false;
            };
          }}
          class="flex gap-1.5"
        >
          <Input
            name="placeName"
            placeholder="Contoh: PT Telkom Indonesia"
            aria-label="Tambah nama tempat PKL terdaftar"
            required
            class="h-8 text-xs"
          />
          <Button type="submit" size="sm" class="h-8 px-2.5 text-xs">Simpan</Button>
        </form>
      {/if}

      {#if allPlaces.length === 0}
        <p class="text-xs text-muted-foreground">Belum ada tempat PKL terdaftar. Klik Tambah untuk mendaftarkan mitra PKL.</p>
      {:else}
        <div class="flex flex-wrap gap-1.5">
          {#each allPlaces as place (place)}
            {@const isRegistered = data.registeredPlaces.includes(place)}
            <span class="inline-flex items-center gap-1 rounded-lg border bg-muted/40 px-2 py-0.5 text-xs text-foreground">
              <button
                type="button"
                onclick={() => fillPlace(place)}
                title={data.className ? "Klik untuk isi Tempat PKL" : place}
                class="max-w-44 truncate text-left hover:text-primary"
              >
                {place}
              </button>
              {#if isRegistered}
                <form
                  method="POST"
                  action="?/removePlace"
                  use:enhance={() => {
                    return async ({ update }) => {
                      await update({ navigate: false });
                    };
                  }}
                  class="inline-flex"
                >
                  <input type="hidden" name="placeName" value={place} />
                  <button
                    type="submit"
                    aria-label="Hapus {place} dari daftar tempat PKL"
                    class="rounded text-muted-foreground hover:text-destructive"
                  >
                    <X class="size-3" aria-hidden="true" />
                  </button>
                </form>
              {/if}
            </span>
          {/each}
        </div>
      {/if}
    </section>
  </div>

  <!-- Form Catat Siswa PKL -->
  <section class="surface flex flex-col gap-4 p-5" bind:this={createFormWrap}>
    <h2 class="text-base font-semibold">Catat Siswa PKL</h2>

    <div class="grid grid-cols-1 gap-3 lg:grid-cols-[auto_1fr] lg:items-start">
      <!-- Pilih Kelas -->
      <form method="get" action="/admin/pkl" class="flex flex-wrap items-end gap-2">
        <label class="flex flex-col gap-1.5 text-sm font-medium">
          <span class="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <School class="size-3.5" aria-hidden="true" />
            Kelas
          </span>
          <select
            name="kelas"
            value={data.className ?? ""}
            onchange={(e) => e.currentTarget.form?.requestSubmit()}
            class="{selectClassName} min-w-40"
          >
            <option value="">Pilih kelas</option>
            {#each data.classNames as c (c)}
              <option value={c}>{c}</option>
            {/each}
          </select>
        </label>
        <button type="submit" class={buttonVariants({ variant: "outline" })}>Tampilkan siswa</button>
      </form>

      {#if !data.className}
        <!-- Pratinjau baris form sebelum kelas dipilih agar tata letak tetap penuh dan rapi -->
        <div class="grid grid-cols-1 gap-3 opacity-60 md:grid-cols-3">
          <div class="flex flex-col gap-1.5">
            <span class="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <Users class="size-3.5" aria-hidden="true" />
              Pilih Siswa
            </span>
            <div class="flex h-11 items-center rounded-lg border bg-muted/40 px-3 text-sm text-muted-foreground md:h-10">
              Pilih kelas terlebih dahulu
            </div>
          </div>
          <div class="flex flex-col gap-1.5">
            <span class="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <Calendar class="size-3.5" aria-hidden="true" />
              Tanggal Mulai – Selesai
            </span>
            <div class="flex h-11 items-center rounded-lg border bg-muted/40 px-3 text-sm text-muted-foreground md:h-10">
              Tentukan setelah pilih kelas
            </div>
          </div>
          <div class="flex flex-col gap-1.5">
            <span class="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <Building2 class="size-3.5" aria-hidden="true" />
              Tempat PKL
            </span>
            <div class="flex h-11 items-center rounded-lg border bg-muted/40 px-3 text-sm text-muted-foreground md:h-10">
              Contoh: PT Telkom Indonesia
            </div>
          </div>
        </div>
      {/if}
    </div>

    {#if data.className}
      <ActionForm action="?/create" submitLabel="Simpan PKL" class="flex flex-col gap-4 border-t pt-4">
        <div class="grid grid-cols-1 gap-3 md:grid-cols-[1fr_1fr_1.4fr]">
          <TextField name="dateFrom" label="Mulai PKL" type="date" defaultValue={data.today} required />
          <TextField name="dateTo" label="Selesai PKL" type="date" required />
          <div class="flex flex-col gap-1">
            <TextField
              name="place"
              label="Tempat PKL"
              list="pkl-places-list"
              maxlength={200}
              placeholder="Contoh: PT Telkom Indonesia"
              hint="Ketik atau pilih dari Tempat PKL Terdaftar."
              required
            />
            {#if allPlaces.length > 0}
              <datalist id="pkl-places-list">
                {#each allPlaces as place (place)}
                  <option value={place}></option>
                {/each}
              </datalist>
            {/if}
          </div>
        </div>

        <fieldset class="flex flex-col gap-2.5 rounded-xl border bg-muted/20 p-3.5" bind:this={studentList}>
          <div class="flex flex-wrap items-center justify-between gap-2">
            <legend class="inline-flex items-center gap-1.5 text-sm font-medium">
              <Users class="size-4 text-muted-foreground" aria-hidden="true" />
              Pilih siswa kelas {data.className}
            </legend>
            {#if data.students.length > 0}
              <div class="flex flex-wrap gap-1.5">
                <Button type="button" variant="outline" size="sm" onclick={() => checkAll(true)}>Pilih semua</Button>
                <Button type="button" variant="ghost" size="sm" onclick={() => checkAll(false)}>Hapus pilihan</Button>
              </div>
            {/if}
          </div>
          {#if data.students.length === 0}
            <p class="text-sm text-muted-foreground">Tidak ada siswa aktif di kelas ini.</p>
          {:else}
            <div class="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {#each data.students as s (s.id)}
                <label
                  class="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-border/60 bg-card px-3 py-2 text-sm transition-colors hover:bg-muted/60 has-[:checked]:border-primary/40 has-[:checked]:bg-primary/5 md:min-h-0"
                >
                  <input type="checkbox" name="studentIds" value={s.id} class="size-5 shrink-0 accent-primary md:size-4" />
                  <span class="min-w-0">
                    <span class="font-medium text-foreground">{s.name}</span>
                    <span class="ml-1 font-mono text-xs text-muted-foreground">{s.nis}</span>
                  </span>
                </label>
              {/each}
            </div>
          {/if}
          <FieldError name="studentIds" />
        </fieldset>
      </ActionForm>
    {/if}
  </section>

  <!-- Daftar Siswa PKL -->
  <section class="flex flex-col gap-3" aria-labelledby="pkl-list">
    <div class="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
      <div class="flex items-center gap-2">
        <h2 id="pkl-list" class="text-base font-semibold">
          {data.className ? `PKL siswa kelas ${data.className}` : "Daftar Siswa PKL"}
        </h2>
        <span class="text-xs text-muted-foreground tabular-nums">({filteredInternships.length} siswa)</span>
      </div>
      {#if data.internships.length > 0}
        <div class="relative w-full sm:w-64">
          <Search
            class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="search"
            bind:value={searchQuery}
            placeholder="Cari nama siswa atau tempat PKL..."
            aria-label="Cari nama siswa atau tempat PKL"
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
      {/if}
    </div>

    <TablePagination
      items={filteredInternships}
      desktopSize={15}
      mobileSize={10}
      unit="catatan PKL"
      label="Navigasi halaman catatan PKL"
    >
      {#snippet children(internships)}
        <div class="surface overflow-x-auto">
          <Table class="table-stack">
            <TableHeader class="bg-muted/40">
              <TableRow class="hover:bg-transparent">
                <TableHead class="text-xs font-semibold tracking-wider text-muted-foreground uppercase">Siswa & Kelas</TableHead>
                <TableHead class="text-xs font-semibold tracking-wider text-muted-foreground uppercase">Tanggal PKL</TableHead>
                <TableHead class="text-xs font-semibold tracking-wider text-muted-foreground uppercase">Durasi</TableHead>
                <TableHead class="text-xs font-semibold tracking-wider text-muted-foreground uppercase">Tempat PKL</TableHead>
                <TableHead class="text-xs font-semibold tracking-wider text-muted-foreground uppercase">Status</TableHead>
                <TableHead class="text-xs font-semibold tracking-wider text-muted-foreground uppercase">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {#if data.internships.length === 0}
                <EmptyRow colSpan={6}>Belum ada catatan PKL.</EmptyRow>
              {:else if internships.length === 0}
                <EmptyRow colSpan={6}>Tidak ada catatan PKL yang cocok dengan "{searchQuery.trim()}".</EmptyRow>
              {/if}
              {#each internships as p (p.id)}
                <TableRow data-testid="pkl-row" class="align-middle hover:bg-muted/20">
                  <TableCell class="py-3.5">
                    <div class="flex items-center gap-3">
                      <Avatar name={p.student.name} class="hidden size-8 shrink-0 text-xs sm:inline-flex" />
                      <div class="min-w-0">
                        <span class="block font-semibold text-foreground">{p.student.name}</span>
                        <span class="block text-xs text-muted-foreground">NIS {p.student.nis} · {p.student.className}</span>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell class="py-3.5 whitespace-nowrap">
                    <span class="inline-flex items-center gap-1.5 text-sm text-foreground">
                      <Calendar class="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                      {formatLeaveRange(p.dateFrom, p.dateTo)}
                    </span>
                  </TableCell>
                  <TableCell class="py-3.5 whitespace-nowrap">
                    <span
                      class="inline-flex rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-foreground tabular-nums"
                    >
                      {durationDays(p.dateFrom, p.dateTo)} hari
                    </span>
                  </TableCell>
                  <TableCell class="max-w-xs py-3.5 whitespace-normal max-md:max-w-none">
                    <span class="inline-flex items-start gap-1.5 text-sm text-foreground">
                      <Building2 class="mt-0.5 size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                      <span>{p.place}</span>
                    </span>
                  </TableCell>
                  <TableCell class="py-3.5 whitespace-nowrap">
                    {#if p.state === "BERJALAN"}
                      <span
                        class="inline-flex items-center gap-1.5 rounded-full bg-info/15 px-2.5 py-0.5 text-xs font-semibold text-info"
                      >
                        <span class="size-1.5 rounded-full bg-info" aria-hidden="true"></span>
                        Sedang PKL
                      </span>
                    {:else if p.state === "BELUM"}
                      <span
                        class="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary"
                      >
                        <span class="size-1.5 rounded-full bg-primary" aria-hidden="true"></span>
                        Belum mulai
                      </span>
                    {:else}
                      <span
                        class="inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground"
                      >
                        <span class="size-1.5 rounded-full bg-muted-foreground/60" aria-hidden="true"></span>
                        Selesai
                      </span>
                    {/if}
                  </TableCell>
                  <!-- Tombol, form, dan pesannya bersusun ke bawah dengan lebar tetap, supaya pertanyaan konfirmasi Hapus terbaca utuh. -->
                  <TableCell class="w-72 py-3.5 whitespace-normal max-md:w-auto max-md:pt-1">
                    <div class="flex flex-col items-start gap-2">
                      <InternshipEndForm leaveId={p.id} studentName={p.student.name} dateTo={p.dateToIso} />
                      <ConfirmActionButton
                        action="?/cancel"
                        fields={{ leaveId: String(p.id) }}
                        label="Hapus"
                        confirmLabel="Hapus catatan PKL {p.student.name}? Pelajaran di tanggal itu bisa menjadi alpa."
                        variant="default"
                        buttonClass="bg-destructive text-white shadow-destructive/20 hover:bg-destructive/90"
                      />
                    </div>
                  </TableCell>
                </TableRow>
              {/each}
            </TableBody>
          </Table>
        </div>
      {/snippet}
    </TablePagination>
  </section>
</div>
