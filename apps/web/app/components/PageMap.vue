<!-- A small drawing of a page with one picture marked: "where on the page?"
     (2026-12-03). The table cell's CellMap, for images. It repeats what the
     words beside it say, so it is hidden from screen readers. The mark is a
     word and a heavy border, never colour alone. The page is drawn upright
     at Letter proportions: the box is a share of the page, so the mark lands
     in the right part of any page. -->
<template>
  <div class="page-map" aria-hidden="true" data-testid="page-map">
    <div class="page-map-page">
      <span class="page-map-hit" :style="style">
        <span v-if="roomForWord" class="page-map-word">Here</span>
      </span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import type { PageBox } from "@file-audit/shared";

const props = defineProps<{ box: PageBox }>();
const pct = (n: number) => `${Math.round(n * 1000) / 10}%`;
// A picture a few points across would vanish: draw at least a visible mark,
// centred on where it is.
const MIN = 0.06;
const style = computed(() => {
  const [l, t, r, b] = props.box;
  const w = Math.max(r - l, MIN);
  const h = Math.max(b - t, MIN);
  const left = Math.min(Math.max((l + r) / 2 - w / 2, 0), 1 - w);
  const top = Math.min(Math.max((t + b) / 2 - h / 2, 0), 1 - h);
  return { left: pct(left), top: pct(top), width: pct(w), height: pct(h) };
});
// The word is about 27 of the drawing's 88 pixels wide and 11 of its 114 tall.
// In a smaller mark it broke in two and spilled out (2026-12-17).
const roomForWord = computed(() => {
  const [l, t, r, b] = props.box;
  return r - l >= 0.34 && b - t >= 0.11;
});
</script>

<style scoped>
.page-map {
  margin-top: 0.75rem;
}
.page-map-page {
  position: relative;
  width: 5.5rem;
  aspect-ratio: 8.5 / 11;
  border: 1px solid var(--text-muted);
  background: var(--surface-raised);
}
.page-map-hit {
  position: absolute;
  display: flex;
  align-items: center;
  justify-content: center;
  /* Fixed, in both themes: 6.5:1 with its white word. */
  background: #b91c1c;
  outline: 2px solid #fff;
  box-shadow: 0 0 0 3px #b91c1c;
}
.page-map-word {
  color: #fff;
  font-size: 0.6875rem;
  font-weight: 700;
  line-height: 1;
}
</style>
