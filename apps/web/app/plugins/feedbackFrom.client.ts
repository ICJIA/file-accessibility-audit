import { routePattern } from "~/utils/feedback";

/** Remembers, in this tab's memory, the KIND of page a visitor was on before
 *  a feedback page — the route pattern, never the address or its identifiers. */
export default defineNuxtPlugin(() => {
  const from = useState<string>("feedback-from", () => "");
  useRouter().afterEach((to, prev) => {
    const isForm = (path: string) => path === "/report-issue" || path === "/request-feature";
    if (isForm(to.path) && prev.matched.length && !isForm(prev.path)) {
      from.value = routePattern(prev.matched.at(-1)?.path);
    }
  });
});
