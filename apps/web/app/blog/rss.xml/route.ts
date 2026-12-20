import { canonicalUrl } from "@evnx/config";
import { getAllBlogPosts, getCoverImage } from "@/lib/content";
import { SITE_NAME } from "@/lib/config";

// Static export: written to out/blog/rss.xml at build time.
export const dynamic = "force-static";

function imageType(src: string): string {
  if (/\.jpe?g$/i.test(src)) return "image/jpeg";
  if (/\.webp$/i.test(src)) return "image/webp";
  if (/\.svg$/i.test(src)) return "image/svg+xml";
  return "image/png";
}

/** The newest posts. A feed reader needs the recent ones, not the archive. */
const LIMIT = 30;

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/**
 * RSS 2.0 for the blog, generated from the same content as /blog and the
 * sitemap, so a post is in all three or none. Drafts are filtered explicitly,
 * as sitemap.ts does, not by relying on NODE_ENV.
 */
export function GET() {
  const posts = getAllBlogPosts()
    .filter((p) => !p.draft)
    .slice(0, LIMIT);

  const items = posts
    .map((p) => {
      const url = canonicalUrl(`/blog/${p.slug}`);
      const cover = getCoverImage(p);
      return [
        "    <item>",
        `      <title>${esc(p.title)}</title>`,
        `      <link>${url}</link>`,
        `      <guid isPermaLink="true">${url}</guid>`,
        `      <pubDate>${new Date(p.publishedAt).toUTCString()}</pubDate>`,
        `      <description>${esc(p.excerpt)}</description>`,
        ...p.tags.map((t) => `      <category>${esc(t)}</category>`),
        ...(cover
          ? [`      <enclosure url="${canonicalUrl(cover)}" type="${imageType(cover)}" length="0"/>`]
          : []),
        "    </item>",
      ].join("\n");
    })
    .join("\n");

  const lastBuild = posts[0]
    ? new Date(posts[0].updatedAt ?? posts[0].publishedAt).toUTCString()
    : new Date().toUTCString();

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${esc(SITE_NAME)} blog</title>
    <link>${canonicalUrl("/blog")}</link>
    <atom:link href="${canonicalUrl("/blog/rss.xml")}" rel="self" type="application/rss+xml"/>
    <description>Posts about .env files, secrets and the evnx CLI.</description>
    <language>en</language>
    <lastBuildDate>${lastBuild}</lastBuildDate>
${items}
  </channel>
</rss>
`;

  return new Response(xml, {
    headers: { "Content-Type": "application/rss+xml; charset=utf-8" },
  });
}
