<script lang="ts">
  // Tab status dan daftar pengajuan izin/sakit (leave-review-table.tsx). Dipakai Admin TU dan wali kelas (MD-05).
  // Tombol Setujui dan Tolak mengirim action `review` di halaman yang memakainya, dengan id pengajuan dan
  // keputusannya sebagai isian tersembunyi (pengganti `review.bind(null, id, keputusan)`).
  import FileText from "@lucide/svelte/icons/file-text";
  import { EmptyRow, TablePagination } from "#lib/components/data-list/index.js";
  import ConfirmActionButton from "#lib/components/form/confirm-button.svelte";
  import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "#lib/components/ui/table/index.js";
  import { LEAVE_TABS, LEAVE_TYPE_LABEL, formatLeaveRange } from "#lib/attendance/labels.js";
  import type { LeaveStatus } from "#lib/enums.js";
  import type { LeaveQueueRow } from "#lib/server/queries/leave.js";
  import { cn } from "#lib/utils.js";
  import LeaveAttachment from "./leave-attachment.svelte";
  import LeaveStatusBadge from "./leave-status-badge.svelte";

  let {
    leaves,
    current,
    pendingCount,
    basePath,
    showHomeroom = false,
    layout = "table",
  }: {
    leaves: LeaveQueueRow[];
    current: LeaveStatus;
    pendingCount: number;
    basePath: string;
    /** Untuk Admin TU: kolom wali kelas, agar terlihat siapa yang seharusnya mengonfirmasi. */
    showHomeroom?: boolean;
    /** `cards` menampilkan tab bergaris bawah dan kartu pengajuan (tampilan guru/wali kelas). */
    layout?: "table" | "cards";
  } = $props();

  const columns = $derived(showHomeroom ? 6 : 5);
</script>

{#if layout === "cards"}
  <nav class="mb-5 flex gap-1 border-b" aria-label="Filter status">
    {#each LEAVE_TABS as t (t.value)}
      {@const active = t.value === current}
      <a
        href="{basePath}?status={t.value}"
        aria-current={active ? "page" : undefined}
        class={cn(
          "-mb-px inline-flex min-h-11 items-center border-b-2 px-3.5 py-2 text-sm font-medium transition-colors md:min-h-0",
          active
            ? "border-primary font-semibold text-primary"
            : "border-transparent text-muted-foreground hover:border-border hover:text-foreground",
        )}
      >
        {t.label}{#if t.value === "PENDING" && pendingCount > 0}{` (${pendingCount})`}{/if}
      </a>
    {/each}
  </nav>

  {#if leaves.length === 0}
    <div
      class="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed bg-card/50 px-6 py-10 text-center"
    >
      <span class="flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary" aria-hidden="true">
        <FileText class="size-6" />
      </span>
      <p class="text-sm font-medium text-foreground">Tidak ada pengajuan.</p>
    </div>
  {:else}
    <TablePagination items={leaves} desktopSize={15} mobileSize={10} unit="pengajuan" label="Navigasi halaman pengajuan izin">
      {#snippet children(pageLeaves)}
        <div role="table" aria-label="Daftar pengajuan izin dan sakit" class="flex flex-col gap-3">
          <div role="rowgroup" class="flex flex-col gap-3">
            {#each pageLeaves as l (l.id)}
              <div role="row" class="surface flex flex-col gap-4 p-5">
                <div class="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                  <div role="cell" class="min-w-0 md:w-56 md:shrink-0">
                    <p class="font-semibold text-foreground">{l.student.name}</p>
                    <p class="mt-0.5 text-sm text-muted-foreground">
                      NIS {l.student.nis} · {l.student.className ?? "tidak terdaftar di kelas"}
                    </p>
                  </div>

                  <div role="cell" class="min-w-0 flex-1">
                    <p class="text-xs font-medium text-muted-foreground">Jenis</p>
                    <p class="mt-0.5 text-sm text-foreground">
                      <span class="font-medium">{LEAVE_TYPE_LABEL[l.type]}</span>
                      <span class="text-muted-foreground"> · Diajukan: {l.createdText} untuk </span>
                      <span class="font-medium whitespace-nowrap">{formatLeaveRange(l.dateFrom, l.dateTo)}</span>
                    </p>
                  </div>

                  <div role="cell" class="shrink-0">
                    {#if current === "PENDING"}
                      <div class="flex flex-wrap items-start gap-2">
                        <ConfirmActionButton
                          action="?/review"
                          fields={{ leaveId: String(l.id), decision: "APPROVED" }}
                          label="Setujui"
                          variant="default"
                          buttonClass="bg-success text-white hover:bg-success/90"
                        />
                        <ConfirmActionButton
                          action="?/review"
                          fields={{ leaveId: String(l.id), decision: "REJECTED" }}
                          label="Tolak"
                          confirmLabel="Tolak pengajuan ini?"
                          variant="default"
                          buttonClass="bg-destructive text-white shadow-destructive/20 hover:bg-destructive/90"
                        />
                      </div>
                    {:else}
                      <div class="flex flex-col items-start gap-1 md:items-end">
                        <LeaveStatusBadge status={l.status} />
                        {#if l.reviewerName}<span class="text-xs text-muted-foreground">oleh {l.reviewerName}</span>{/if}
                      </div>
                    {/if}
                  </div>
                </div>

                <div role="cell" class="border-t pt-3.5">
                  <p class="text-xs font-medium text-muted-foreground">Alasan</p>
                  <p class="mt-1 text-sm text-foreground">{l.reason}</p>
                  {#if l.attachment}
                    <div class="mt-2.5">
                      <LeaveAttachment attachment={l.attachment} />
                    </div>
                  {/if}
                  {#each l.concerns as c (c.teacherId)}
                    <p class="mt-2.5 rounded-md bg-warning/10 px-2.5 py-1.5 text-sm" data-testid="leave-concern">
                      Guru mapel <strong>{c.teacherName}</strong> menandai tidak jelas: {c.note}
                    </p>
                  {/each}
                </div>
              </div>
            {/each}
          </div>
        </div>
      {/snippet}
    </TablePagination>
  {/if}
{:else}
  <nav class="mb-4 flex gap-1" aria-label="Filter status">
    {#each LEAVE_TABS as t (t.value)}
      <a
        href="{basePath}?status={t.value}"
        aria-current={t.value === current ? "page" : undefined}
        class={cn(
          "inline-flex min-h-11 items-center rounded-md px-3 py-1.5 text-sm font-medium md:min-h-0",
          t.value === current ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted",
        )}
      >
        {t.label}{#if t.value === "PENDING" && pendingCount > 0}{` (${pendingCount})`}{/if}
      </a>
    {/each}
  </nav>
  <TablePagination items={leaves} desktopSize={15} mobileSize={10} unit="pengajuan" label="Navigasi halaman pengajuan izin">
    {#snippet children(pageLeaves)}
      <div class="surface overflow-x-auto">
        <!-- Di HP setiap pengajuan menjadi kartu, supaya alasan, lampiran, serta tombol Setujui dan Tolak terlihat tanpa
             menggeser tabel. -->
        <Table class="table-stack">
          <TableHeader class="bg-muted/40">
            <TableRow class="hover:bg-transparent">
              <TableHead class="font-semibold">Siswa</TableHead>
              {#if showHomeroom}<TableHead class="font-semibold">Wali kelas</TableHead>{/if}
              <TableHead class="font-semibold">Jenis</TableHead>
              <TableHead class="font-semibold">Tanggal</TableHead>
              <TableHead class="font-semibold">Alasan</TableHead>
              <TableHead class="font-semibold">{current === "PENDING" ? "Aksi" : "Status"}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {#if pageLeaves.length === 0}
              <EmptyRow colSpan={columns}>Tidak ada pengajuan.</EmptyRow>
            {/if}
            {#each pageLeaves as l (l.id)}
              <TableRow>
                <TableCell data-half="start">
                  <span class="font-medium">{l.student.name}</span>
                  <span class="block text-sm text-muted-foreground">
                    NIS {l.student.nis} · {l.student.className ?? "tidak terdaftar di kelas"}
                  </span>
                </TableCell>
                {#if showHomeroom}
                  <TableCell class="text-muted-foreground max-md:order-1" data-label="Wali kelas">
                    {l.student.homeroomName ?? (l.student.className ? "Belum diatur" : "-")}
                  </TableCell>
                {/if}
                <TableCell data-half="end" class="max-md:font-semibold">{LEAVE_TYPE_LABEL[l.type]}</TableCell>
                <TableCell class="whitespace-nowrap">
                  {formatLeaveRange(l.dateFrom, l.dateTo)}
                  <span class="block text-sm text-muted-foreground">
                    diajukan {l.createdText}
                  </span>
                </TableCell>
                <TableCell class="max-w-xs whitespace-normal max-md:max-w-none">
                  <div class="flex flex-col gap-2">
                    <span>{l.reason}</span>
                    <LeaveAttachment attachment={l.attachment} />
                    {#each l.concerns as c (c.teacherId)}
                      <p class="rounded-md bg-warning/10 px-2 py-1 text-sm" data-testid="leave-concern">
                        Guru mapel <strong>{c.teacherName}</strong> menandai tidak jelas: {c.note}
                      </p>
                    {/each}
                  </div>
                </TableCell>
                <TableCell class="max-md:order-2 max-md:pt-1">
                  {#if current === "PENDING"}
                    <div class="flex flex-wrap gap-2">
                      <ConfirmActionButton
                        action="?/review"
                        fields={{ leaveId: String(l.id), decision: "APPROVED" }}
                        label="Setujui"
                        variant="default"
                        buttonClass="bg-success text-white hover:bg-success/90"
                      />
                      <ConfirmActionButton
                        action="?/review"
                        fields={{ leaveId: String(l.id), decision: "REJECTED" }}
                        label="Tolak"
                        confirmLabel="Tolak pengajuan ini?"
                        variant="default"
                        buttonClass="bg-destructive text-white shadow-destructive/20 hover:bg-destructive/90"
                      />
                    </div>
                  {:else}
                    <div class="flex flex-col gap-1">
                      <LeaveStatusBadge status={l.status} />
                      {#if l.reviewerName}<span class="text-sm text-muted-foreground">oleh {l.reviewerName}</span>{/if}
                    </div>
                  {/if}
                </TableCell>
              </TableRow>
            {/each}
          </TableBody>
        </Table>
      </div>
    {/snippet}
  </TablePagination>
{/if}
