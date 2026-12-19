/**
 * ⚠️ STATIC EXPORT. `next build` writes plain files to `out/`, and Cloudflare
 * Pages serves them. Nothing renders on request: no functions, no CPU billed
 * per page view.
 *
 * What moved where:
 *   - redirects → `public/_redirects` (Pages applies it before serving)
 *   - per-guide share cards (/api/og, rendered per request on Vercel) →
 *     prebuilt PNGs at /og/<slug>.png, from app/og/[...slug]/route.tsx
 *
 * ⛔ Do not add `redirects()`, `rewrites()` or `headers()` here. Next ignores
 * them under `output: "export"` (it only warns), so they would look configured
 * and do nothing.
 */
/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "export",
  reactStrictMode: true,
  serverExternalPackages: ["shiki", "vscode-oniguruma"],

  // ⚠️ The workspace packages export raw TypeScript and pnpm links them into
  // node_modules, which Next does not transpile by default.
  transpilePackages: ["@evnx/config", "@evnx/mdx", "@evnx/docs-content"],

  // No image optimizer exists without a server.
  images: { unoptimized: true },
};

module.exports = nextConfig;
