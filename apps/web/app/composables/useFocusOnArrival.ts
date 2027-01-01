import { nextTick, onMounted, ref, type Ref } from "vue";

/**
 * Focus for a screen that replaces the control that was just used.
 *
 * Starting a check removes the button that started it, and the browser then
 * drops keyboard focus to the top of the page: the next Tab began again at the
 * site header (WCAG 2.4.3, 2027-01-01). The returned ref goes on the new
 * screen's heading, which takes focus once it is on the page. Focus that is
 * still on something real is left where it is.
 */
export function useFocusOnArrival(): Ref<HTMLElement | null> {
  const headingRef = ref<HTMLElement | null>(null);
  onMounted(async () => {
    await nextTick();
    if (document.activeElement === document.body) headingRef.value?.focus();
  });
  return headingRef;
}
