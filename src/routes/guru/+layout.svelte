<script lang="ts">
  import MobileShell from "#lib/components/layout/mobile-shell.svelte";
  import type { LayoutProps } from "./$types";

  let { data, children }: LayoutProps = $props();
</script>

<MobileShell user={data.user} features={data.features} badges={data.navBadges} userSubtitle={data.homeroomSubtitle} wide>
  {@render children()}
</MobileShell>
