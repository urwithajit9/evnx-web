/**
 * LLM-ready docs (spec: "LLM-ready docs for evnx.dev and docs.evnx.dev").
 *
 * One place that turns the guides into what agents read:
 *   - /llms.txt           the map (D1)
 *   - /llms-full.txt      every guide in one file (D2)
 *   - /cli/<slug>.md      one Markdown twin per page (D3)
 *   - /cli/commands.json  the command index (D5)
 *
 * All of it is built from the same sources as the HTML (getAllGuides,
 * GUIDE_SECTIONS, command-index.json), at build time, so it cannot drift.
 *
 * ⚠️ Drafts are excluded explicitly (`!g.draft`), as sitemap.ts does, not by
 * relying on NODE_ENV.
 */
import {
  COMMAND_INDEX,
  GUIDE_SECTIONS,
  INDEXED_EVNX_VERSION,
  getAllGuides,
  type Guide,
  type GuideSection,
} from "@evnx/docs-content";
import { mdxToMarkdown } from "@evnx/mdx/to-markdown";
import { HOSTS, canonicalUrl } from "@evnx/config";
import { docsHref } from "@/lib/rehype-guide-hrefs";

/** Agents with large context windows load this in one request. Spec D2. */
export const LLMS_FULL_BUDGET = 400_000;

export const htmlUrl = (path: string) => `${HOSTS.docs}${path}`;
export const mdUrl = (path: string) => `${HOSTS.docs}${path}.md`;

export function publishedGuides(): Guide[] {
  return getAllGuides().filter((g) => !g.draft);
}

/** One line, at most `max` characters. */
function oneLine(s: string | null | undefined, max = 160): string {
  const t = (s ?? "").replace(/\s+/g, " ").trim();
  return t.length <= max ? t : `${t.slice(0, max - 1).trimEnd()}…`;
}

/** YAML string, quoted only when it has to be. */
function yaml(v: string): string {
  return /^[\w ./,()+-]*$/.test(v) && !/^\s|\s$/.test(v) ? v : JSON.stringify(v);
}

/** A guide's body as Markdown, links absolute, every MDX component mapped. */
export function guideBody(g: Guide): string {
  return mdxToMarkdown(g.content, {
    host: HOSTS.docs,
    // /guides/x → /cli/x; /blog/… → the www host. Same mapping as the HTML.
    href: docsHref,
    commandHref: (name) => htmlUrl(`/cli/commands/${name}`),
    source: `guides/${g.slug}.mdx`,
  });
}

/** The `.md` twin of one guide: a small YAML header, the title, the body. */
export function guideMarkdown(g: Guide): string {
  const updated = g.updatedAt ?? g.publishedAt;
  return [
    "---",
    `title: ${yaml(g.title)}`,
    `updatedAt: ${yaml(String(updated))}`,
    `evnxVersion: ${yaml(String(g.evnxVersion))}`,
    `canonical: ${htmlUrl(`/cli/${g.slug}`)}`,
    "---",
    "",
    `# ${g.title}`,
    "",
    ...(g.excerpt ? [`> ${oneLine(g.excerpt, 500)}`, ""] : []),
    guideBody(g),
  ].join("\n");
}

/** `/cli/<section>.md`: the section's pages, in sidebar order. */
export function sectionMarkdown(section: GuideSection): string {
  const meta = GUIDE_SECTIONS.find((s) => s.key === section)!;
  const guides = publishedGuides().filter((g) => g.section === section);
  return [
    "---",
    `title: ${yaml(meta.label)}`,
    `evnxVersion: ${INDEXED_EVNX_VERSION}`,
    `canonical: ${htmlUrl(`/cli/${section}`)}`,
    "---",
    "",
    `# ${meta.label}`,
    "",
    meta.description,
    "",
    ...guides.map((g) => `- [${g.title}](${mdUrl(`/cli/${g.slug}`)})${g.excerpt ? `: ${oneLine(g.excerpt)}` : ""}`),
    "",
  ].join("\n");
}

/** Command name → its published guide, from command-index.json. */
function commandGuides(): { name: string; about: string | null; guide: Guide }[] {
  const bySlug = new Map(publishedGuides().map((g) => [g.slug, g]));
  return COMMAND_INDEX.commands.flatMap((c) => {
    if (!c.guide || c.guide_draft) return [];
    const slug = c.guide.replace(/^\/guides\//, "");
    const guide = bySlug.get(slug);
    return guide ? [{ name: c.name, about: c.about, guide }] : [];
  });
}

/** docs.evnx.dev/llms.txt — llmstxt.org format. Spec D1. */
export function llmsTxt(): string {
  const guides = publishedGuides();
  const line = (g: Guide, desc?: string | null) =>
    `- [${g.title}](${mdUrl(`/cli/${g.slug}`)})${oneLine(desc ?? g.excerpt) ? `: ${oneLine(desc ?? g.excerpt)}` : ""}`;
  const section = (key: GuideSection) => guides.filter((g) => g.section === key).map((g) => line(g));

  // Commands: one line per command with a published guide, described by its
  // clap `about`. Command guides that no command claims (overview pages) follow.
  const cmds = commandGuides();
  const claimed = new Set(cmds.map((c) => c.guide.slug));
  const commandLines = [
    ...cmds.map((c) => `- [evnx ${c.name}](${mdUrl(`/cli/${c.guide.slug}`)})${c.about ? `: ${oneLine(c.about)}` : ""}`),
    ...guides.filter((g) => g.section === "commands" && !claimed.has(g.slug)).map((g) => line(g)),
  ];

  return [
    "# evnx docs",
    "",
    `> evnx is a CLI for .env files: validation against a template and a contract, secret scanning,`,
    `> format conversion, migration to secret managers, encrypted backups and cloud sync. Version ${INDEXED_EVNX_VERSION}.`,
    "",
    "Every link below points to the page's Markdown version; drop `.md` for the HTML page. Commands",
    `are documented one per page under "Commands"; the full reference is also available as JSON at`,
    `${htmlUrl("/cli/commands.json")}. The product site is ${canonicalUrl("/")} (${canonicalUrl("/llms.txt")}).`,
    "",
    "## Getting started",
    ...section("getting-started"),
    "",
    "## Commands",
    ...commandLines,
    "",
    "## Use cases",
    ...section("use-cases"),
    "",
    "## Reference",
    `- [Command reference (JSON)](${htmlUrl("/cli/commands.json")}): every command and subcommand in evnx ${INDEXED_EVNX_VERSION}, generated from the CLI`,
    ...section("reference"),
    "",
    "## Optional",
    ...section("integrations"),
    ...GUIDE_SECTIONS.map(
      (sec) => `- [${sec.label}, in full](${fullSectionUrl(sec.key)}): every ${sec.label.toLowerCase()} page in one file`,
    ),
    `- [Full docs in one file](${htmlUrl("/llms-full.txt")}): every page above, concatenated in sidebar order (large)`,
    "",
  ].join("\n");
}

/** Per-section full files, for agents that cannot take the whole thing. */
export const fullSectionUrl = (key: GuideSection) => htmlUrl(`/llms-full/${key}.txt`);

function fullParts(guides: Guide[]): string[] {
  return guides.map((g) =>
    [
      "---",
      `# ${g.title}`,
      `Source: ${htmlUrl(`/cli/${g.slug}`)}`,
      `Updated: ${g.updatedAt ?? g.publishedAt} · evnx ${g.evnxVersion}`,
      "---",
      "",
      guideBody(g),
    ].join("\n"),
  );
}

/**
 * docs.evnx.dev/llms-full.txt — every published guide in sidebar order. Spec D2.
 *
 * ⚠️ Over budget by design: 1.6 MB on 2026-12-20, against the spec's ~400k.
 * The spec's fallback (one commands file, one guides file) still leaves both
 * halves over budget, so the split is per section instead: /llms-full/<section>.txt.
 * This file stays complete for tools that ingest rather than read.
 */
export function llmsFullTxt(): string {
  const order = GUIDE_SECTIONS.map((s) => s.key);
  const guides = publishedGuides().sort(
    (a, b) => order.indexOf(a.section) - order.indexOf(b.section) || a.order - b.order,
  );
  return [
    `# evnx docs, in full (evnx ${INDEXED_EVNX_VERSION})`,
    "",
    `> Every published page of ${HOSTS.docs}, as Markdown. The map is ${htmlUrl("/llms.txt")}.`,
    `> One file per section: ${GUIDE_SECTIONS.map((s) => fullSectionUrl(s.key)).join(", ")}.`,
    "",
    ...fullParts(guides),
  ].join("\n");
}

/** /llms-full/<section>.txt — one section's guides in full, sidebar order. */
export function llmsFullSectionTxt(section: GuideSection): string {
  const meta = GUIDE_SECTIONS.find((s) => s.key === section)!;
  return [
    `# evnx docs: ${meta.label}, in full (evnx ${INDEXED_EVNX_VERSION})`,
    "",
    `> ${meta.description} The map is ${htmlUrl("/llms.txt")}.`,
    "",
    ...fullParts(publishedGuides().filter((g) => g.section === section)),
  ].join("\n");
}

/** /cli/commands.json — command-index.json, `guide` rewritten to absolute `.md` URLs. Spec D5. */
export function commandsJson(): string {
  const published = new Set(publishedGuides().map((g) => g.slug));
  const { undocumented: _u, orphan_guides: _o, ...index } = COMMAND_INDEX;
  void _u;
  void _o;
  return JSON.stringify(
    {
      ...index,
      commands: index.commands.map((c) => {
        const slug = c.guide?.replace(/^\/guides\//, "");
        return { ...c, guide: slug && published.has(slug) ? mdUrl(`/cli/${slug}`) : null };
      }),
    },
    null,
    2,
  );
}
