import { llmsTxt } from "@/lib/llms";

// Static export: written to out/llms.txt at build time.
export const dynamic = "force-static";

/** The map of the docs for agents (llmstxt.org). Spec D1. */
export function GET() {
  return new Response(llmsTxt(), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
