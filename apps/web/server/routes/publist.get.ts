import { readFileSync } from "node:fs";
import { join } from "node:path";
import { stampPublistNonce } from "../utils/publistNonce";

export default defineEventHandler((event) => {
  const publicDir = join(process.cwd(), "public");
  const filePath = join(publicDir, "publist.html");

  try {
    // The page's own two scripts are inline, and the site's
    // content-security policy runs an inline script only when it carries
    // this request's nonce (server/plugins/csp.ts stamps Nuxt-rendered pages;
    // this file is served as it is, so it is stamped here). Only the scripts
    // the report generator itself marks `data-publist` are stamped — never a
    // <script> that might have arrived inside the report's data.
    const html = stampPublistNonce(
      readFileSync(filePath, "utf-8"),
      event.context.cspNonce as string | undefined,
    );
    setResponseHeader(event, "Content-Type", "text/html; charset=utf-8");
    setResponseHeader(event, "X-Robots-Tag", "noindex, nofollow");
    return html;
  } catch {
    throw createError({
      statusCode: 404,
      statusMessage: "Report not yet generated. Run: pnpm a11y-audit",
    });
  }
});
