<!-- A small drawing of a table with one cell marked: "where do I look?"
     (2026-12-01). It repeats what the words beside it say, so it is hidden from
     screen readers rather than read out as a grid of empty cells. The mark is a
     word and a heavy border, never colour alone. -->
<template>
  <div class="cell-map" aria-hidden="true" data-testid="cell-map">
    <div class="cell-map-grid" :style="{ gridTemplateColumns: template }">
      <span />
      <span v-for="(c, k) in map.columns" :key="`c${k}`" class="cell-map-n">{{
        c === null ? "\u2026" : c === map.column ? `Column ${c}` : c
      }}</span>
      <template v-for="(r, i) in map.rows" :key="`r${i}`">
        <span class="cell-map-n cell-map-row">{{
          r === null ? "\u22ee" : r === map.row ? `Row ${r}` : r
        }}</span>
        <span
          v-for="(c, k) in map.columns"
          :key="`${i}-${k}`"
          class="cell-map-cell"
          :class="{
            'cell-map-gap': r === null || c === null,
            'cell-map-hit': r === map.row && c === map.column,
            'cell-map-line': r !== null && c !== null && (r === map.row || c === map.column),
          }"
          >{{ r === map.row && c === map.column ? "Here" : "" }}</span
        >
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import type { CellMap } from "~/utils/tableCells";

const props = defineProps<{ map: CellMap }>();
const template = computed(
  () =>
    `max-content ${props.map.columns
      .map((c) =>
        c === null
          ? "1.25rem"
          : c === props.map.column
            ? "minmax(4.5rem,7rem)"
            : "minmax(1.5rem,4rem)",
      )
      .join(" ")}`,
);
</script>

<style scoped>
.cell-map {
  margin-top: 0.75rem;
  overflow: hidden;
}
.cell-map-grid {
  display: grid;
  gap: 2px;
  width: max-content;
  max-width: 100%;
}
.cell-map-n {
  font-size: 0.75rem;
  line-height: 1.25rem;
  text-align: center;
  color: var(--text-secondary);
  white-space: nowrap;
}
.cell-map-row {
  padding-right: 0.5rem;
  text-align: right;
}
.cell-map-cell {
  height: 1.5rem;
  border: 1px solid var(--text-muted);
}
.cell-map-gap {
  border-style: dotted;
  border-color: transparent;
}
.cell-map-line {
  background: var(--surface-raised);
}
.cell-map-hit {
  /* Fixed, in both themes: 6.5:1 with its white word. */
  background: #b91c1c;
  border: 2px solid #fff;
  outline: 2px solid #b91c1c;
  color: #fff;
  font-size: 0.75rem;
  font-weight: 700;
  line-height: 1.125rem;
  text-align: center;
}
</style>
