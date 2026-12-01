import type { Metadata } from "next";
import Link from "next/link";
import { canonicalUrl } from "@evnx/config";
import { personas } from "@/lib/personas";

const DESCRIPTION = "How evnx fits the way you work: frontend, Python, DevOps, teams, security and AI coding agents.";

export const metadata: Metadata = {
  title: "Who evnx is for",
  description: DESCRIPTION,
  alternates: { canonical: canonicalUrl("/for") },
  openGraph: { url: canonicalUrl("/for") },
};

export default function ForIndexPage() {
  return (
    <div className="container-base section-padding">
      <header className="max-w-3xl mb-16">
        <p className="font-mono text-xs text-brand-500 uppercase tracking-widest mb-3">Who it&apos;s for</p>
        <h1 className="font-serif text-4xl md:text-5xl font-bold leading-tight mb-5">evnx for the way you work</h1>
        <p className="text-lg text-text-secondary leading-relaxed">{DESCRIPTION}</p>
      </header>

      <ul className="grid grid-cols-1 md:grid-cols-2 gap-6 list-none p-0">
        {personas.map((p) => (
          <li key={p.slug}>
            <Link
              href={`/for/${p.slug}`}
              className="block h-full rounded-xl border border-border-muted bg-bg-surface p-6 hover:border-brand-500 transition-colors"
            >
              <h2 className="font-serif text-2xl font-bold mb-2">{p.name}</h2>
              <p className="text-text-secondary leading-relaxed">{p.pitch}</p>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
