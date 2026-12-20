import { llmsFullTxt } from "@/lib/llms";

// Static export: written to out/llms-full.txt at build time.
export const dynamic = "force-static";

/** Every published guide in one file, sidebar order. Spec D2. */
export function GET() {
  return new Response(llmsFullTxt(), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
