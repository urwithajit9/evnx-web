# Hosting: Cloudflare Pages

`evnx.dev` (apps/web) and `docs.evnx.dev` (apps/docs) are **static exports**
served by Cloudflare Pages. `next build` writes plain files to each app's `out/`,
and nothing renders when a visitor loads a page.

## Why we moved off Vercel

Vercel paused the Hobby team on 2026-12-17 for going over its Fluid Active CPU
fair-use limit. The causes, all in this repo:

| Where | What it did on Vercel |
|---|---|
| `components/layout/footer.tsx` (root layout) | The GitHub-stars `fetch` with `revalidate: 3600` made **every page** 1h ISR, so posts and guides re-rendered (MDX + Shiki) hourly |
| `app/blog/page.tsx` | Read `searchParams` (`?tag=`), so it rendered on every request |
| `app/testimonials/page.tsx` | `revalidate = 300` |
| `apps/docs/app/api/og` | Rendered a share card per request with satori + resvg |

On Pages, requests for static files are free and unmetered. Only requests that
hit a Function count against the Workers free plan (100,000 a day, 10 ms CPU
each). Hobby on Vercel also does not allow commercial use, which a site with
pricing and refunds pages arguably is.

## What runs code, and why

Only these routes invoke a Function. Everything else is a file. Pages generates
`_routes.json` from `apps/web/functions/` at deploy time; check it with
`npx wrangler pages functions build --output-routes-path /dev/stdout`.

| Route | File | Why it cannot be a file |
|---|---|---|
| `POST /api/testimonials` | `functions/api/testimonials.ts` | Writes with the service-role key. Logic unchanged from the Next route |
| `POST /api/waitlist` | `functions/api/waitlist.ts` | Same. ⓘ Nothing on the site calls it (the form writes to Supabase directly). Kept for outside callers; delete when sure |
| `/install.sh` | `functions/install.sh.ts` | Must answer **200 with the script**, not a redirect (P5) |
| `/stats/*` | `functions/stats/[[path]].ts` | First-party proxy to Umami. Runs on every page view |
| `/blog` (exactly) | `functions/blog/index.ts` | 301s old `/blog?tag=x` to `/blog/tag/x`; otherwise serves the static page |

docs.evnx.dev has no Functions at all.

Redirects live in each app's `public/_redirects`, and headers in
`public/_headers`. Next ignores `redirects()`/`rewrites()`/`headers()` under
`output: "export"`, so those were removed from both `next.config.js` files.

## Setting up the two Pages projects

`evnx.dev` is already on this Cloudflare account, which is also where
`app.evnx.dev` and `pay.evnx.dev` run, so custom domains get their DNS records
written automatically.

**Workers & Pages → Create → Pages → Connect to Git →** `urwithajit9/evnx-web`

| Setting | evnx-web | evnx-docs |
|---|---|---|
| Project name | `evnx-web` | `evnx-docs` |
| Production branch | `main` | `main` |
| Framework preset | None | None |
| Root directory | `apps/web` | `apps/docs` |
| Build command | see below | see below |
| Build output directory | `out` | `out` |

Build command (web; for docs, swap the filter to `@evnx/docs`):

```bash
cd ../.. && npx pnpm@9.15.4 install --frozen-lockfile && npx pnpm@9.15.4 --filter @evnx/web build
```

⚠️ **Why the `cd ../..`.** The root directory has to be `apps/web` because
Pages looks for `functions/` there. But the lockfile and the workspace are at
the repo root, so Pages' own automatic `npm install` in `apps/web` would fail
on the `workspace:*` dependencies. `SKIP_DEPENDENCY_INSTALL` (below) turns that
step off, and the command installs from the root instead.

`pnpm --filter … build` runs `next build` and then the `postbuild` Pagefind
step, which writes the search index into `out/pagefind`.

### Variables (Settings → Variables and Secrets)

Production and Preview both. Pages applies the same set to the build and to
Functions.

| Name | evnx-web | evnx-docs | Notes |
|---|---|---|---|
| `SKIP_DEPENDENCY_INSTALL` | `1` | `1` | Required. See above |
| `NODE_VERSION` | `22` | `22` | Belt and braces; `.node-version` says the same |
| `NEXT_PUBLIC_SUPABASE_URL` | ✓ | | Build (widgets) and runtime (Functions) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | ✓ | | Public by design; RLS is the boundary |
| `SUPABASE_SERVICE_ROLE_KEY` | ✓ **Secret** | | **Encrypt.** Functions only, never `NEXT_PUBLIC_` |
| `NEXT_PUBLIC_UMAMI_WEBSITE_ID` | ✓ | | |
| `NEXT_PUBLIC_TESTIMONIALS_ENABLED` | as on Vercel | | |
| `NEXT_PUBLIC_DOCS_MODE` | `split` | `split` | |
| `NEXT_PUBLIC_INSTALL_HOST` | as on Vercel | | |
| `NEXT_PUBLIC_BILLING_LIVE` | `true` | as on web | Checkout is live. Missed in the 2026-12-20 move, and the pricing page stopped selling until 12-26 |
| `NEXT_PUBLIC_CANONICAL_HOST` | only if set on Vercel | | Default `https://www.evnx.dev` |
| `NEXT_PUBLIC_SITE_URL` | only if set on Vercel | | |

Copy every `NEXT_PUBLIC_*` value from the Vercel projects as it is. They are
inlined at build time, so a missing one changes the built HTML, not a runtime.
`GITHUB_TOKEN` is no longer used: the star count is fetched in the browser.

### Settings → Functions → Compatibility date

`2026-12-01` for evnx-web (the same date `pnpm preview` uses).

### Build watch paths (Settings → Builds)

So one app's push does not rebuild the other:

- evnx-web: include `apps/web/*`, `packages/*`, `pnpm-lock.yaml`
- evnx-docs: include `apps/docs/*`, `packages/*`, `pnpm-lock.yaml`

## Test on `*.pages.dev` before touching DNS

```bash
ORIGIN=https://evnx-web.pages.dev DOCS_ORIGIN=https://evnx-docs.pages.dev pnpm verify:redirects
curl -sI https://evnx-web.pages.dev/install.sh            # 200, text/plain
curl -s  https://evnx-web.pages.dev/install.sh | head -3  # the script
curl -sI "https://evnx-web.pages.dev/blog?tag=rust"       # 301 → /blog/tag/rust
curl -sI https://evnx-web.pages.dev/guides/commands/scan  # 301 → docs.evnx.dev/cli/commands/scan
curl -sI https://evnx-docs.pages.dev/og/commands/scan.png # 200, image/png
```

Submit a test testimonial from `/testimonials` and confirm the row in Supabase
(`approved = false`), then delete it.

⚠️ `verify-redirects` checks that `/guides/*` lands on `DOCS_ORIGIN` in one
hop, but `_redirects` points at the real `docs.evnx.dev`. On a `pages.dev` run,
expect it to report the host difference. The path and the single hop are what
to check.

## Cutover

1. **Custom domains.** On evnx-web, add `www.evnx.dev` and `evnx.dev`; on
   evnx-docs, add `docs.evnx.dev`. If the records still point at Vercel
   (`cname.vercel-dns.com` / `76.76.21.21`), Cloudflare asks to replace them.
   Say yes. That swap is the moment of cutover, and it takes effect in
   seconds because the zone is already on Cloudflare.
2. **Apex → www Redirect Rule.** Rules → Redirect Rules → Create:
   - When: custom filter expression
     `(http.host eq "evnx.dev" and http.request.uri.path ne "/install.sh")`
   - Then: Dynamic, `concat("https://www.evnx.dev", http.request.uri.path)`,
     status **301**, preserve query string ✓

   ⚠️ The `/install.sh` exclusion matters. Docs and blog posts print
   `curl -fsSL https://evnx.dev/install.sh`, and the Function serves the
   script on the apex directly, so commands copied without `-L` still work.
   (On Vercel the apex 307'd first.)
3. **Check production:** `pnpm verify:redirects`, plus the curls above against
   the real hosts.
4. **Retire Vercel.** In both Vercel projects: Settings → Git → Disconnect, then
   delete the projects (or remove their domains). Then nothing on the paused
   team can build or use any more Fluid CPU. Ask Vercel to unpause only if
   something else on that team still needs it.

## Local preview

```bash
pnpm --filter @evnx/web build
cd apps/web && pnpm preview           # wrangler pages dev out, with functions
```

Function secrets for local runs go in `apps/web/.dev.vars` (gitignored), for
example `SUPABASE_SERVICE_ROLE_KEY=…` and `NEXT_PUBLIC_SUPABASE_URL=…`.

## Rules that keep it static

- No `fetch` with `revalidate`, no `cookies()`/`headers()`/`searchParams` in
  any page or layout. A static export fails the build on most of these, which
  is the point.
- New dynamic routes need `generateStaticParams` and `dynamicParams = false`.
- New redirects go in `public/_redirects`. Anything that must run code goes in
  `apps/web/functions/`, and is a cost on every request it matches, so keep its
  route as narrow as `functions/blog/index.ts`.
