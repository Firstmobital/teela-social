// TEMPORARY: owner-only timing of the settings queries. Remove after diagnosis.
import { memberOr401 } from "@/lib/auth";
import { db } from "@/lib/db/sql";

export const maxDuration = 60;

const Q: Record<string, () => Promise<unknown>> = {
  members: () => db()`select email, role, last_login_at from social.members`,
  key_dates: () => db()`select id, date::text as date, label from social.key_dates where date >= current_date - 30`,
  settings: () => db()`select weekly_target from social.settings limit 1`,
  sync_log: () => db()`select id, at, ok, message from social.sync_log order by at desc limit 10`,
  channels: () => db()`select id from social.channels`,
  cron: () => db()`select schedule, active from cron.job where jobname = 'ig-sync-every-6h'`,
  vault: () => db()`select exists(select 1 from vault.secrets where name = 'social_ig_sync_key') as ok`,
};

const timed = async (name: string) => {
  const t = Date.now();
  try {
    await Promise.race([Q[name](), new Promise((_, rej) => setTimeout(() => rej(new Error("timeout 8s")), 8000))]);
    return { name, ms: Date.now() - t };
  } catch (e) {
    return { name, ms: Date.now() - t, error: String((e as Error).message).slice(0, 200) };
  }
};

export async function GET() {
  const a = await memberOr401("owner");
  if ("error" in a) return a.error;
  const sequential = [];
  for (const n of Object.keys(Q)) sequential.push(await timed(n));
  const parallel = await Promise.all(Object.keys(Q).map(timed));
  return Response.json({ sequential, parallel });
}
