// ─── Hosts and cross-property links ───────────────────────────────────────────
//
// Every link that leaves the current page goes through this file. That is what
// makes the docs split a configuration change instead of a find-and-replace
// across 80 MDX files.
//
// ⚠️ Nothing below may be inlined at a call site. A hostname typed into a
// component is a hostname that will still be there after the split.

/** Where each evnx property lives. One entry per origin, no exceptions. */
export const HOSTS = {
  /** Marketing + pricing. Anonymous-only — ADR-1. */
  web: "https://evnx.dev",
  /** Documentation. Does not exist yet; see DOCS_MODE below. */
  docs: "https://docs.evnx.dev",
  /** The product. Sessions, vaults, billing. ADR-1. */
  app: "https://app.evnx.dev",
  /** The API. Also the Paddle webhook target. */
  api: "https://api.evnx.dev",
  /** Sister site: vendor-neutral `.env` reference. Not an evnx property. */
  dotenvSpace: "https://dotenv.space",
} as const;

export type HostKey = keyof typeof HOSTS;

/**
 * ⚠️ THE SPLIT SWITCH.
 *
 * `"split"`   — docs are served from docs.evnx.dev/cli/* (the default; the
 *               /guides/* routes were removed from apps/web and now 301).
 * `"inline"`  — legacy; no longer has routes behind it.
 *
 * Flipping this repoints every documentation link in both apps. Flip it only
 * once `docs.evnx.dev` answers for every URL in `docs/migration/url-inventory.csv`
 * — P3.3 in the schedule — because a link that 404s is worse than one that
 * redirects.
 *
 * Settable per-deploy so a Netlify preview can run `split` while production
 * still runs `inline`.
 */
export const DOCS_MODE: "inline" | "split" =
  (process.env.NEXT_PUBLIC_DOCS_MODE as "inline" | "split") ?? "split";

/** Path prefix docs live under, per mode. `/guides` today, `/cli` after. */
const DOCS_PREFIX = { inline: "/guides", split: "/cli" } as const;

/** Origin docs are served from, per mode. */
const DOCS_ORIGIN = { inline: HOSTS.web, split: HOSTS.docs } as const;

/**
 * Link to a documentation page by its **stable slug** — the part after the
 * prefix, e.g. `"getting-started/quick-start"`.
 *
 *   docsUrl()                 →  the docs root
 *   docsUrl("commands/scan")  →  /guides/commands/scan            (inline)
 *                             →  https://docs.evnx.dev/cli/commands/scan  (split)
 *
 * Returns a relative path while docs are inline, so Next renders a client-side
 * navigation rather than a full page load. Absolute once they move hosts.
 */
export function docsUrl(slug = ""): string {
  const clean = slug.replace(/^\/+/, "").replace(/\/+$/, "");
  const path = clean ? `${DOCS_PREFIX[DOCS_MODE]}/${clean}` : DOCS_PREFIX[DOCS_MODE];
  return DOCS_MODE === "inline" ? path : `${DOCS_ORIGIN[DOCS_MODE]}${path}`;
}

/**
 * Link into the product. Always absolute — a different origin by design.
 *
 * ⚠️ ALWAYS WITH A TRAILING SLASH, and that is not cosmetic. `app.evnx.dev`
 * is a static export on Cloudflare Pages, which 308s `/login` to `/login/`.
 * Without the slash every CTA on this site was a two-hop chain:
 * evnx.dev/login → 308 → app.evnx.dev/login → 308 → app.evnx.dev/login/ → 200.
 * It works, which is why nobody noticed; it is also an avoidable round trip on
 * the most important links we have.
 *
 * Query strings keep their place: `/billing?plan=team` → `/billing/?plan=team`.
 */
export function appUrl(path = "/"): string {
  const raw = path.startsWith("/") ? path : `/${path}`;
  const [pathname, query] = raw.split("?");
  const withSlash = pathname.endsWith("/") ? pathname : `${pathname}/`;
  return `${HOSTS.app}${withSlash}${query ? `?${query}` : ""}`;
}

/** Link to an API route. Used for docs examples, never for client fetches. */
export function apiUrl(path = "/"): string {
  return `${HOSTS.api}${path.startsWith("/") ? path : `/${path}`}`;
}

// ─── The canonical host ───────────────────────────────────────────────────────

/**
 * ⚠️ THE HOSTNAME THAT ACTUALLY SERVES CONTENT. Measured, not assumed.
 *
 * ```
 * https://evnx.dev  →  301  →  https://www.evnx.dev/      (Cloudflare Redirect Rule)
 * ```
 *
 * So `www` is where pages live, and the apex is a redirect. Everything else in
 * this codebase said `evnx.dev` — `metadataBase`, the OG tags, the sitemap —
 * which meant the one file whose job is declaring canonical URLs named a
 * hostname that redirects. Link equity split across two hostnames.
 *
 * This is set to the host that *resolves*, so a canonical tag never points at
 * a redirect. It is not a judgement about which host is nicer.
 *
 * ⓘ On Vercel the apex hop was a 307 (temporary). Since the move to Cloudflare
 * Pages it is a Redirect Rule that answers 301, which lets Google consolidate
 * on www. The rule skips `/install.sh`, so `curl https://evnx.dev/install.sh`
 * works without `-L`. See docs/hosting/cloudflare-pages.md.
 *
 * ### ⚠️ Flipping to the apex — read before you do it
 *
 * Schedule 3.2 wants the apex (`evnx.dev`) canonical, and the apex is what the
 * CLI, the docs and the install command all print. Flipping is correct. It is
 * also **two changes that must happen together, in this order**:
 *
 *   1. **In the Cloudflare dashboard**, reverse the Redirect Rule to
 *      `www.evnx.dev → evnx.dev` (301).
 *   2. Set `NEXT_PUBLIC_CANONICAL_HOST=https://evnx.dev` on the Pages project
 *      and redeploy. Also change the `www.evnx.dev` destinations in
 *      apps/docs/public/_redirects.
 *
 * ⛔ **Do NOT add a host redirect to `public/_redirects`.** Pages' _redirects
 * cannot match on hostname, and the hop already lives at Cloudflare's edge,
 * above the application. Two redirect sources pointing in opposite directions
 * loop until the browser gives up. The direction is changed in one place: the
 * Redirect Rule.
 */
export const CANONICAL_HOST =
  process.env.NEXT_PUBLIC_CANONICAL_HOST ?? "https://www.evnx.dev";

/**
 * Absolute URL for a path on the canonical host. Every `<link rel="canonical">`
 * and every sitemap entry goes through this — so changing hosts is one
 * environment variable, not a search across 84 pages.
 */
export function canonicalUrl(path = "/"): string {
  const clean = path.startsWith("/") ? path : `/${path}`;
  return clean === "/" ? `${CANONICAL_HOST}/` : `${CANONICAL_HOST}${clean}`;
}

// ─── Identity ─────────────────────────────────────────────────────────────────

export const SITE = {
  name: "evnx",
  /**
   * ⚠️ Shown in <title>, OG cards, and the footer. Edit here and nowhere else.
   * Wording is content, not configuration — but it is *structural* content, so
   * it lives with the thing it describes. Section copy is in @evnx/content.
   */
  tagline: "Catch secrets before they ship.",
  description:
    "Open-source Rust CLI that scans, validates and syncs your .env files — on your machine, at commit time, and in CI. Zero-knowledge encrypted cloud sync.",
  locale: "en",
  /**
   * Canonical origin for `metadataBase`, OG tags and the sitemap.
   *
   * ⚠️ `CANONICAL_HOST`, not `HOSTS.web`. `HOSTS.web` is the apex — the brand
   * name, and what the install command prints — but it 307s to `www`, and
   * metadata that names a redirect is metadata Google has to resolve before
   * it can use it.
   */
  url: process.env.NEXT_PUBLIC_SITE_URL ?? CANONICAL_HOST,
} as const;

/**
 * The canonical install URL.
 *
 * `https://evnx.dev/install.sh` since evnx 0.15.0. ⚠️ The legacy
 * `dotenv.space/install.sh` must keep returning **200**, not a redirect —
 * copied `curl` commands frequently omit `-L`. Both URLs are proxied to the
 * same source file.
 */
export const INSTALL_SCRIPT_URL = `${HOSTS.web}/install.sh`;
export const INSTALL_SCRIPT_URL_LEGACY = `${HOSTS.dotenvSpace}/install.sh`;
