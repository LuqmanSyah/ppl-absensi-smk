<script lang="ts">
  // Daftar error di Ringkasan dan halaman Error. Letak error di kode (stack) dibuka per baris.
  import type { Snippet } from "svelte";
  import ChevronRight from "@lucide/svelte/icons/chevron-right";
  import type { errorView } from "#lib/server/observability/view.js";

  let { errors, children }: { errors: ReturnType<typeof errorView>[]; children: Snippet } = $props();
</script>

{#if errors.length === 0}
  <p class="surface px-4 py-12 text-center text-sm text-muted-foreground">{@render children()}</p>
{:else}
  <ul class="surface divide-y overflow-hidden" data-testid="error-list">
    {#each errors as e (e.id)}
      {@const cause = e.chain.at(-1)}
      <li>
        <details class="group">
          <summary
            class="flex cursor-pointer list-none items-start gap-2 px-4 py-3 hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none focus-visible:ring-inset [&::-webkit-details-marker]:hidden"
          >
            <ChevronRight
              class="mt-0.5 size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90"
              aria-hidden="true"
            />
            <span class="flex min-w-0 flex-1 flex-col gap-1">
              <span class="font-medium break-words">{cause?.message ?? e.summary}</span>
              <span class="flex flex-wrap gap-x-3 gap-y-0.5 text-sm text-muted-foreground">
                <span class="tabular-nums">{e.atText}</span>
                {#if e.place}<span class="font-mono break-all">{e.place}</span>{/if}
                {#if e.userText}<span>{e.userText}</span>{/if}
                {#if e.requestId}<span>Kode <span class="font-mono">{e.requestId}</span></span>{/if}
              </span>
            </span>
          </summary>
          <div class="flex flex-col gap-4 border-t bg-muted/40 px-4 py-3 text-sm">
            <p>{e.summary}</p>
            {#each e.chain as part, index (index)}
              <div class="min-w-0">
                <p class="break-words">
                  <span class="font-semibold">{index > 0 ? "Disebabkan oleh " : ""}{part.type}</span>
                  {#if part.code}<span class="font-mono text-muted-foreground">({part.code})</span>{/if}
                </p>
                <p class="break-words text-muted-foreground">{part.message}</p>
                {#if part.stack}
                  <pre
                    class="mt-2 overflow-x-auto rounded-lg border bg-card p-3 font-mono text-xs leading-relaxed">{part.stack}</pre>
                {/if}
              </div>
            {/each}
          </div>
        </details>
      </li>
    {/each}
  </ul>
{/if}
