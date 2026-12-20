import { GUIDE_SECTIONS, getGuide, type GuideSection } from "@evnx/docs-content";
import { guideMarkdown, publishedGuides, sectionMarkdown } from "@/lib/llms";

/**
 * The Markdown twin of every docs page. Spec D3.
 *
 * ⚠️ Why `/md/…` and not `/cli/….md`: `app/cli/[...slug]` is a page, and a
 * route handler cannot share its segment. Under `output: "export"` a
 * `rewrites()` rule would be ignored. So the twins are built here, at
 * `out/md/cli/<slug>.md`, and the postbuild step
 * (`scripts/place-md-twins.mjs`) moves them to `out/cli/<slug>.md`, beside the
 * HTML. Same trick as `app/og/[...slug]`, which carries `.png` in its last
 * segment. In `next dev` they answer at `/md/cli/<slug>.md`.
 */
export const dynamic = "force-static";
export const dynamicParams = false;

type Ctx = { params: Promise<{ slug: string[] }> };

const withMd = (parts: string[]) => [...parts.slice(0, -1), `${parts[parts.length - 1]}.md`];

export function generateStaticParams() {
  return [
    ...GUIDE_SECTIONS.map((s) => ({ slug: ["cli", `${s.key}.md`] })),
    ...publishedGuides().map((g) => ({ slug: ["cli", ...withMd(g.slug.split("/"))] })),
  ];
}

export async function GET(_req: Request, { params }: Ctx) {
  const { slug } = await params;
  const parts = [...slug];
  parts[parts.length - 1] = parts[parts.length - 1].replace(/\.md$/, "");
  const [, ...rest] = parts; // drop "cli"

  let body: string | null = null;
  if (rest.length === 1 && GUIDE_SECTIONS.some((s) => s.key === rest[0])) {
    body = sectionMarkdown(rest[0] as GuideSection);
  } else {
    const guide = getGuide(rest);
    if (guide && !guide.draft) body = guideMarkdown(guide);
  }
  if (body === null) return new Response("Not found\n", { status: 404 });

  return new Response(body, {
    headers: { "Content-Type": "text/markdown; charset=utf-8" },
  });
}
