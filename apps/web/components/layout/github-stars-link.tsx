"use client";

import { useEffect, useState } from "react";
import { Github, Star } from "lucide-react";

/**
 * The footer's GitHub link, with the live star count fetched in the browser.
 *
 * ⚠️ This used to be a server fetch with `next: { revalidate: 3600 }` inside
 * the ROOT layout's footer. One cached fetch in the root layout makes every
 * page in the app ISR. Each blog post and guide then re-rendered (MDX and
 * Shiki) about once an hour per visit, and that is what used up the Vercel
 * Hobby CPU allowance. The site is a static export now; a number that changes
 * a few times a month is not worth a server.
 *
 * Unauthenticated GitHub API: 60 requests/hour per visitor IP, so the result
 * is cached in sessionStorage. One call per visitor per tab, not per page.
 * Any failure renders the plain link, exactly as a null count did before.
 */
const REPO_API = "https://api.github.com/repos/urwithajit9/evnx";
const CACHE_KEY = "evnx:github-stars";

function formatStars(n: number): string {
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`;
  return String(n);
}

function readCache(): number | null {
  try {
    const raw = sessionStorage.getItem(CACHE_KEY);
    return raw === null ? null : Number(raw);
  } catch {
    return null; // Storage can throw (privacy modes, sandboxed frames).
  }
}

/** Cached count, else one API call. Never throws; null means "show no count". */
async function loadStars(signal: AbortSignal): Promise<number | null> {
  const cached = readCache();
  if (cached !== null && Number.isFinite(cached)) return cached;
  try {
    const res = await fetch(REPO_API, {
      headers: { Accept: "application/vnd.github+json" },
      signal,
    });
    if (!res.ok) return null;
    const n = (await res.json())?.stargazers_count;
    if (typeof n !== "number") return null;
    try {
      sessionStorage.setItem(CACHE_KEY, String(n));
    } catch {
      /* best-effort */
    }
    return n;
  } catch {
    return null; // offline, rate-limited or aborted: show the plain link
  }
}

export function GitHubStarsLink({ href }: { href: string }) {
  const [stars, setStars] = useState<number | null>(null);

  useEffect(() => {
    const ctrl = new AbortController();
    loadStars(ctrl.signal).then((n) => {
      if (n !== null) setStars(n);
    });
    return () => ctrl.abort();
  }, []);

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="flex items-center gap-2 text-text-muted hover:text-text-primary transition-colors group"
      aria-label={
        stars !== null
          ? `evnx on GitHub, ${formatStars(stars)} stars (opens in a new tab)`
          : "evnx on GitHub (opens in a new tab)"
      }
    >
      <Github className="w-4 h-4" aria-hidden />
      {stars !== null && (
        <span aria-hidden className="flex items-center gap-1 font-mono text-xs">
          <Star className="w-3 h-3 fill-current text-warning group-hover:text-warning" />
          {formatStars(stars)}
        </span>
      )}
    </a>
  );
}
