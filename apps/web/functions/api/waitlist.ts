import { createClient } from "@supabase/supabase-js";
import { json, type Env } from "../../cloudflare/env";

/**
 * POST /api/waitlist. Ported unchanged from app/api/waitlist/route.ts.
 *
 * ⓘ Nothing on the site calls this. components/ui/waitlist-form.tsx inserts
 * into Supabase directly with the anon key. It is kept so that any outside
 * caller of the old Vercel endpoint keeps working; delete it once you are sure
 * there are none.
 *
 * ⚠️ Service role only. The Next route fell back to the anon key "for dev";
 * functions have no dev/prod switch to scope that to, so it is gone.
 */
function getSupabase(env: Env) {
  const url = env.NEXT_PUBLIC_SUPABASE_URL;
  const key = env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Missing Supabase env vars");
  return createClient(url, key);
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  let body: { email?: string; source?: string };

  try {
    body = await request.json();
  } catch {
    return json({ error: "Invalid JSON" }, { status: 400 });
  }

  const email = body.email?.trim().toLowerCase();

  if (!email || !email.includes("@")) {
    return json({ error: "Valid email required" }, { status: 400 });
  }

  try {
    const supabase = getSupabase(env);

    const { error } = await supabase
      .from("waitlist")
      .insert({ email, source: body.source ?? "api" });

    if (error) {
      // Postgres unique violation — already on the list
      if (error.code === "23505") {
        return json({ status: "duplicate" }, { status: 200 });
      }
      console.error("[waitlist function]", error);
      return json({ error: "Database error" }, { status: 500 });
    }

    return json({ status: "ok" }, { status: 201 });
  } catch (err) {
    console.error("[waitlist function] unexpected:", err);
    return json({ error: "Server error" }, { status: 500 });
  }
};

// Block non-POST methods
export const onRequestGet: PagesFunction<Env> = () =>
  json({ error: "Method not allowed" }, { status: 405 });
