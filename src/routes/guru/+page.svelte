<script lang="ts">
  import AlertTriangle from "@lucide/svelte/icons/alert-triangle";
  import CalendarDays from "@lucide/svelte/icons/calendar-days";
  import CalendarX2 from "@lucide/svelte/icons/calendar-x-2";
  import CheckCircle2 from "@lucide/svelte/icons/check-circle-2";
  import Clock from "@lucide/svelte/icons/clock";
  import PartyPopper from "@lucide/svelte/icons/party-popper";
  import QrCode from "@lucide/svelte/icons/qr-code";
  import School from "@lucide/svelte/icons/school";
  import AutoRefresh from "#lib/components/attendance/auto-refresh.svelte";
  import LeaveNote from "#lib/components/attendance/leave-note.svelte";
  import LiveBadge from "#lib/components/attendance/live-badge.svelte";
  import ProgressBar from "#lib/components/attendance/progress-bar.svelte";
  import { ConfirmActionButton } from "#lib/components/form/index.js";
  import { Badge } from "#lib/components/ui/badge/index.js";
  import { buttonVariants } from "#lib/components/ui/button/index.js";
  import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "#lib/components/ui/card/index.js";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();

  const roleSummary = $derived(
    [
      data.homeroomNames.length > 0 ? `Wali Kelas: ${data.homeroomNames.join(", ")}` : "",
      data.subjectNames.length > 0 ? `Guru: ${data.subjectNames.join(", ")}` : "",
    ]
      .filter(Boolean)
      .join(" · "),
  );
</script>

{#snippet hours(start: string, end: string)}
  <div
    class="row-span-2 flex w-14 flex-col items-center justify-center rounded-xl bg-primary/10 py-1.5 text-sm leading-tight text-primary tabular-nums"
  >
    <span class="font-semibold">{start}</span>
    <span class="text-xs text-primary/75">{end}</span>
  </div>
{/snippet}

{#snippet sessionBadge(session: { open: boolean } | null)}
  {#if session?.open}
    <LiveBadge label="Sesi aktif" />
  {:else if session}
    <Badge variant="secondary">Sesi selesai</Badge>
  {/if}
{/snippet}

{#snippet showSession(session: { id: number; open: boolean })}
  <a href="/guru/sesi/{session.id}" class={buttonVariants()}>
    <QrCode aria-hidden="true" />
    Tampilkan QR dan daftar hadir
  </a>
{/snippet}

{#snippet rosterLink(session: { id: number; open: boolean } | null)}
  {#if session && !session.open}
    <a href="/guru/sesi/{session.id}" class={buttonVariants({ variant: "outline" })}>Lihat daftar hadir</a>
  {/if}
{/snippet}

{#if data.activeSessions > 0}<AutoRefresh seconds={10} />{/if}
<div class="flex flex-col gap-5">
  <!-- Hero Banner -->
  <section
    class="relative overflow-hidden rounded-2xl bg-gradient-to-br from-primary via-primary to-[oklch(0.56_0.2_255)] p-5 text-primary-foreground shadow-lg shadow-primary/20 sm:p-6"
  >
    <div class="bg-dots pointer-events-none absolute inset-0 opacity-80" aria-hidden="true"></div>
    <div
      class="pointer-events-none absolute -top-20 -right-12 size-56 rounded-full bg-white/15 blur-3xl"
      aria-hidden="true"
    ></div>
    <div
      class="pointer-events-none absolute -bottom-24 left-1/3 size-48 rounded-full bg-white/10 blur-3xl"
      aria-hidden="true"
    ></div>
    <div class="relative flex flex-col gap-3">
      <div>
        <p class="text-xs font-medium tracking-wide text-primary-foreground/80 sm:text-sm">{data.date}</p>
        <h1 class="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">Halo, {data.user.name}</h1>
        {#if roleSummary}
          <p class="mt-1 text-sm text-primary-foreground/85">{roleSummary}</p>
        {/if}
      </div>

      <div class="flex flex-wrap items-center gap-2 pt-0.5">
        {#if data.homeroomNames.length > 0}
          <span
            class="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-primary-foreground ring-1 ring-white/20 backdrop-blur-xs"
          >
            <School class="size-3.5 shrink-0" aria-hidden="true" />
            Wali Kelas {data.homeroomNames.join(", ")}
          </span>
        {/if}
        <span
          class="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-primary-foreground ring-1 ring-white/20 backdrop-blur-xs tabular-nums"
        >
          <Clock class="size-3.5 shrink-0" aria-hidden="true" />
          Jadwal Mingguan: {data.weeklyCount} Sesi
        </span>
        {#if data.inSemester && data.todayCount > 0}
          <span
            class="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-primary-foreground ring-1 ring-white/20 backdrop-blur-xs tabular-nums"
          >
            <CalendarDays class="size-3.5 shrink-0" aria-hidden="true" />
            {data.todayCount} jadwal mengajar hari ini
          </span>
        {/if}
        {#if data.activeSessions > 0}
          <span
            class="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-xs font-semibold text-primary-foreground ring-1 ring-white/30 backdrop-blur-xs tabular-nums"
          >
            <span class="size-2 animate-pulse rounded-full bg-emerald-300" aria-hidden="true"></span>
            {data.activeSessions} sesi aktif
          </span>
        {/if}
      </div>
    </div>
  </section>

  <!-- Alert pengajuan izin/sakit menunggu -->
  {#if data.pendingLeaves > 0}
    <a
      href="/guru/izin"
      class="surface flex items-center justify-between gap-3 border-warning/40 bg-warning/10 px-4 py-3 text-sm transition-colors hover:bg-warning/15"
    >
      <span class="flex items-center gap-3">
        <AlertTriangle
          class="size-5 shrink-0 text-[color-mix(in_oklch,var(--warning),black_18%)] dark:text-warning"
          aria-hidden="true"
        />
        <span>
          <strong>{data.pendingLeaves}</strong> pengajuan izin/sakit dari kelas wali Anda menunggu konfirmasi.
        </span>
      </span>
      <span class="shrink-0 rounded-lg bg-warning px-3 py-1 text-xs font-semibold text-white shadow-2xs dark:text-background">
        Tinjau
      </span>
    </a>
  {/if}

  <!-- Kalender sekolah hari ini -->
  {#if data.events.length > 0}
    <section class="flex flex-col gap-2" aria-label="Kalender sekolah hari ini" data-testid="today-events">
      {#each data.events as e (e.id)}
        {@const Icon = e.type === "LIBUR" ? CalendarX2 : PartyPopper}
        <p class="surface flex items-center gap-3 border-primary/20 bg-primary/5 px-4 py-3 text-sm">
          <Icon class="size-5 shrink-0 text-primary" aria-hidden="true" />
          <span>
            <strong>{e.type === "LIBUR" ? "Libur" : "Kegiatan"}: {e.name}</strong>
            · {e.classLabel}{e.type === "LIBUR" ? " · sesi pelajaran tidak bisa dibuka" : ""}
          </span>
        </p>
      {/each}
    </section>
  {/if}

  <!-- Kegiatan yang ditanggung jawabi -->
  {#if data.myEvents.length > 0}
    <section class="surface flex flex-col gap-3 p-5">
      <h2 class="text-base font-semibold">Kegiatan yang Anda tanggung jawabi</h2>
      <div class="grid gap-3 lg:grid-cols-2">
        {#each data.myEvents as e (e.id)}
          <Card class={e.session?.open ? "ring-2 ring-primary/40" : undefined}>
            <CardHeader class="grid-cols-[auto_1fr] gap-x-3">
              {@render hours(e.start, e.end)}
              <CardTitle class="flex flex-wrap items-center gap-2">
                {e.name}
                {@render sessionBadge(e.session)}
              </CardTitle>
              <CardDescription>
                Peserta: {e.classLabel}{e.ownLocation ? " · lokasi kegiatan sendiri" : ""}
              </CardDescription>
            </CardHeader>
            <CardContent class="flex flex-wrap gap-2">
              {#if e.session?.open}
                {@render showSession(e.session)}
              {:else if !e.closedText}
                <ConfirmActionButton
                  action="?/openEvent"
                  fields={{ eventId: String(e.id) }}
                  label={e.session ? "Buka sesi lagi" : "Buka sesi kegiatan"}
                  variant="default"
                />
              {:else}
                <p class="text-sm text-muted-foreground">{e.closedText}</p>
              {/if}
              {@render rosterLink(e.session)}
            </CardContent>
          </Card>
        {/each}
      </div>
    </section>
  {/if}

  {#if data.daily}
    <!-- D-28: absen harian kelas wali, sebelum jadwal mengajar karena dibuka paling pagi. -->
    <section class="surface flex flex-col gap-3 p-5" aria-labelledby="daily-heading" data-testid="daily-attendance">
      <div>
        <h2 id="daily-heading" class="text-base font-semibold">Absen harian kelas wali</h2>
        <p class="mt-0.5 text-sm text-muted-foreground">
          Absen pagi sebelum pelajaran pertama dan absen pulang sebelum siswa pulang. Terlambat jika absen pagi lebih dari
          {data.daily.lateAfterMinutes} menit setelah pukul {data.daily.hours.start}.
        </p>
      </div>
      <div class="grid gap-3 lg:grid-cols-2">
        {#each data.daily.classes as c (c.id)}
          <Card class={c.session?.open ? "border-primary/40 ring-2 ring-primary/20" : "shadow-none"}>
            <CardHeader class="grid-cols-[auto_1fr] gap-x-3">
              {@render hours(data.daily.hours.start, data.daily.hours.end)}
              <CardTitle class="flex flex-wrap items-center gap-2 text-base">
                Absen harian · {c.name}
                {@render sessionBadge(c.session)}
              </CardTitle>
              <CardDescription>Jam masuk {data.daily.hours.start}, jam pulang {data.daily.hours.end}</CardDescription>
            </CardHeader>
            {#if c.stats}
              {@const st = c.stats}
              <CardContent class="text-sm" data-testid="session-stats">
                <div class="flex flex-col gap-2 rounded-lg bg-muted/60 p-3">
                  <div>
                    <span class="font-semibold tabular-nums">
                      {st.present}/{st.totalStudents} hadir
                    </span>{#if st.terlambat > 0}<span
                        class="text-[color-mix(in_oklch,var(--warning),black_18%)] dark:text-warning"
                      >
                        {` (${st.terlambat} terlambat)`}
                      </span>{/if}<span class="ml-2 text-muted-foreground">· {st.sudahSelesai}/{st.present} absen pulang</span>
                  </div>
                  <LeaveNote session={st} class="text-sm" />
                  <ProgressBar value={st.pct} class="bg-background" />
                </div>
              </CardContent>
            {/if}
            <CardContent class="flex flex-wrap gap-2">
              {#if c.session?.open}
                {@render showSession(c.session)}
              {:else if !c.closedText}
                <ConfirmActionButton
                  action="?/openDaily"
                  fields={{ classId: String(c.id) }}
                  label={c.session ? "Buka absen harian lagi" : "Buka absen harian"}
                  variant="default"
                />
              {:else}
                <p class="text-sm text-muted-foreground">{c.closedText}</p>
              {/if}
              {@render rosterLink(c.session)}
            </CardContent>
          </Card>
        {/each}
      </div>
    </section>
  {/if}

  <!-- Grid 2 kolom di layar laptop: Jadwal hari ini + Jadwal mengajar minggu ini -->
  <div class="grid gap-5 lg:grid-cols-2 lg:items-start">
    <section class="surface flex flex-col gap-4 p-5">
      <div class="flex items-center justify-between gap-2">
        <h2 class="text-base font-semibold">Jadwal hari ini</h2>
        {#if data.inSemester && data.today.length > 0}
          <Badge variant="secondary" class="tabular-nums">{data.today.length} jadwal</Badge>
        {/if}
      </div>

      {#if !data.semester}
        <div
          class="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed bg-muted/25 px-6 py-10 text-center"
        >
          <span class="flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary" aria-hidden="true">
            <CalendarX2 class="size-6" />
          </span>
          <p class="text-sm text-muted-foreground">Belum ada semester yang diatur. Hubungi Admin TU.</p>
        </div>
      {:else if !data.inSemester}
        <div
          class="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed bg-muted/25 px-6 py-10 text-center"
          data-testid="outside-semester"
        >
          <span class="flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary" aria-hidden="true">
            <CalendarX2 class="size-6" />
          </span>
          <p class="text-sm text-muted-foreground">{data.semester.outsideText}</p>
        </div>
      {:else if data.today.length === 0}
        <div
          class="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed bg-muted/25 px-6 py-10 text-center"
        >
          <span class="flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary" aria-hidden="true">
            <CalendarDays class="size-6" />
          </span>
          <p class="text-sm font-medium text-foreground">Tidak ada jadwal mengajar hari ini.</p>
          <p class="text-xs text-muted-foreground">Lihat jadwal minggu ini di panel samping.</p>
        </div>
      {/if}

      {#if data.today.length > 0}
        <div class="flex flex-col gap-3">
          {#each data.today as s (s.id)}
            <Card class={s.session?.open ? "border-primary/40 ring-2 ring-primary/20" : "shadow-none"}>
              <CardHeader class="grid-cols-[auto_1fr] gap-x-3">
                {@render hours(s.start, s.end)}
                <CardTitle class="flex flex-wrap items-center gap-2 text-base">
                  {s.title}
                  {@render sessionBadge(s.session)}
                </CardTitle>
                <CardDescription>{s.minutes} menit pelajaran</CardDescription>
              </CardHeader>
              {#if s.stats}
                {@const st = s.stats}
                <CardContent class="text-sm" data-testid="session-stats">
                  <div class="flex flex-col gap-2 rounded-lg bg-muted/60 p-3">
                    <!-- Tanpa spasi di antara span (sama dengan versi React); jaraknya dari ml-2. -->
                    <div>
                      <span class="font-semibold tabular-nums">
                        {st.present}/{st.totalStudents} hadir
                      </span>{#if st.terlambat > 0}<span
                          class="text-[color-mix(in_oklch,var(--warning),black_18%)] dark:text-warning"
                        >
                          {` (${st.terlambat} terlambat)`}
                        </span>{/if}<span class="ml-2 text-muted-foreground">
                        · {st.sudahSelesai}/{st.present} absen selesai
                      </span>{#if st.tidakSelesai > 0}<span class="ml-2 font-medium text-destructive">
                          {st.tidakSelesai} tidak absen selesai
                        </span>{/if}
                    </div>
                    <LeaveNote session={st} class="text-sm" />
                    {#if st.homeroomNote}
                      <p class="text-sm text-muted-foreground" data-testid="homeroom-note">{st.homeroomNote}</p>
                    {/if}
                    <ProgressBar value={st.pct} class="bg-background" />
                  </div>
                </CardContent>
              {/if}
              <CardContent class="flex flex-wrap gap-2">
                {#if s.session?.open}
                  {@render showSession(s.session)}
                {:else if s.holidayName}
                  <p class="text-sm text-muted-foreground">Libur: {s.holidayName}. Sesi pelajaran tidak dibuka.</p>
                {:else if !s.closedText}
                  <ConfirmActionButton
                    action="?/open"
                    fields={{ scheduleId: String(s.id) }}
                    label={s.session ? "Buka sesi lagi" : "Buka sesi absensi"}
                    variant="default"
                  />
                {:else}
                  <p class="text-sm text-muted-foreground">{s.closedText}</p>
                {/if}
                {@render rosterLink(s.session)}
              </CardContent>
            </Card>
          {/each}
        </div>
      {/if}
    </section>

    <section class="surface flex flex-col gap-3 p-5">
      <div>
        <h2 class="text-base font-semibold">Jadwal mengajar minggu ini</h2>
        {#if data.semester}
          <p class="mt-0.5 text-xs text-muted-foreground">{data.semester.label}</p>
        {/if}
      </div>

      {#if data.weekly.length === 0}
        <div class="rounded-xl border border-dashed bg-muted/25 p-6 text-center text-sm text-muted-foreground">
          Belum ada jadwal. Hubungi Admin TU.
        </div>
      {:else}
        <ul class="flex flex-col gap-2.5 text-sm">
          {#each data.weekly as s (s.id)}
            {@const borderClass =
              s.weekStatus === "CLOSED"
                ? "border-l-success"
                : s.weekStatus === "ACTIVE" || s.weekStatus === "TODAY"
                  ? "border-l-primary"
                  : "border-l-border"}
            <li
              class="flex flex-col gap-2 rounded-xl border border-l-4 bg-background/60 px-4 py-3 transition-colors sm:flex-row sm:items-center sm:justify-between {borderClass} {s.isToday
                ? 'bg-primary/[0.03]'
                : ''}"
            >
              <div class="flex min-w-0 flex-col gap-1">
                <div class="flex flex-wrap items-center gap-1.5">
                  <span class="font-semibold text-foreground">{s.day}</span>
                  <span class="text-muted-foreground" aria-hidden="true">·</span>
                  <span class="font-medium text-foreground/90 tabular-nums">{s.time}</span>
                  {#if s.isToday}
                    <span class="rounded-full bg-primary/15 px-2 py-0.5 text-[11px] font-semibold text-primary">Hari ini</span>
                  {/if}
                </div>
                <div class="flex flex-wrap items-center gap-2">
                  <span class="text-muted-foreground">{s.subject}</span>
                  <span class="rounded-md bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
                    {s.className}
                  </span>
                </div>
              </div>

              <div class="shrink-0">
                {#if s.weekStatus === "CLOSED" && s.weekSessionId}
                  <a
                    href="/guru/sesi/{s.weekSessionId}"
                    class="inline-flex items-center gap-1.5 rounded-lg bg-success/10 px-2.5 py-1 text-xs font-semibold text-success transition-colors hover:bg-success/15 tabular-nums"
                  >
                    <CheckCircle2 class="size-3.5 shrink-0" aria-hidden="true" />
                    Status: Selesai ({s.weekPresent}/{s.totalStudents} Siswa)
                  </a>
                {:else if s.weekStatus === "ACTIVE" && s.weekSessionId}
                  <a
                    href="/guru/sesi/{s.weekSessionId}"
                    class="inline-flex items-center gap-1.5 rounded-lg bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary transition-colors hover:bg-primary/15 tabular-nums"
                  >
                    <span class="size-2 animate-pulse rounded-full bg-primary" aria-hidden="true"></span>
                    Status: Berlangsung ({s.weekPresent}/{s.totalStudents} Siswa)
                  </a>
                {:else if s.weekStatus === "TODAY"}
                  <span
                    class="inline-flex items-center gap-1.5 rounded-lg bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary tabular-nums"
                  >
                    <Clock class="size-3.5 shrink-0" aria-hidden="true" />
                    Jadwal hari ini ({s.totalStudents} Siswa)
                  </span>
                {:else if s.weekStatus === "UPCOMING"}
                  <span
                    class="inline-flex items-center gap-1.5 rounded-lg bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground tabular-nums"
                  >
                    <Clock class="size-3.5 shrink-0" aria-hidden="true" />
                    Terjadwal ({s.totalStudents} Siswa)
                  </span>
                {:else}
                  <span
                    class="inline-flex items-center gap-1.5 rounded-lg bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground tabular-nums"
                  >
                    Belum ada sesi ({s.totalStudents} Siswa)
                  </span>
                {/if}
              </div>
            </li>
          {/each}
        </ul>
      {/if}
    </section>
  </div>
</div>
