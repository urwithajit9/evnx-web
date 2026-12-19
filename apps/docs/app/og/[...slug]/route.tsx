import {
  GUIDE_SECTIONS,
  getAllGuides,
  getGuide,
} from "@evnx/docs-content";
import { ogCard } from "@/lib/og-card";

/**
 * Per-page share cards, rendered ONCE, at build time, to /og/<slug>.png.
 *
 * ⚠️ It used to be /api/og?title=…&kicker=…, rendered by satori + resvg on
 * every request. That is CPU-heavy, and every crawler or link preview with a
 * new title meant a fresh render. A static export has no server anyway.
 *
 * ⚠️ A route handler rather than Next's `opengraph-image.tsx` convention,
 * because that convention is illegal inside a catch-all segment: Next refuses
 * with "Catch-all must be the last part of the URL", and every guide lives
 * under `/cli/[...slug]`. So the last segment carries the `.png` itself, and
 * the export writes each card as a real file.
 *
 * Per-page rather than one static image: 57 guides sharing a single card
 * means every link anyone posts looks identical.
 */
export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  const slugs = [
    ...GUIDE_SECTIONS.map((s) => s.key),
    ...getAllGuides().map((g) => g.slug),
  ];
  return slugs.map((slug) => {
    const parts = slug.split("/");
    parts[parts.length - 1] += ".png";
    return { slug: parts };
  });
}

type Ctx = { params: Promise<{ slug: string[] }> };

export async function GET(_req: Request, { params }: Ctx) {
  const { slug } = await params;
  const parts = [...slug];
  parts[parts.length - 1] = parts[parts.length - 1].replace(/\.png$/, "");

  // Same title and kicker the page's metadata used to put in the query string.
  if (parts.length === 1) {
    const section = GUIDE_SECTIONS.find((s) => s.key === parts[0]);
    if (section) return ogCard(section.label, "Documentation");
  }
  const guide = getGuide(parts);
  if (!guide) return new Response("Not found", { status: 404 });
  return ogCard(
    guide.title,
    GUIDE_SECTIONS.find((s) => s.key === guide.section)?.label ?? "Docs",
  );
}
