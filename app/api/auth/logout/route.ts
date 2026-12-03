import { clearSession } from "@/lib/auth";
import { fail, json } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST() {
  try {
    await clearSession();
    return json({ ok: true });
  } catch (error) {
    return fail(error);
  }
}
