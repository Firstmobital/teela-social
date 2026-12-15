"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { requireMember } from "@/lib/auth";
import { db } from "@/lib/db/sql";
import { CATEGORIES } from "@/lib/categories";

type R = { ok: true; message?: string } | { ok: false; error: string };
const Cat = z.enum(CATEGORIES);
const Tag = z.string().trim().toLowerCase().transform((s) => s.replace(/^#/, "")).pipe(z.string().regex(/^[\p{L}\p{N}_]{1,60}$/u));
const User = z.string().trim().toLowerCase().transform((s) => s.replace(/^@/, "").replace(/^https?:\/\/(www\.)?instagram\.com\//, "").replace(/\/.*$/, ""))
  .pipe(z.string().regex(/^[a-z0-9._]{1,30}$/));
const MAX_TAGS = 25;

export async function addTag(raw: string, category = "hospitality"): Promise<R> {
  await requireMember("editor");
  const t = Tag.safeParse(raw), c = Cat.safeParse(category);
  if (!t.success || !c.success) return { ok: false, error: "letters, numbers and _ only" };
  const [{ n }] = await db()<{ n: number }[]>`select count(*)::int as n from social.tracked_tags`;
  if (n >= MAX_TAGS) return { ok: false, error: `instagram allows ~30 hashtag lookups a week, so tracking is capped at ${MAX_TAGS}. remove one first.` };
  await db()`insert into social.tracked_tags (tag, category) values (${t.data}, ${c.data}) on conflict (tag) do update set category = excluded.category`;
  revalidatePath("/trends");
  return { ok: true, message: "added. its top posts arrive with the next morning refresh." };
}

export async function removeTag(id: string): Promise<R> {
  await requireMember("editor");
  if (!z.string().uuid().safeParse(id).success) return { ok: false, error: "invalid" };
  await db()`delete from social.tracked_tags where id = ${id}`;
  revalidatePath("/trends");
  return { ok: true };
}

export async function addWatch(raw: string, category = "hospitality"): Promise<R> {
  await requireMember("editor");
  const u = User.safeParse(raw), c = Cat.safeParse(category);
  if (!u.success || !c.success) return { ok: false, error: "use the instagram username, like tajhotels" };
  await db()`insert into social.watch_accounts (username, category) values (${u.data}, ${c.data}) on conflict (username) do update set category = excluded.category`;
  revalidatePath("/trends");
  return { ok: true, message: "added. its posts arrive with the next refresh (business/creator accounts only)." };
}

export async function removeWatch(username: string): Promise<R> {
  await requireMember("editor");
  await db()`delete from social.watch_accounts where username = ${username}`;
  revalidatePath("/trends");
  return { ok: true };
}

/** Owner: run the morning refresh now (fires ig-trends from the database, returns immediately). */
export async function refreshTrendsNow(): Promise<R> {
  await requireMember("owner");
  const fired = await db()`
    select net.http_post(
      url := 'https://rojobzfyoxxdnbwkdchq.supabase.co/functions/v1/ig-trends',
      headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || s.decrypted_secret),
      body := '{}'::jsonb, timeout_milliseconds := 150000) as id
    from vault.decrypted_secrets s where s.name = 'social_ig_sync_key'`;
  if (!fired.length) return { ok: false, error: "the vault key for the sync isn't set (see readme)" };
  return { ok: true, message: "refreshing. takes about a minute: reload the page after." };
}
