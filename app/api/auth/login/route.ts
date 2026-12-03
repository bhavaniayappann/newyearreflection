import { normalizeEmail, normalizePassword, setSession, verifyPassword } from "@/lib/auth";
import { findAccountByEmail } from "@/lib/db";
import { ApiError } from "@/lib/errors";
import { fail, json } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as { email?: unknown; password?: unknown } | null;
    const email = normalizeEmail(body?.email);
    const password = normalizePassword(body?.password);
    const account = await findAccountByEmail(email);
    if (!account || !(await verifyPassword(password, account.passwordHash))) {
      throw new ApiError(401, "That email and password do not match.");
    }
    await setSession(account.id);
    return json({ email: account.email });
  } catch (error) {
    return fail(error);
  }
}
