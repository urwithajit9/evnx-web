/**
 * Shared by the Pages Functions in `functions/`.
 *
 * ⚠️ Kept outside `functions/` on purpose. Pages turns every file in that
 * directory into a route, so a helper module in there would become a URL.
 */

/**
 * The Pages project's variables, as the functions see them at runtime.
 *
 * Set in Cloudflare → Workers & Pages → evnx-web → Settings → Variables and
 * Secrets. Pages applies the same variables to the build and to functions, so
 * `NEXT_PUBLIC_SUPABASE_URL` is one setting, not two.
 */
export interface Env {
  NEXT_PUBLIC_SUPABASE_URL?: string;
  /** ⚠️ A SECRET (encrypt it in the dashboard). Never sent to a browser. */
  SUPABASE_SERVICE_ROLE_KEY?: string;
}

/** `NextResponse.json`, minus Next. */
export function json(body: unknown, init: ResponseInit = {}): Response {
  const headers = new Headers(init.headers);
  headers.set("content-type", "application/json; charset=utf-8");
  return new Response(JSON.stringify(body), { ...init, headers });
}
