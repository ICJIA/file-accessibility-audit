/**
 * Paper is white, so a page is printed in the light theme whatever the screen
 * shows. In the dark theme, which is the default, "PDF (browser print)" wrote
 * the headings, the file name and the counts in white on white (2026-12-21).
 *
 * Only `value` is changed, never `preference`: the reader's own choice is not
 * touched and nothing is stored. Vue applies the change before the browser
 * lays the page out for printing, because a listener's microtasks run first.
 */
export default defineNuxtPlugin(() => {
  // The module types `value` read-only; its own plugin writes it the same way.
  const mode = useColorMode() as { value: string };
  let onScreen: string | null = null;
  window.addEventListener("beforeprint", () => {
    if (mode.value === "light") return;
    onScreen = mode.value;
    mode.value = "light";
  });
  window.addEventListener("afterprint", () => {
    if (onScreen === null) return;
    mode.value = onScreen;
    onScreen = null;
  });
});
