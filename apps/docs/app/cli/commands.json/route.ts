import { commandsJson } from "@/lib/llms";

// Static export: written to out/cli/commands.json at build time. A static
// segment, so it wins over the `[...slug]` pages beside it.
export const dynamic = "force-static";

/** The generated command index, with absolute `.md` guide URLs. Spec D5. */
export function GET() {
  return new Response(commandsJson(), {
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
}
