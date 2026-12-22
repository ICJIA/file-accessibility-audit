<!-- Three tiles for the home page's "What This Tool Does" grid: how much the
     tool has been used and how it is tested (user request, 2026-11-25 — the
     same three numbers the trust page opens with).

     WHERE THE NUMBERS COME FROM
       checks      the public /status this site already serves, and nothing
                   else (composables/useLiveCounts.ts): read when the page is
                   rendered and every 15 seconds while it is open. When it
                   cannot be read the tile says so. Never the figure recorded
                   at a release: that one is out of date by the next check.
       self-checks scripts/brief-stats.json, written by `pnpm release
       traps       --counts` from that release's own test run. "Live" would be
                   a lie here: they change only when the code does.

     No request-derived data and nothing about the visitor is involved.
     Multiple roots on purpose: each tile is a cell of the parent's grid. -->
<template>
  <div
    class="pk-rule pt-4 row-span-2 grid grid-rows-subgrid gap-y-0"
    data-testid="live-number-checkups"
  >
    <div class="pk-display font-black text-6xl sm:text-7xl text-[var(--text-heading)] mb-5">
      {{ reading.counts ? fmt(reading.counts.total) : "—" }}
    </div>
    <div>
      <h3 class="tracking-normal text-lg font-semibold text-[var(--text-heading)] mb-2">
        Documents checked
      </h3>
      <p class="text-base text-[var(--text-muted)] leading-relaxed">
        <template v-if="reading.counts">
          Documents checked with this tool so far, by ICJIA and by other agencies. The same document
          checked again counts again.
          {{ fmt(reading.counts.last30d) }} in the last 30 days.
          <template v-if="reading.counts.asOf">
            <span data-testid="live-number-as-of">Live, as of {{ reading.counts.asOf }}.</span>
          </template>
          This is the same count as
          <a href="/status" class="underline text-[var(--link)] hover:text-[var(--link-hover)]"
            >the status page</a
          >, which has the breakdown.
        </template>
        <template v-else>
          {{
            reading.state === "reading"
              ? "Reading the live count. It is also on"
              : "Count unavailable right now. Please see"
          }}
          <a href="/status" class="underline text-[var(--link)] hover:text-[var(--link-hover)]"
            >the status page</a
          >.
        </template>
      </p>
    </div>
  </div>

  <div
    class="pk-rule pt-4 row-span-2 grid grid-rows-subgrid gap-y-0"
    data-testid="live-number-tests"
  >
    <div class="pk-display font-black text-6xl sm:text-7xl text-[var(--text-heading)] mb-5">
      {{ fmt(stats.tests) }}
    </div>
    <div>
      <h3 class="tracking-normal text-lg font-semibold text-[var(--text-heading)] mb-2">
        Self-checks before every release
      </h3>
      <p class="text-base text-[var(--text-muted)] leading-relaxed">
        Tests the software runs on itself before anything goes live. All of them must pass, or
        nothing ships.
        <!-- Plain <a>, a full-page load: /trust opens its inventory from the
           hash on arrival, as the What's New links into it do. -->
        <a
          href="/trust#all-tests"
          class="underline text-[var(--link)] hover:text-[var(--link-hover)]"
          >How it is tested</a
        >
      </p>
    </div>
  </div>

  <div
    class="pk-rule pt-4 row-span-2 grid grid-rows-subgrid gap-y-0"
    data-testid="live-number-traps"
  >
    <div class="pk-display font-black text-6xl sm:text-7xl text-[var(--text-heading)] mb-5">
      {{ fmt(stats.traps) }}<span class="text-[var(--text-muted)]">/</span>{{ fmt(stats.traps) }}
    </div>
    <div>
      <h3 class="tracking-normal text-lg font-semibold text-[var(--text-heading)] mb-2">
        Trap documents judged correctly
      </h3>
      <p class="text-base text-[var(--text-muted)] leading-relaxed">
        Documents built to fool the checker, each with a known right answer. Every one is judged
        correctly before a release goes out.
        <a
          href="/trust#all-traps"
          class="underline text-[var(--link)] hover:text-[var(--link-hover)]"
          >See all {{ fmt(stats.traps) }}</a
        >
      </p>
    </div>
  </div>
</template>

<script setup lang="ts">
import stats from "../../../../scripts/brief-stats.json";

// en-US fixed: the server and every browser must print the same string.
const fmt = (n: number) => n.toLocaleString("en-US");

const { reading } = useLiveCounts();
</script>
