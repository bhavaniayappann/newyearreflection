import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { ApiError } from "@/lib/errors";

export type Backend =
  | { kind: "local" }
  | { kind: "supabase"; client: SupabaseClient };

export function backend(): Backend {
  const url = process.env.SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url && !key) {
    if (process.env.VERCEL) {
      throw new ApiError(
        500,
        "Add SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY before deploying.",
      );
    }
    return { kind: "local" };
  }
  if (!url || !key) {
    throw new ApiError(
      500,
      "SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must both be set.",
    );
  }
  return {
    kind: "supabase",
    client: createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    }),
  };
}
