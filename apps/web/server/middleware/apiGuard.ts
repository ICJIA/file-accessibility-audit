/** Answers what plugins/apiGuard.ts refused, without reading the body. */
export default defineEventHandler((event) => {
  if (!(event.context as Record<string, unknown>).apiRefused) return;
  setResponseStatus(event, 404);
  setResponseHeader(event, "Connection", "close");
  setResponseHeader(event, "Cache-Control", "no-store");
  return { error: "Not Found", code: "NOT_FOUND" };
});
