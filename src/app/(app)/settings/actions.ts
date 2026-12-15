"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { requireMember } from "@/lib/auth";
import { db } from "@/lib/db/sql";
import { hashPassword, passwordOk, PASSWORD_RULE, verifyPassword } from "@/lib/password";
import { startSession } from "@/lib/session";

type R = { ok: true; message?: string } | { ok: false; error: string };
const Role = z.enum(["owner", "editor", "viewer"]);
const Email = z.string().trim().toLowerCase().email();
const done = (message?: string): R => { revalidatePath("/settings"); return { ok: true, message }; };

// ---- members ---------------------------------------------------------------
export async function addMember(email: string, role: string, password: string): Promise<R> {
  const me = await requireMember("owner");
  const e = Email.safeParse(email), r = Role.safeParse(role);
  if (!e.success || !r.success) return { ok: false, error: "needs a valid email and role" };
  if (!passwordOk(password)) return { ok: false, error: `password: ${PASSWORD_RULE}` };
  const hash = await hashPassword(password);
  const rows = await db()`
    insert into social.members (email, role, invited_by, password_hash) values (${e.data}, ${r.data}, ${me.userId}, ${hash})
    on conflict (email) do nothing returning email`;
  if (!rows.length) return { ok: false, error: "already a member" };
  return done(`added. they sign in at /login with ${e.data} and the password you set; ask them to change it.`);
}

/** Owner sets a new password for someone else (ends their sessions). */
export async function resetPassword(email: string, password: string): Promise<R> {
  const me = await requireMember("owner");
  const e = Email.safeParse(email);
  if (!e.success) return { ok: false, error: "invalid" };
  if (e.data === me.email) return { ok: false, error: "use “change my password” for your own" };
  if (!passwordOk(password)) return { ok: false, error: `password: ${PASSWORD_RULE}` };
  const rows = await db()`update social.members set password_hash = ${await hashPassword(password)} where email = ${e.data} returning email`;
  if (!rows.length) return { ok: false, error: "no such member" };
  return done("password reset. their other sessions are signed out.");
}

/** Any signed-in member changes their own password (keeps this session, ends the others). */
export async function changeMyPassword(current: string, next: string): Promise<R> {
  const me = await requireMember("viewer");
  if (!passwordOk(next)) return { ok: false, error: `new password: ${PASSWORD_RULE}` };
  const [row] = await db()<{ password_hash: string | null }[]>`select password_hash from social.members where id = ${me.userId}`;
  if (!(await verifyPassword(current, row?.password_hash ?? null))) return { ok: false, error: "current password is wrong" };
  const hash = await hashPassword(next);
  await db()`update social.members set password_hash = ${hash} where id = ${me.userId}`;
  await startSession(me.userId, hash);
  return { ok: true, message: "password changed. other devices are signed out." };
}

async function ownersExcept(email: string) {
  const [{ n }] = await db()<{ n: number }[]>`select count(*)::int as n from social.members where role = 'owner' and email <> ${email}`;
  return n;
}

export async function setRole(email: string, role: string): Promise<R> {
  await requireMember("owner");
  const e = Email.safeParse(email), r = Role.safeParse(role);
  if (!e.success || !r.success) return { ok: false, error: "invalid" };
  if (r.data !== "owner" && (await ownersExcept(e.data)) === 0) return { ok: false, error: "there has to be at least one owner" };
  await db()`update social.members set role = ${r.data} where email = ${e.data}`;
  return done();
}

export async function removeMember(email: string): Promise<R> {
  const me = await requireMember("owner");
  const e = Email.safeParse(email);
  if (!e.success) return { ok: false, error: "invalid" };
  if (e.data === me.email) return { ok: false, error: "you can't remove yourself" };
  if ((await ownersExcept(e.data)) === 0) return { ok: false, error: "there has to be at least one owner" };
  await db()`delete from social.members where email = ${e.data}`;
  return done("removed. their current session ends at its next page load.");
}

// ---- key dates ---------------------------------------------------------------
export async function addKeyDate(date: string, label: string): Promise<R> {
  await requireMember("owner");
  const d = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).safeParse(date);
  const l = z.string().trim().min(1).max(120).safeParse(label);
  if (!d.success || !l.success) return { ok: false, error: "needs a date and a label" };
  await db()`insert into social.key_dates (date, label) values (${d.data}, ${l.data}) on conflict (date, label) do nothing`;
  return done();
}

export async function removeKeyDate(id: string): Promise<R> {
  await requireMember("owner");
  if (!z.string().uuid().safeParse(id).success) return { ok: false, error: "invalid" };
  await db()`delete from social.key_dates where id = ${id}`;
  return done();
}

// ---- channels ----------------------------------------------------------------
const Chan = z.object({
  label: z.string().trim().min(1).max(40),
  ig_username: z.string().trim().toLowerCase().transform((s) => s.replace(/^@/, "")).pipe(z.string().regex(/^[a-z0-9._]{1,30}$/)).nullable(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
});

export async function saveChannel(id: string, input: z.input<typeof Chan>): Promise<R> {
  await requireMember("owner");
  const c = Chan.safeParse({ ...input, ig_username: input.ig_username || null });
  if (!c.success) return { ok: false, error: "check the label, instagram username and colour" };
  try {
    await db()`update social.channels set label = ${c.data.label}, ig_username = ${c.data.ig_username}, color = ${c.data.color} where id = ${id}`;
  } catch (e) {
    if (String(e).includes("channels_ig_username_key")) return { ok: false, error: "another channel already uses that username" };
    throw e;
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function addChannel(id: string, input: z.input<typeof Chan>): Promise<R> {
  await requireMember("owner");
  const k = z.string().regex(/^[a-z0-9-]{2,30}$/).safeParse(id);
  const c = Chan.safeParse({ ...input, ig_username: input.ig_username || null });
  if (!k.success) return { ok: false, error: "id: lowercase letters, numbers, dashes" };
  if (!c.success) return { ok: false, error: "check the label, instagram username and colour" };
  try {
    await db()`
      insert into social.channels (id, label, ig_username, color, sort)
      values (${k.data}, ${c.data.label}, ${c.data.ig_username}, ${c.data.color}, (select coalesce(max(sort), 0) + 1 from social.channels))`;
  } catch (e) {
    const s = String(e);
    if (s.includes("channels_pkey")) return { ok: false, error: "that id is taken" };
    if (s.includes("channels_ig_username_key")) return { ok: false, error: "another channel already uses that username" };
    throw e;
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function deleteChannel(id: string): Promise<R> {
  await requireMember("owner");
  const [{ n }] = await db()<{ n: number }[]>`select count(*)::int as n from social.plan_items where channel = ${id}`;
  if (n > 0) return { ok: false, error: `${n} planned item${n === 1 ? "" : "s"} still use this channel. move or delete them first.` };
  await db()`delete from social.channels where id = ${id}`;
  revalidatePath("/", "layout");
  return { ok: true };
}

// ---- sync --------------------------------------------------------------------
/**
 * Prefer firing ig-sync from inside Postgres with pg_net (same call and Vault key as the cron job):
 * it returns immediately and the sync writes sync_log when done. Fall back to calling the
 * function directly with the service role key if the Vault secret isn't set.
 */
export async function runSyncNow(): Promise<R> {
  await requireMember("owner");
  const fired = await db()<{ id: number }[]>`
    select net.http_post(
      url     := 'https://rojobzfyoxxdnbwkdchq.supabase.co/functions/v1/ig-sync',
      headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || s.decrypted_secret),
      body    := '{}'::jsonb,
      timeout_milliseconds := 150000
    ) as id
    from vault.decrypted_secrets s where s.name = 'social_ig_sync_key'`;
  if (fired.length) return done("sync started. it takes a minute or two: refresh to see the result below.");

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return { ok: false, error: "no vault key and no SUPABASE_SERVICE_ROLE_KEY: can't call ig-sync" };
  try {
    const res = await fetch(`${url}/functions/v1/ig-sync`, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: "{}",
      signal: AbortSignal.timeout(280_000),
    });
    const j = (await res.json().catch(() => null)) as { ok?: boolean; synced?: string[]; errors?: string[]; error?: string } | null;
    revalidatePath("/", "layout");
    if (!res.ok || !j?.ok) return { ok: false, error: j?.error ?? j?.errors?.join(" | ") ?? `ig-sync returned ${res.status}` };
    return { ok: true, message: `synced: ${j.synced?.join(", ")}` };
  } catch {
    return { ok: false, error: "ig-sync didn't answer in time. it may still finish: refresh in a minute." };
  }
}
