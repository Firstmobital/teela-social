"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { requireMember } from "@/lib/auth";
import { db } from "@/lib/db/sql";

export async function setWeeklyTarget(value: number) {
  await requireMember("owner");
  const v = z.number().int().min(1).max(50).safeParse(value);
  if (!v.success) return { error: "pick a number from 1 to 50" };
  await db()`update social.settings set weekly_target = ${v.data}`;
  revalidatePath("/");
  return { ok: true };
}

/** Owner: write this week's stranger review now (fires ig-review from the database, returns immediately). */
export async function runReviewNow() {
  await requireMember("owner");
  const fired = await db()`
    select net.http_post(
      url := 'https://rojobzfyoxxdnbwkdchq.supabase.co/functions/v1/ig-review',
      headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || s.decrypted_secret),
      body := '{}'::jsonb, timeout_milliseconds := 150000) as id
    from vault.decrypted_secrets s where s.name = 'social_ig_sync_key'`;
  if (!fired.length) return { error: "the vault key for the sync isn't set (see readme)" };
  return { ok: true };
}
