import "server-only";
import { db } from "../db/sql";

export const LIMIT_PER_HOUR = Number(process.env.AI_RATE_LIMIT_PER_HOUR ?? 30) || 30;

/** Counts this user's ai_runs in the last hour (every call is logged there). */
export async function checkRate(userId: string) {
  const rows = await db()<{ n: number; oldest: Date | null }[]>`
    select count(*)::int as n, min(created_at) as oldest from social.ai_runs
    where created_by = ${userId} and created_at > now() - interval '1 hour'`;
  const { n, oldest } = rows[0];
  const retryAfter = oldest ? Math.max(1, Math.ceil((oldest.getTime() + 3600e3 - Date.now()) / 1000)) : 60;
  return { ok: n < LIMIT_PER_HOUR, used: n, limit: LIMIT_PER_HOUR, retryAfter };
}
