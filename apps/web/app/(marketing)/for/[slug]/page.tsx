import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { canonicalUrl, docsUrl } from "@evnx/config";
import { CodeFrame } from "@evnx/mdx/code-frame";
import { buttonVariants } from "@/components/ui/button";
import { CommandPill } from "@/components/ui/command-pill";
import { getPersona, personas } from "@/lib/personas";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return personas.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const persona = getPersona(slug);
  if (!persona) return {};
  const url = canonicalUrl(`/for/${persona.slug}`);
  return {
    title: persona.title,
    description: persona.pitch,
    alternates: { canonical: url },
    openGraph: { url, title: persona.title, description: persona.pitch },
  };
}

export default async function PersonaPage({ params }: Props) {
  const { slug } = await params;
  const persona = getPersona(slug);
  if (!persona) notFound();

  return (
    <div className="container-base section-padding">
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs font-mono text-text-muted mb-8">
        <Link href="/for" className="hover:text-text-primary transition-colors">for</Link>
        <span aria-hidden>/</span>
        <span className="text-text-secondary">{persona.slug}</span>
      </nav>

      <header className="max-w-3xl mb-16">
        <h1 className="font-serif text-4xl md:text-5xl font-bold leading-tight mb-5">{persona.title}</h1>
        <p className="text-lg text-text-secondary leading-relaxed">{persona.pitch}</p>
      </header>

      <section aria-labelledby="problems" className="mb-16">
        <h2 id="problems" className="font-serif text-3xl font-bold mb-6">Problems you probably have</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {persona.problems.map((pr) => (
            <article key={pr.title} className="rounded-xl border border-border-muted bg-bg-surface p-6">
              <h3 className="font-serif text-xl font-bold mb-2">{pr.title}</h3>
              <p className="text-text-secondary leading-relaxed">{pr.body}</p>
            </article>
          ))}
        </div>
      </section>

      <section aria-labelledby="commands" className="mb-16 max-w-3xl">
        <h2 id="commands" className="font-serif text-3xl font-bold mb-6">What to run</h2>
        <ul className="list-none p-0 space-y-6">
          {persona.commands.map((c) => (
            <li key={c.cmd}>
              <CodeFrame label="Command" copyText={c.cmd} copyLabel={c.cmd} ariaLabel={c.cmd}>
                <pre className="p-4 m-0 font-mono text-sm text-terminal-text leading-relaxed">
                  <span className="text-terminal-prompt select-none" aria-hidden>$ </span>
                  {c.cmd}
                </pre>
              </CodeFrame>
              <p className="mt-2 text-text-secondary">
                {c.note}{" "}
                <CommandPill href={docsUrl(c.guide)}>{c.guide.replace("commands/", "evnx ")}</CommandPill>
              </p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="docs">
        <h2 id="docs" className="font-serif text-3xl font-bold mb-6">Read next</h2>
        <div className="flex flex-wrap gap-3">
          {persona.docs.map((d) => (
            <Link key={d.slug} href={docsUrl(d.slug)} className={buttonVariants({ variant: "outline", size: "sm" })}>
              {d.label}
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
