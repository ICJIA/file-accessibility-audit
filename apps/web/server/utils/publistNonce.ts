/** Add the request's nonce to the report's own `<script data-publist>` tags. */
export function stampPublistNonce(html: string, nonce: string | undefined): string {
  if (!nonce) return html;
  return html.replace(/<script data-publist>/g, `<script data-publist nonce="${nonce}">`);
}
