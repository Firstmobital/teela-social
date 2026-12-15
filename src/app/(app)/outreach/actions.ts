"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { requireMember } from "@/lib/auth";
import { db } from "@/lib/db/sql";
import { OUT_CHANNEL, OUT_STATUS } from "@/lib/outreach";

type R = { ok: true; message?: string } | { ok: false; error: string };
const Id = z.string().uuid();
const Day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const txt = (n = 2000) => z.string().trim().max(n).transform((s) => s || null);
const Handle = z.string().trim().toLowerCase()
  .transform((s) => s.replace(/^https?:\/\/(www\.)?instagram\.com\//, "").replace(/[/?].*$/, "").replace(/^@/, ""))
  .pipe(z.string().regex(/^[a-z0-9._]{0,30}$/)).transform((s) => (s ? "@" + s : null));

/** Log a DM / email / call: adds a history row, moves last_contacted_on, bumps "not contacted" to "texted". */
export async function logContact(id: string, input: { on_date: string; channel: string; note?: string; follow_up?: string }): Promise<R> {
  const v = await requireMember("editor");
  const p = z.object({ on_date: Day, channel: z.enum(OUT_CHANNEL), note: txt(1000).optional(), follow_up: z.union([Day, z.literal("")]).optional() }).safeParse(input);
  if (!Id.safeParse(id).success || !p.success) return { ok: false, error: "check the date and channel" };
  const d = p.data;
  await db().begin(async (sql) => {
    await sql`insert into social.outreach_log (contact_id, on_date, channel, note, created_by) values (${id}, ${d.on_date}, ${d.channel}, ${d.note ?? null}, ${v.userId})`;
    await sql`update social.outreach_contacts set
        last_contacted_on = (select max(on_date) from social.outreach_log where contact_id = ${id}),
        status = case when status = 'not contacted' then 'texted' else status end,
        next_follow_up = ${d.follow_up ? d.follow_up : null}
      where id = ${id}`;
  });
  revalidatePath("/outreach");
  return { ok: true, message: "logged" };
}

const Patch = z.object({
  status: z.enum(OUT_STATUS), owner: txt(80), notes: txt(), next_follow_up: z.union([Day, z.literal("")]).transform((s) => s || null),
  phone: txt(40), email: txt(200), manager: txt(120),
}).partial();

export async function updateContact(id: string, patch: Record<string, unknown>): Promise<R> {
  await requireMember("editor");
  const p = Patch.safeParse(patch);
  if (!Id.safeParse(id).success || !p.success) return { ok: false, error: "invalid change" };
  const keys = Object.keys(p.data) as (keyof typeof p.data)[];
  if (!keys.length) return { ok: true };
  await db()`update social.outreach_contacts set ${db()(p.data as Record<string, unknown>, ...keys)} where id = ${id}`;
  revalidatePath("/outreach");
  return { ok: true };
}

const NewC = z.object({
  kind: z.enum(["influencer", "press"]), name: z.string().trim().min(1).max(120), handle: Handle.optional(),
  outlet: txt(200).optional(), role: txt(120).optional(), followers: txt(40).optional(), city: txt(80).optional(),
  phone: txt(40).optional(), email: txt(200).optional(), why: txt(1000).optional(),
});

export async function addContact(input: Record<string, unknown>): Promise<R> {
  await requireMember("editor");
  const p = NewC.safeParse(input);
  if (!p.success) return { ok: false, error: "a name is needed; instagram handles are letters, numbers, . and _" };
  const d = p.data;
  try {
    await db()`insert into social.outreach_contacts (kind, source, name, handle, ig_url, outlet, role, followers, city, phone, email, why)
      values (${d.kind}, 'added', ${d.name}, ${d.handle ?? null}, ${d.handle ? "https://www.instagram.com/" + d.handle.slice(1) + "/" : null},
              ${d.outlet ?? null}, ${d.role ?? null}, ${d.followers ?? null}, ${d.city ?? null}, ${d.phone ?? null}, ${d.email ?? null}, ${d.why ?? null})`;
  } catch (e) {
    if (/outreach_contacts_handle_key/.test(String(e))) return { ok: false, error: "that instagram handle is already on the list" };
    throw e;
  }
  revalidatePath("/outreach");
  return { ok: true, message: "added" };
}

export async function deleteContact(id: string): Promise<R> {
  await requireMember("owner");
  if (!Id.safeParse(id).success) return { ok: false, error: "invalid" };
  await db()`delete from social.outreach_contacts where id = ${id}`;
  revalidatePath("/outreach");
  return { ok: true, message: "removed" };
}
