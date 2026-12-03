export const CARD_TOKEN_HEADER = "x-card-token";
export const GROUP_TOKEN_HEADER = "x-group-token";

export function isSlug(value: string) {
  return /^[A-Za-z0-9_-]{10,80}$/.test(value);
}

export function isUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value,
  );
}
