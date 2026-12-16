import { createHash, timingSafeEqual } from "node:crypto";

const sha = (s: string) => createHash("sha256").update(s).digest();

/**
 * Authorize another of our systems (Adrify) by `Authorization: Bearer <ADRIFY_API_KEY>`.
 *
 * Fail-CLOSED: no key configured, or one shorter than 32 characters, denies
 * everyone. Compared in constant time (hashing first makes the lengths equal).
 */
export function externalAuthorized(
  authorization: string | null,
  key: string | undefined = process.env.ADRIFY_API_KEY
): boolean {
  if (!key || key.length < 32 || !authorization) return false;
  return timingSafeEqual(sha(authorization), sha(`Bearer ${key}`));
}