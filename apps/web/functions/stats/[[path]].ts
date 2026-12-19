/**
 * /stats/* → the Umami instance. Was a Next `rewrites()` entry.
 *
 * First-party path so ad blockers that block analytics.dotenv.space by
 * hostname still let the script and its beacons through. The layout loads
 * `/stats/script.js`, and the script posts page views to `/stats/api/send`.
 *
 * ⓘ This is the one function that runs on every page view (the beacon), so
 * it is the one to watch against the Workers free plan's 100,000 requests a
 * day. The whole site saw ~2,800 page views in 90 days (docs/migration), far
 * below that.
 */
const UPSTREAM = "https://analytics.dotenv.space";

export const onRequest: PagesFunction = async ({ request, params }) => {
  const incoming = new URL(request.url);
  const path = Array.isArray(params.path) ? params.path.join("/") : (params.path ?? "");
  const target = new URL(`${UPSTREAM}/${path}${incoming.search}`);

  const headers = new Headers(request.headers);
  headers.delete("host");
  headers.delete("cookie"); // Umami does not use cookies; do not forward ours.
  // Umami geolocates from the client address, so pass the visitor's on.
  const ip = request.headers.get("cf-connecting-ip");
  if (ip) headers.set("x-forwarded-for", ip);

  try {
    return await fetch(target, {
      method: request.method,
      headers,
      body: request.method === "GET" || request.method === "HEAD" ? undefined : request.body,
      redirect: "manual",
    });
  } catch {
    // Analytics being down must never look like the site being down.
    return new Response(null, { status: 502 });
  }
};
