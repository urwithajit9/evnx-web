/**
 * LLM-ready www.evnx.dev (spec: "LLM-ready docs", D1 and D3 for the blog).
 *
 *   - /llms.txt          the product summary and a map to the docs and the blog
 *   - /blog/<slug>.md    one Markdown twin per published post
 *
 * Built from the same content as /blog, the RSS feed and the sitemap. Drafts
 * are excluded explicitly (`!p.draft`), not by relying on NODE_ENV.
 */
import { HOSTS, canonicalUrl } from "@evnx/config";
import { INDEXED_EVNX_VERSION, guideHref } from "@evnx/docs-content";
import { mdxToMarkdown } from "@evnx/mdx/to-markdown";
import { getAllBlogPosts, type BlogPost } from "@/lib/content";
import { SITE_DESCRIPTION } from "@/lib/config";

export const postMdUrl = (slug: string) => canonicalUrl(`/blog/${slug}.md`);

export function publishedPosts(): BlogPost[] {
  return getAllBlogPosts().filter((p) => !p.draft);
}

function oneLine(s: string | null | undefined, max = 160): string {
  const t = (s ?? "").replace(/\s+/g, " ").trim();
  return t.length <= max ? t : `${t.slice(0, max - 1).trimEnd()}…`;
}

function yaml(v: string): string {
  return /^[\w ./,()+-]*$/.test(v) && !/^\s|\s$/.test(v) ? v : JSON.stringify(v);
}

/** A post's root-relative link → absolute: guides go to docs.evnx.dev, the rest stay on www. */
function postHref(href: string): string {
  const mapped = guideHref(href);
  return mapped.startsWith("/cli") ? `${HOSTS.docs}${mapped}` : canonicalUrl(mapped);
}

/** The `.md` twin of one post. */
export function postMarkdown(p: BlogPost): string {
  const body = mdxToMarkdown(p.content, {
    host: canonicalUrl("/").replace(/\/$/, ""),
    href: postHref,
    commandHref: (name) => `${HOSTS.docs}/cli/commands/${name}`,
    source: `content/blog/${p.slug}.mdx`,
  });
  return [
    "---",
    `title: ${yaml(p.title)}`,
    `publishedAt: ${yaml(String(p.publishedAt))}`,
    ...(p.updatedAt ? [`updatedAt: ${yaml(String(p.updatedAt))}`] : []),
    `author: ${yaml(p.author.name)}`,
    `canonical: ${canonicalUrl(`/blog/${p.slug}`)}`,
    "---",
    "",
    `# ${p.title}`,
    "",
    `> ${oneLine(p.excerpt, 500)}`,
    "",
    body,
  ].join("\n");
}

/** www.evnx.dev/llms.txt — llmstxt.org format. Spec D1. */
export function llmsTxt(): string {
  const posts = publishedPosts();
  return [
    "# evnx",
    "",
    `> ${SITE_DESCRIPTION}`,
    "",
    `evnx is an open-source (MIT) command-line tool, written in Rust, for .env files. The current CLI`,
    `release is ${INDEXED_EVNX_VERSION}. The documentation lives on ${HOSTS.docs}, which has its own map.`,
    "Links to blog posts point to their Markdown version; drop `.md` for the HTML page.",
    "",
    "## Docs",
    `- [evnx docs map](${HOSTS.docs}/llms.txt): every docs page, as Markdown, by section`,
    `- [Command reference (JSON)](${HOSTS.docs}/cli/commands.json): every command and subcommand in evnx ${INDEXED_EVNX_VERSION}`,
    `- [Quick Start](${HOSTS.docs}/cli/getting-started/quick-start.md): the core workflow in five minutes`,
    `- [Installing evnx](${HOSTS.docs}/cli/getting-started/installation.md): Linux, macOS, Windows, npm, pipx, cargo`,
    "",
    "## Product",
    `- [Install](${canonicalUrl("/install")}): install commands for every platform`,
    `- [Features](${canonicalUrl("/features")}): what the CLI and evnx cloud do`,
    `- [Pricing](${canonicalUrl("/pricing")}): the CLI is free; evnx cloud plans`,
    `- [Security](${canonicalUrl("/security")}): security model, disclosure policy and notices`,
    `- [Changelog](${canonicalUrl("/changelog")}): every CLI release`,
    "- [Source code](https://github.com/urwithajit9/evnx): the CLI, MIT-licensed",
    "",
    "## Blog",
    ...posts.map((p) => `- [${p.title}](${postMdUrl(p.slug)}): ${oneLine(p.excerpt)}`),
    "",
  ].join("\n");
}
