import { hashPassword, normalizeEmail, normalizePassword, setSession } from "@/lib/auth";
import { createAccount, findAccountByEmail } from "@/lib/db";
import { ApiError } from "@/lib/errors";
import { fail, json } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as { email?: unknown; password?: unknown } | null;
    const email = normalizeEmail(body?.email);
    const password = normalizePassword(body?.password);
    const existing = await findAccountByEmail(email);
    if (existing) throw new ApiError(409, "That email already has an account. Log in instead.");
    const account = await createAccount(email, await hashPassword(password));
    await setSession(account.id);
    return json({ email: account.email });
  } catch (error) {
    return fail(error);
  }
}
