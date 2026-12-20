import { HOSTS } from "@evnx/config";

// Static export: written to out/robots.txt at build time.
export const dynamic = "force-static";

/**
 * robots.txt for docs.evnx.dev.
 *
 * ⚠️ A route rather than `robots.ts`: MetadataRoute.Robots cannot write a
 * comment, and the pointer to /llms.txt is one (there is no directive for it).
 * The host still comes from @evnx/config, so the Sitemap line cannot drift.
 *
 * AI crawlers: allowed, explicitly (spec D6, decided 2026-12-20, option A).
 * evnx is MIT-licensed and the docs are meant to be read; answers that cite
 * them are distribution.
 */
const AI_CRAWLERS = [
  "GPTBot",
  "ChatGPT-User",
  "OAI-SearchBot",
  "ClaudeBot",
  "Claude-User",
  "Claude-SearchBot",
  "PerplexityBot",
  "Perplexity-User",
  "Google-Extended",
  "Applebot-Extended",
  "CCBot",
];

export function GET() {
  const body = [
    "# Docs for agents: " + `${HOSTS.docs}/llms.txt` + " (map) and " + `${HOSTS.docs}/llms-full.txt` + " (everything).",
    "# Every page has a Markdown twin: append .md to its URL.",
    "",
    "User-agent: *",
    "Allow: /",
    "",
    ...AI_CRAWLERS.flatMap((ua) => [`User-agent: ${ua}`, "Allow: /", ""]),
    `Sitemap: ${HOSTS.docs}/sitemap.xml`,
    `Host: ${HOSTS.docs}`,
    "",
  ].join("\n");
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
