import { getBlogPost } from "@/lib/content";
import { postMarkdown, publishedPosts } from "@/lib/llms";

/**
 * The Markdown twin of every published post. Spec D3.
 *
 * ⚠️ Built at `out/md/blog/<slug>.md` because `app/blog/[slug]` is a page and
 * a route handler cannot share its segment; `rewrites()` does nothing under
 * `output: "export"`. The postbuild step (`scripts/place-md-twins.mjs`) moves
 * each file to `out/blog/<slug>.md`, beside the HTML. In `next dev` they
 * answer at `/md/blog/<slug>.md`.
 */
export const dynamic = "force-static";
export const dynamicParams = false;

type Ctx = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return publishedPosts().map((p) => ({ slug: `${p.slug}.md` }));
}

export async function GET(_req: Request, { params }: Ctx) {
  const slug = (await params).slug.replace(/\.md$/, "");
  const post = getBlogPost(slug);
  if (!post || post.draft) return new Response("Not found\n", { status: 404 });
  return new Response(postMarkdown(post), {
    headers: { "Content-Type": "text/markdown; charset=utf-8" },
  });
}
