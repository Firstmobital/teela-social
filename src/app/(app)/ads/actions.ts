"use server";

import { requireMember } from "@/lib/auth";
import { db } from "@/lib/db/sql";

/** Owner: refresh the ads read now (fires ig-ads from the database, returns immediately). */
export async function refreshAdsNow(): Promise<{ ok: boolean; error?: string }> {
  await requireMember("owner");
  const fired = await db()`
    select net.http_post(
      url := 'https://rojobzfyoxxdnbwkdchq.supabase.co/functions/v1/ig-ads',
      headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || s.decrypted_secret),
      body := '{}'::jsonb, timeout_milliseconds := 150000) as id
    from vault.decrypted_secrets s where s.name = 'social_ig_sync_key'`;
  if (!fired.length) return { ok: false, error: "the vault key for the sync isn't set (see readme)" };
  return { ok: true };
}
