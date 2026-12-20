import { GUIDE_SECTIONS, type GuideSection } from "@evnx/docs-content";
import { llmsFullSectionTxt } from "@/lib/llms";

/**
 * /llms-full/<section>.txt — one section in full. The last segment carries
 * `.txt`, as `app/og/[...slug]` carries `.png`, so the export writes a file.
 */
export const dynamic = "force-static";
export const dynamicParams = false;

type Ctx = { params: Promise<{ section: string }> };

export function generateStaticParams() {
  return GUIDE_SECTIONS.map((s) => ({ section: `${s.key}.txt` }));
}

export async function GET(_req: Request, { params }: Ctx) {
  const key = (await params).section.replace(/\.txt$/, "") as GuideSection;
  if (!GUIDE_SECTIONS.some((s) => s.key === key)) return new Response("Not found\n", { status: 404 });
  return new Response(llmsFullSectionTxt(key), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
