"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { requireMember } from "@/lib/auth";
import { db } from "@/lib/db/sql";
import { FORMATS, PILLARS, STAGES } from "@/lib/db/types";

type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string };

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable();
const text = (max: number) => z.string().max(max).nullable();
const Shot = z.object({ text: z.string().max(500), done: z.boolean() });
// reference link (an instagram post/reel you liked): http(s) only
const Link = z.string().trim().max(500).refine((v) => v === "" || /^https?:\/\/\S+$/i.test(v), "links must start with https://");
// the instagram account a reference came from ("inspired by"): username, @username or a profile link
const Author = z.string().trim().toLowerCase()
  .transform((v) => v.replace(/^https?:\/\/(www\.)?instagram\.com\//, "").replace(/[/?].*$/, "").replace(/^@/, ""))
  .refine((v) => v === "" || /^[a-z0-9._]{1,30}$/.test(v), "use the instagram username, like tajhotels");

/** Make sure an account we're inspired by is on the trends watch list. */
async function watchAuthor(author: string | undefined | null) {
  if (author) await db()`insert into social.watch_accounts (username, category) values (${author}, 'hospitality') on conflict (username) do nothing`;
}

const Patch = z
  .object({
    title: z.string().trim().min(1).max(200),
    channel: z.string().min(1).max(40),
    format: z.enum(FORMATS as [string, ...string[]]).nullable(),
    pillar: z.enum(PILLARS as [string, ...string[]]).nullable(),
    stage: z.enum(STAGES as [string, ...string[]]),
    post_date: day,
    film_date: day,
    notes: text(20000),
    research: text(50000),
    brief: z.object({ goal: z.string().max(2000).optional(), audience: z.string().max(2000).optional(), notes: z.string().max(5000).optional(), link: Link.optional(), author: Author.optional() }),
    hooks: z.array(z.string().max(500)).max(50),
    hook: text(1000),
    script: text(20000),
    caption: text(5000),
    shots: z.array(Shot).max(100),
  })
  .partial()
  .strict();
export type PlanPatch = z.infer<typeof Patch>;

const JSON_COLS = new Set(["brief", "shots"]);

function friendly(e: unknown) {
  const msg = String((e as Error)?.message ?? e);
  if (msg.includes("plan_items_channel_fkey")) return "that channel doesn't exist";
  if (msg.includes("plan_items_media_id_key")) return "that post is already linked to another item";
  return "couldn't save — try again";
}

export async function updateItem(id: string, patch: PlanPatch): Promise<Result<{ updated_at: string }>> {
  await requireMember("editor");
  const parsed = Patch.safeParse(patch);
  if (!z.string().uuid().safeParse(id).success || !parsed.success)
    return { ok: false, error: parsed.success ? "invalid item" : ["links must start with https://", "use the instagram username, like tajhotels"].includes(parsed.error.issues[0]?.message ?? "") ? parsed.error.issues[0].message : "invalid change" };
  const sql = db();
  const p = parsed.data as Record<string, unknown>;
  const keys = Object.keys(p);
  if (!keys.length) return { ok: false, error: "nothing to save" };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const values: Record<string, any> = Object.fromEntries(
    keys.map((k) => [k, JSON_COLS.has(k) ? sql.json(p[k] as never) : k === "hooks" ? sql.array(p[k] as string[]) : p[k]]),
  );
  try {
    const rows = await sql<{ updated_at: Date }[]>`
      update social.plan_items set ${sql(values, keys)} where id = ${id} returning updated_at`;
    if (!rows.length) return { ok: false, error: "item not found" };
    await watchAuthor((parsed.data.brief as { author?: string } | undefined)?.author);
    // no revalidatePath here: this runs on every autosave. Callers that change
    // structure (stage, dates) call router.refresh() themselves.
    return { ok: true, updated_at: rows[0].updated_at.toISOString() };
  } catch (e) {
    return { ok: false, error: friendly(e) };
  }
}

const New = z.object({
  title: z.string().trim().min(1).max(200),
  channel: z.string().min(1).max(40),
  format: z.enum(FORMATS as [string, ...string[]]).nullable().optional(),
  pillar: z.enum(PILLARS as [string, ...string[]]).nullable().optional(),
  stage: z.enum(STAGES as [string, ...string[]]).optional(),
  post_date: day.optional(),
  link: Link.optional(),
  author: Author.optional(),
  notes: z.string().max(20000).nullable().optional(),
});

export async function createItem(input: z.infer<typeof New>): Promise<Result<{ id: string }>> {
  const v = await requireMember("editor");
  const parsed = New.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues.find((i) => i.path[0] === "link" || i.path[0] === "author");
    return { ok: false, error: issue ? issue.message : "needs a title and a channel" };
  }
  const d = parsed.data;
  const brief = db().json({ ...(d.link ? { link: d.link } : {}), ...(d.author ? { author: d.author } : {}) });
  try {
    const rows = await db()<{ id: string }[]>`
      insert into social.plan_items (title, channel, format, pillar, stage, post_date, notes, brief, created_by)
      values (${d.title}, ${d.channel}, ${d.format ?? null}, ${d.pillar ?? null}, ${d.stage ?? "idea"}, ${d.post_date ?? null}, ${d.notes ?? null}, ${brief}, ${v.userId})
      returning id`;
    await watchAuthor(d.author);
    revalidatePath("/", "layout");
    return { ok: true, id: rows[0].id };
  } catch (e) {
    return { ok: false, error: friendly(e) };
  }
}

export async function deleteItem(id: string): Promise<Result> {
  await requireMember("editor");
  if (!z.string().uuid().safeParse(id).success) return { ok: false, error: "invalid item" };
  await db()`delete from social.plan_items where id = ${id}`;
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Link a planned item to its live post: sets media_id and stage = posted. */
export async function linkMedia(itemId: string, mediaId: string): Promise<Result> {
  await requireMember("editor");
  if (!z.string().uuid().safeParse(itemId).success || !/^\d+$/.test(mediaId)) return { ok: false, error: "invalid link" };
  try {
    const rows = await db()`
      update social.plan_items set media_id = ${mediaId}, stage = 'posted'
      where id = ${itemId} and exists (select 1 from social.media where id = ${mediaId})
      returning id`;
    if (!rows.length) return { ok: false, error: "item or post not found" };
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (e) {
    return { ok: false, error: friendly(e) };
  }
}

/** Undo a link to a live post (wrong match): clears media_id and puts the item back in develop. */
export async function unlinkMedia(itemId: string): Promise<Result> {
  await requireMember("editor");
  if (!z.string().uuid().safeParse(itemId).success) return { ok: false, error: "invalid item" };
  const rows = await db()`
    update social.plan_items set media_id = null, stage = 'develop'
    where id = ${itemId} and media_id is not null returning id`;
  if (!rows.length) return { ok: false, error: "it isn't linked" };
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Put an item on the calendar on a given day (from ideas or the "not posted" list). */
export async function assignItem(id: string, date: string): Promise<Result> {
  await requireMember("editor");
  if (!z.string().uuid().safeParse(id).success || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return { ok: false, error: "pick a date" };
  const rows = await db()`
    update social.plan_items set post_date = ${date}::date,
      stage = case when stage in ('idea', 'research') then 'develop' else stage end
    where id = ${id} returning id`;
  if (!rows.length) return { ok: false, error: "item not found" };
  revalidatePath("/", "layout");
  return { ok: true };
}
