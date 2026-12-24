<script lang="ts">
  import AdminShell from "#lib/components/layout/admin-shell.svelte";
  import type { LayoutProps } from "./$types";

  let { data, children }: LayoutProps = $props();
</script>

<AdminShell user={data.user}>{@render children()}</AdminShell>
