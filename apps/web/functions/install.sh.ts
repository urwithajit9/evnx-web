/**
 * GET /install.sh: the CLI installer, served as a 200 from evnx.dev.
 *
 * ⚠️ A PROXY, not a redirect. This was a Next `rewrites()` entry, Schedule P5.
 * Install commands get copied out of docs and blog posts without `curl -L`,
 * and a redirect turns those into a silent no-op that writes HTML to a pipe.
 *
 * Points at the CLI repo's raw file, the single source that
 * `dotenv.space/install.sh` also proxies, so the two URLs serve one file and
 * cannot drift.
 *
 * ⚠️ The apex matters too. Docs print `https://evnx.dev/install.sh`, and the
 * apex → www Redirect Rule must EXCLUDE this path, or every apex install
 * command takes a 301 first. See docs/hosting/cloudflare-pages.md.
 */
const SOURCE =
  "https://raw.githubusercontent.com/urwithajit9/evnx/main/scripts/install.sh";

export const onRequestGet: PagesFunction = async () => {
  const upstream = await fetch(SOURCE, {
    // Cloudflare's edge cache: GitHub raw already sends max-age=300, this just
    // keeps a burst of installs from all going to GitHub.
    cf: { cacheTtl: 300, cacheEverything: true },
  });

  if (!upstream.ok) {
    // Never pass GitHub's HTML error page into someone's `| bash`.
    return new Response("echo 'evnx: installer temporarily unavailable, try again shortly' >&2; exit 1\n", {
      status: 502,
      headers: { "content-type": "text/x-shellscript; charset=utf-8" },
    });
  }

  return new Response(upstream.body, {
    status: 200,
    headers: {
      // raw.githubusercontent serves text/plain; keep it that way so browsers
      // show the script rather than downloading it.
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "public, max-age=300",
    },
  });
};

// HEAD (`curl -I`) gets the same headers.
export const onRequestHead = onRequestGet;
