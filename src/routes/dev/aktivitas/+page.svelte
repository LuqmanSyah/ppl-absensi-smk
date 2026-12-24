<script lang="ts">
  import ChevronLeft from "@lucide/svelte/icons/chevron-left";
  import ChevronRight from "@lucide/svelte/icons/chevron-right";
  import { EmptyRow, SearchBar } from "#lib/components/data-list/index.js";
  import PageHeader from "#lib/components/page-header.svelte";
  import { Badge } from "#lib/components/ui/badge/index.js";
  import { buttonVariants } from "#lib/components/ui/button/index.js";
  import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "#lib/components/ui/table/index.js";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();

  const filtered = $derived(data.query !== "" || data.group !== null);
  const total = $derived(new Intl.NumberFormat("id-ID").format(data.total));

  /** Alamat halaman lain dengan pencarian yang sama. */
  const pageHref = (page: number) =>
    `?${new URLSearchParams({
      ...(data.query && { q: data.query }),
      ...(data.group && { jenis: data.group }),
      hal: String(page),
    })}`;
</script>

<PageHeader title="Aktivitas" description="{total} catatan{filtered ? ' sesuai pencarian' : ''}, terbaru di atas." />
<SearchBar
  q={data.query}
  placeholder="Cari username"
  filter={{ name: "jenis", value: data.group ?? "", label: "Jenis", options: data.groups }}
/>
<div class="surface overflow-x-auto">
  <Table data-testid="activity">
    <TableHeader>
      <TableRow>
        <TableHead>Waktu</TableHead>
        <TableHead>Pengguna</TableHead>
        <TableHead>Aksi</TableHead>
        <TableHead>Data</TableHead>
        <TableHead>Alamat IP</TableHead>
      </TableRow>
    </TableHeader>
    <TableBody>
      {#if data.rows.length === 0}
        <EmptyRow colSpan={5}>{filtered ? "Tidak ada aktivitas yang sesuai." : "Belum ada aktivitas."}</EmptyRow>
      {/if}
      {#each data.rows as r (r.id)}
        <TableRow>
          <TableCell class="whitespace-nowrap tabular-nums">{r.atText}</TableCell>
          <TableCell>
            {#if r.user}
              <span class="block font-medium">{r.user.name}</span>
              <span class="block text-sm text-muted-foreground">{r.user.roleText} · {r.user.username}</span>
            {:else}
              <span class="text-muted-foreground">{r.rejected ? "Akun tidak dikenal" : "Sistem"}</span>
            {/if}
          </TableCell>
          <TableCell>
            <Badge variant={r.rejected ? "destructive" : "secondary"} class="font-mono text-xs">{r.action}</Badge>
            {#if r.reason}<span class="mt-1 block font-mono text-xs text-muted-foreground">{r.reason}</span>{/if}
          </TableCell>
          <TableCell class="font-mono text-muted-foreground">{r.target ?? "-"}</TableCell>
          <TableCell class="font-mono text-muted-foreground">{r.ip ?? "-"}</TableCell>
        </TableRow>
      {/each}
    </TableBody>
  </Table>
</div>
{#if data.pages > 1}
  <nav aria-label="Halaman aktivitas" class="mt-3 flex items-center justify-between gap-2">
    {#if data.page > 1}
      <a href={pageHref(data.page - 1)} class={buttonVariants({ variant: "outline" })}>
        <ChevronLeft data-icon="inline-start" />
        Lebih baru
      </a>
    {:else}<span></span>{/if}
    <span class="text-center text-sm text-muted-foreground tabular-nums">Halaman {data.page} dari {data.pages}</span>
    {#if data.page < data.pages}
      <a href={pageHref(data.page + 1)} class={buttonVariants({ variant: "outline" })}>
        Lebih lama
        <ChevronRight data-icon="inline-end" />
      </a>
    {:else}<span></span>{/if}
  </nav>
{/if}
