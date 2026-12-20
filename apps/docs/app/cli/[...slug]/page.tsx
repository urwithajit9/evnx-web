import { notFound } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
import { MDXRemote } from "next-mdx-remote/rsc";
import remarkGfm from "remark-gfm";
import rehypeSlug from "rehype-slug";
import rehypeAutolinkHeadings from "rehype-autolink-headings";
import {
  GUIDE_SECTIONS,
  getAllGuides,
  getGuide,
  getGuidesBySection,
  getAdjacentGuides,
  guideHref,
  resolveCommands,
  type GuideSection,
} from "@evnx/docs-content";
import { CommandRef, mdxComponents } from "@evnx/mdx";
import { HOSTS } from "@evnx/config";
import { rehypeGuideHrefs } from "@/lib/rehype-guide-hrefs";
import { DocsShell } from "@/components/docs-shell";

/**
 * The shared components, with `CommandRef` told how this app spells a guide
 * URL. The guides' own links are rewritten by `rehypeGuideHrefs` (D-175);
 * `CommandRef` builds its href in code, so it takes the same mapping as a prop.
 */
const docsComponents = {
  ...mdxComponents,
  CommandRef: (props: React.ComponentProps<typeof CommandRef>) => (
    <CommandRef {...props} resolveHref={guideHref} />
  ),
};

/**
 * Share-card URL for a page: a PNG prebuilt at build time. See
 * app/og/[...slug]/route.tsx for why it is a route and how it is named.
 */
const ogImage = (slug: string) => `${HOSTS.docs}/og/${slug}.png`;

const DIFFICULTY: Record<string, string> = {
  beginner: "text-success border-success/30 bg-success/5",
  intermediate: "text-warning border-warning/30 bg-warning/5",
  advanced: "text-danger border-danger/30 bg-danger/5",
};

type Props = { params: Promise<{ slug: string[] }> };

/** A one-segment slug naming a real section, e.g. `["commands"]`. */
function sectionFor(slug: string[]): GuideSection | null {
  if (slug.length !== 1) return null;
  return GUIDE_SECTIONS.find((s) => s.key === slug[0])?.key ?? null;
}

// Static export: only the pages generateStaticParams lists exist. Anything
// else is the 404 page, never a render.
export const dynamicParams = false;

export async function generateStaticParams() {
  return [
    ...GUIDE_SECTIONS.map((s) => ({ slug: [s.key] })),
    ...getAllGuides().map((g) => ({ slug: g.slug.split("/") })),
  ];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const section = sectionFor(slug);
  if (section) {
    const meta = GUIDE_SECTIONS.find((s) => s.key === section);
    return {
      title: meta?.label ?? section,
      description: meta?.description,
      alternates: {
        canonical: `${HOSTS.docs}/cli/${section}`,
        // The page's Markdown twin, for agents (LLM-ready docs, D3).
        types: { "text/markdown": `${HOSTS.docs}/cli/${section}.md` },
      },
      openGraph: {
        url: `${HOSTS.docs}/cli/${section}`,
        images: [ogImage(section)],
      },
    };
  }
  const guide = getGuide(slug);
  if (!guide) return {};
  return {
    title: guide.title,
    description: guide.excerpt,
    // ⚠️ Canonical on docs.evnx.dev, not evnx.dev. The 301s from /guides/* say
    // this URL is now authoritative; a canonical pointing back contradicts them.
    alternates: {
      canonical: `${HOSTS.docs}/cli/${guide.slug}`,
      // The page's Markdown twin, for agents (LLM-ready docs, D3). Drafts have none.
      ...(guide.draft ? {} : { types: { "text/markdown": `${HOSTS.docs}/cli/${guide.slug}.md` } }),
    },
    openGraph: {
      url: `${HOSTS.docs}/cli/${guide.slug}`,
      images: [ogImage(guide.slug)],
    },
  };
}

export default async function DocsPage({ params }: Props) {
  const { slug } = await params;
  const bySection = getGuidesBySection();
  const section = sectionFor(slug);

  if (section) {
    const meta = GUIDE_SECTIONS.find((s) => s.key === section);
    const guides = bySection[section] ?? [];
    return (
      <DocsShell currentSection={section}>
      <div className="max-w-3xl">
        <nav aria-label="Breadcrumb" className="font-mono text-xs text-text-muted mb-6">
          <Link href="/cli" className="hover:text-text-primary">CLI</Link>
          <span aria-hidden> / </span>
          <span className="text-text-secondary">{meta?.label}</span>
        </nav>
        <h1 className="font-serif text-4xl font-bold mb-3">{meta?.label}</h1>
        {meta?.description && (
          <p className="text-lg text-text-secondary mb-10">{meta.description}</p>
        )}
        <ul className="space-y-3">
          {guides.map((g) => (
            <li key={g.slug}>
              <Link
                href={`/cli/${g.slug}`}
                className="block p-5 rounded-xl border border-border-muted bg-bg-surface hover:border-brand-500 transition-colors"
              >
                <span className="font-medium block mb-1">{g.title}</span>
                <span className="text-sm text-text-secondary">{g.excerpt}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
      </DocsShell>
    );
  }

  const guide = getGuide(slug);
  if (!guide) notFound();
  const { prev, next } = getAdjacentGuides(guide);
  const commands = resolveCommands(guide.commands);
  const prerequisites = guide.prerequisites ?? [];
  const hasAbout = prerequisites.length > 0 || commands.length > 0;

  /*
   * "Before you start" and "Commands covered" (D-V25, owner 2026-11-20): in the
   * right rail on xl+, so the guide starts under its title and meta line; inside
   * the article below xl. Rendered twice, and the hidden copy is display:none,
   * so a screen reader meets it once.
   *
   * ⚠️ The frontmatter is the one list (D-V26). The guides' own <Prerequisites>
   * blocks repeated it in 59 guides and were removed.
   */
  const about = (
    <>
      {prerequisites.length > 0 && (
        <div className="rounded-lg border border-info/20 bg-info/5 p-4">
          <p className="font-mono text-xs text-info uppercase tracking-widest mb-3">
            Before you start
          </p>
          <ul className="space-y-1.5">
            {prerequisites.map((slug) => {
              const target = getGuide(slug.split("/"));
              return (
                <li key={slug}>
                  <Link
                    href={`/cli/${slug}`}
                    className="text-sm text-brand-400 hover:underline underline-offset-4"
                  >
                    {target?.title ?? slug}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {/* ⚠️ The `commands:` frontmatter is generated from the page's own
          `evnx …` invocations and checked in CI, so it is the one list on the
          page that cannot drift from what the guide demonstrates.

          ⓘ Resolved against the binary's command tree rather than printed
          verbatim: an entry naming a command that no longer exists is dropped
          rather than rendered. */}
      {commands.length > 0 && (
        <div>
          <p className="font-mono text-xs text-text-muted uppercase tracking-widest mb-3">
            Commands covered
          </p>
          <ul className="flex flex-wrap gap-2">
            {commands.map((c) => {
              const label = `evnx ${c.path}`;
              return (
                <li key={c.path}>
                  {c.href ? (
                    <Link
                      href={c.href}
                      title={c.about ?? undefined}
                      className="inline-block font-mono text-xs px-2 py-1 rounded border border-border-muted text-brand-400 hover:border-brand-400 transition-colors"
                    >
                      {label}
                    </Link>
                  ) : (
                    /* A command can ship before its guide. Naming it without a
                       link is honest; inventing a destination is not. */
                    <span
                      title={c.about ?? undefined}
                      className="inline-block font-mono text-xs px-2 py-1 rounded border border-border-muted text-text-muted"
                    >
                      {label}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </>
  );

  return (
    <DocsShell
      currentSlug={guide.slug}
      currentSection={guide.section}
      toc
      rail={hasAbout ? about : undefined}
    >
    <article className="max-w-3xl">
      <nav aria-label="Breadcrumb" className="font-mono text-xs text-text-muted mb-4">
        <Link href="/cli" className="hover:text-text-primary">CLI</Link>
        <span aria-hidden> / </span>
        <Link href={`/cli/${guide.section}`} className="hover:text-text-primary">
          {GUIDE_SECTIONS.find((s) => s.key === guide.section)?.label}
        </Link>
      </nav>

      <h1 className="font-serif text-4xl font-bold mb-3">{guide.title}</h1>
      {guide.excerpt && (
        <p className="text-lg text-text-secondary mb-4 leading-relaxed">{guide.excerpt}</p>
      )}

      {/* ⚠️ The frontmatter was already there and nothing rendered it. A guide
          that does not say how long it takes, what it assumes, or which
          version it was checked against is a guide a reader has to finish
          before knowing whether it was for them. */}
      <div className="flex flex-wrap items-center gap-3 mb-8 pb-6 border-b border-border-muted">
        <span
          className={`font-mono text-xs px-2 py-1 rounded border ${DIFFICULTY[guide.difficulty] ?? DIFFICULTY.beginner}`}
        >
          {guide.difficulty}
        </span>
        {guide.timeToComplete && (
          <span className="font-mono text-xs text-text-muted">⏱ {guide.timeToComplete}</span>
        )}
        {guide.evnxVersion && (
          <span className="font-mono text-xs text-text-muted">
            evnx v{guide.evnxVersion}+
          </span>
        )}
        {guide.updatedAt && (
          <span className="font-mono text-xs text-text-muted">
            updated {guide.updatedAt}
          </span>
        )}
      </div>

      {/* Below xl the rail is hidden, so its two blocks sit here instead. */}
      {hasAbout && <div className="xl:hidden space-y-6 mb-8">{about}</div>}

      {/* id read by DocsToc to find the guide's headings */}
      <div id="guide-content" className="prose-evnx">
        <MDXRemote
          source={guide.content}
          components={docsComponents}
          options={{
            mdxOptions: {
              remarkPlugins: [remarkGfm],
              rehypePlugins: [
                rehypeGuideHrefs,
                rehypeSlug,
                [rehypeAutolinkHeadings, { behavior: "wrap" }],
              ],
            },
          }}
        />
      </div>

      <nav
        aria-label="Adjacent guides"
        className="mt-16 pt-8 border-t border-border-muted flex justify-between gap-4 text-sm"
      >
        {prev ? (
          <Link href={`/cli/${prev.slug}`} className="text-brand-400 hover:underline underline-offset-4">
            ← {prev.title}
          </Link>
        ) : (
          <span />
        )}
        {next && (
          <Link
            href={`/cli/${next.slug}`}
            className="text-brand-400 hover:underline underline-offset-4 text-right"
          >
            {next.title} →
          </Link>
        )}
      </nav>
    </article>
    </DocsShell>
  );
}
