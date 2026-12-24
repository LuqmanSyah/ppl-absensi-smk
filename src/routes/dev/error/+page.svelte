<script lang="ts">
  import { SearchBar } from "#lib/components/data-list/index.js";
  import PageHeader from "#lib/components/page-header.svelte";
  import ErrorList from "../error-list.svelte";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();

  const description = $derived(
    data.query
      ? `${data.errors.length} error sesuai pencarian.`
      : `${data.total} error sejak aplikasi menyala.${data.total > data.kept ? ` Yang tampil ${data.kept} terbaru.` : ""}`,
  );
</script>

<PageHeader title="Error" {description} />
<SearchBar q={data.query} placeholder="Cari kode kejadian" />
<ErrorList errors={data.errors}>
  {#if data.query}
    Kode "{data.query}" tidak ada di daftar ini. Daftar dikosongkan setiap kali aplikasi dinyalakan ulang; catatan lamanya ada di
    log server.
  {:else}
    Belum ada error sejak aplikasi menyala.
  {/if}
</ErrorList>
