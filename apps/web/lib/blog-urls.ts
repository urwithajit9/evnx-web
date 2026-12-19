// ⚠️ Kept out of components/ui/tag-link.tsx, which is a 'use client' module:
// a function imported from one is a client reference in a Server Component,
// not something it can call.

/**
 * A tag's page. A path, not `/blog?tag=`: the site is a static export, and a
 * query string never reaches a file. See app/blog/tag/[tag].
 */
export function tagHref(tag: string): string {
  return `/blog/tag/${encodeURIComponent(tag)}`
}
