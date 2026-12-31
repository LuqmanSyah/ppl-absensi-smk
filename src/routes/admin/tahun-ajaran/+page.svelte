<script lang="ts">
  import Calendar from "@lucide/svelte/icons/calendar";
  import CalendarDays from "@lucide/svelte/icons/calendar-days";
  import School from "@lucide/svelte/icons/school";
  import { formatDay } from "#lib/academic.js";
  import { AddButton, EditLink, EmptyRow } from "#lib/components/data-list/index.js";
  import PageHeader from "#lib/components/page-header.svelte";
  import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "#lib/components/ui/table/index.js";
  import { cn } from "#lib/utils.js";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
</script>

<PageHeader
  title="Tahun Ajaran"
  description="Semester berjalan ditentukan otomatis dari tanggal hari ini. Jadwal pelajaran disusun per semester, dan kelas per tahun ajaran."
>
  {#snippet action()}<AddButton href="/admin/tahun-ajaran/baru" label="Tambah tahun ajaran" />{/snippet}
</PageHeader>
<div class="surface overflow-x-auto">
  <Table>
    <TableHeader class="bg-muted/40">
      <TableRow class="hover:bg-transparent">
        <TableHead class="text-xs font-semibold tracking-wider text-muted-foreground uppercase">Tahun Ajaran</TableHead>
        <TableHead class="text-xs font-semibold tracking-wider text-muted-foreground uppercase">Semester Ganjil</TableHead>
        <TableHead class="text-xs font-semibold tracking-wider text-muted-foreground uppercase">Semester Genap</TableHead>
        <TableHead class="text-xs font-semibold tracking-wider text-muted-foreground uppercase">Kelas Terkait</TableHead>
        <TableHead class="text-right text-xs font-semibold tracking-wider text-muted-foreground uppercase">Aksi</TableHead>
      </TableRow>
    </TableHeader>
    <TableBody>
      {#if data.years.length === 0}
        <EmptyRow colSpan={5}>
          Belum ada tahun ajaran. Mulai dengan menambahkan tahun ajaran yang sedang berjalan, lalu kelas dan jadwalnya.
        </EmptyRow>
      {/if}
      {#each data.years as y (y.id)}
        <TableRow data-testid="year-{y.name}" class="align-middle hover:bg-muted/20">
          <TableCell class="py-5">
            <div class="flex flex-col gap-1.5">
              <div class="flex flex-wrap items-center gap-2">
                <span class="text-base font-bold tracking-tight text-foreground">{y.name}</span>
                {#if y.status === "ACTIVE"}
                  <span
                    class="inline-flex items-center gap-1.5 rounded-full bg-success/15 px-2.5 py-0.5 text-xs font-semibold text-success"
                  >
                    <span class="size-1.5 rounded-full bg-success" aria-hidden="true"></span>
                    Berjalan
                  </span>
                {:else if y.status === "UPCOMING"}
                  <span
                    class="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary"
                  >
                    Mendatang
                  </span>
                {:else}
                  <span
                    class="inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground"
                  >
                    <span class="size-1.5 rounded-full bg-muted-foreground/60" aria-hidden="true"></span>
                    Selesai
                  </span>
                {/if}
              </div>
              <span class="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                <Calendar class="size-3.5 shrink-0" aria-hidden="true" />
                {formatDay(y.startDate)} – {formatDay(y.endDate)}
              </span>
            </div>
          </TableCell>

          {#each y.semesters as s, i (i)}
            <TableCell class="py-4">
              {#if s}
                <div class="flex min-w-52 flex-col gap-2 rounded-xl border bg-background/70 p-3.5 shadow-2xs">
                  <div>
                    <p class="text-sm font-semibold text-foreground">
                      {s.number === 1 ? "Semester Ganjil" : "Semester Genap"}
                    </p>
                    <p class="mt-0.5 text-xs text-muted-foreground">
                      {formatDay(s.startDate)} – {formatDay(s.endDate)}
                    </p>
                  </div>

                  <div>
                    {#if s.status === "ACTIVE"}
                      <span
                        class="inline-flex items-center gap-1.5 rounded-full bg-success/15 px-2.5 py-0.5 text-xs font-semibold text-success"
                      >
                        <span class="size-1.5 rounded-full bg-success" aria-hidden="true"></span>
                        Sedang berjalan
                      </span>
                    {:else if s.status === "UPCOMING"}
                      <span
                        class="inline-flex items-center rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary"
                      >
                        Mendatang
                      </span>
                    {:else}
                      <span
                        class="inline-flex items-center rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground"
                      >
                        Selesai
                      </span>
                    {/if}
                  </div>

                  <a
                    href="/admin/jadwal?semester={s.id}"
                    class={cn(
                      "inline-flex w-fit items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors tabular-nums",
                      s.running
                        ? "border-primary/25 bg-primary/10 text-primary hover:bg-primary/15"
                        : "border-border bg-card text-foreground hover:bg-muted",
                    )}
                  >
                    <CalendarDays class="size-3.5 shrink-0" aria-hidden="true" />
                    {s.schedules} Jadwal
                  </a>
                </div>
              {:else}
                <span class="text-sm text-muted-foreground">-</span>
              {/if}
            </TableCell>
          {/each}

          <TableCell class="py-4">
            {#if y.classCount > 0}
              <a
                href="/admin/kelas?tahun={y.id}"
                class="inline-flex items-center gap-1.5 rounded-lg border border-primary/20 bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary transition-colors hover:bg-primary/15 tabular-nums"
              >
                <School class="size-3.5 shrink-0" aria-hidden="true" />
                {y.classCount} Kelas
              </a>
            {:else}
              <a href="/admin/kelas?tahun={y.id}" class="text-sm font-medium text-primary underline underline-offset-4">
                Belum ada kelas, tambahkan
              </a>
            {/if}
          </TableCell>

          <TableCell class="py-4 text-right">
            <EditLink href="/admin/tahun-ajaran/{y.id}" />
          </TableCell>
        </TableRow>
      {/each}
    </TableBody>
  </Table>
</div>
