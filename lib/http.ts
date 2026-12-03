import { ApiError } from "@/lib/errors";

export function json(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}

export function fail(error: unknown) {
  if (error instanceof ApiError) return json({ error: error.message }, error.status);
  console.error(error);
  return json({ error: "Something went wrong." }, 500);
}
