<script lang="ts">
  // Riwayat kehadiran siswa per bulan (src/app/siswa/riwayat/page.tsx).
  import StudentHistory from "#lib/components/attendance/student-history.svelte";
  import { buttonVariants } from "#lib/components/ui/button/index.js";
  import { selectClassName } from "#lib/styles.js";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
</script>

<div class="flex flex-col gap-5">
  <h1 class="text-2xl font-bold">Riwayat kehadiran</h1>
  <form method="get" class="flex gap-2">
    <select name="bulan" value={data.month} aria-label="Bulan" class={selectClassName}>
      {#each data.months as m (m.value)}
        <option value={m.value}>{m.label}</option>
      {/each}
    </select>
    <button type="submit" class={buttonVariants({ variant: "outline" })}>Tampilkan</button>
  </form>
  <StudentHistory report={data.history} />
</div>
