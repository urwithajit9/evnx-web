/**
 * ⚠️ STATIC EXPORT. `next build` writes plain files to `out/`, and Cloudflare
 * Pages serves them. Nothing renders on request any more.
 *
 * Why: on Vercel this app ran as functions. The footer's GitHub-stars fetch
 * (`revalidate: 3600`, in the ROOT layout) quietly made every page 1h ISR,
 * `/blog` read `searchParams` and rendered on every request, and testimonials
 * revalidated every 5 minutes. That burned through the Hobby plan's Fluid
 * Active CPU allowance and paused the team on 2026-12-17. A docs-and-blog site
 * has no reason to run code per page view.
 *
 * What moved where:
 *   - redirects → `public/_redirects` (Pages applies it before serving)
 *   - the /stats and /install.sh rewrites, the testimonial and waitlist POSTs,
 *     and the old `/blog?tag=` URLs → Pages Functions in `functions/`
 *   - GitHub stars and the testimonials grid → fetched in the browser
 *
 * ⛔ Do not add `redirects()`, `rewrites()` or `headers()` here. Next ignores
 * them under `output: "export"` (it only warns), so they would look configured
 * and do nothing. They go in `public/_redirects`, `public/_headers` or a
 * function.
 */
/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "export",

  // Enable React strict mode for better development warnings
  reactStrictMode: true,
  reactCompiler: true,

  // ⚠️ Required now that @evnx/config and @evnx/content are real workspace
  // packages. They export raw TypeScript from src/, and Next does not
  // transpile node_modules by default — pnpm links workspace packages into
  // node_modules, so without this the build fails on the first `.ts` import.
  // It was unnecessary while they resolved through tsconfig path aliases.
  transpilePackages: ["@evnx/config", "@evnx/content", "@evnx/mdx", "@evnx/docs-content"],
  serverExternalPackages: ["shiki", "vscode-oniguruma"],

  // No image optimizer exists without a server. Nothing uses next/image today;
  // this keeps the build from failing the day something does.
  images: { unoptimized: true },
};

module.exports = nextConfig;
