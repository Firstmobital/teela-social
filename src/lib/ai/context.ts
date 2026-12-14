import "server-only";
import { db } from "../db/sql";
import { engagement, formatOf } from "../metrics";
import { checkCaption } from "../caption";
import { showDate } from "../time";
import type { Item } from "@/components/planner/types";
import { loadItems } from "../queries/planner";

type Best = { caption: string | null; media_type: string | null; product_type: string | null; ts: Date; reach: number | null; saved: number | null; shares: number | null; likes: number | null; comments: number | null };

/** The channel's 6 best posts by reach, formatted as examples. */
export async function bestPostsBlock(channel: string | null): Promise<string> {
  if (!channel) return "";
  const rows = await db()<Best[]>`
    select m.caption, m.media_type, m.product_type, m.ts, m.reach, m.saved, m.shares, m.likes, m.comments
    from social.media m
    join social.accounts a on a.ig_id = m.ig_id
    join social.channels c on lower(c.ig_username) = lower(a.username)
    where c.id = ${channel} and m.reach is not null and coalesce(m.product_type, '') <> 'STORY'
    order by m.reach desc limit 6`;
  if (!rows.length) return `no performance data for the ${channel} channel yet.`;
  const lines = rows.map((r, i) =>
    `${i + 1}. ${formatOf(r)} · ${showDate(r.ts, true)} · reach ${r.reach} · saves ${r.saved ?? 0} · shares ${r.shares ?? 0} · engagement ${engagement(r)}\n   caption: ${(r.caption ?? "(none)").replace(/\s+/g, " ").slice(0, 700)}`);
  return `the ${channel} channel's 6 best posts by reach (learn the voice and what works; don't copy):\n${lines.join("\n")}`;
}

export async function loadItem(id: string): Promise<Item | null> {
  return (await loadItems("all", id))[0] ?? null;
}

/** The planner item as context: brief, research, hook, script, caption. */
export function itemBlock(i: Item): string {
  const parts = [
    `title: ${i.title}`,
    `channel: ${i.channel}`,
    i.format && `format: ${i.format}`,
    i.pillar && `pillar: ${i.pillar}`,
    i.post_date && `planned post date: ${i.post_date}`,
    i.brief.goal && `goal: ${i.brief.goal}`,
    i.brief.audience && `audience: ${i.brief.audience}`,
    i.brief.notes && `brief notes: ${i.brief.notes}`,
    i.notes && `notes: ${i.notes}`,
    i.research && `research:\n${i.research}`,
    i.hook && `chosen hook: ${i.hook}`,
    i.hooks.length ? `hook options:\n- ${i.hooks.join("\n- ")}` : null,
    i.script && `script:\n${i.script}`,
    i.caption && `caption:\n${i.caption}`,
    i.shots.length ? `shot list:\n- ${i.shots.map((s) => s.text).join("\n- ")}` : null,
  ].filter(Boolean);
  return `<item>\n${parts.join("\n")}\n</item>`;
}

/** A live post + how it did vs its channel, for the AI audit. */
export async function postAuditBlock(mediaId: string): Promise<{ block: string; channel: string } | null> {
  const sql = db();
  const rows = await sql<(Best & { channel: string; views: number | null })[]>`
    select m.*, c.id as channel from social.media m
    join social.accounts a on a.ig_id = m.ig_id
    join social.channels c on lower(c.ig_username) = lower(a.username)
    where m.id = ${mediaId}`;
  const p = rows[0];
  if (!p) return null;
  const med = await sql<{ reach: number | null; saved: number | null; shares: number | null; n: number }[]>`
    select percentile_cont(0.5) within group (order by m.reach)::float8 as reach,
           percentile_cont(0.5) within group (order by m.saved)::float8 as saved,
           percentile_cont(0.5) within group (order by m.shares)::float8 as shares,
           count(*)::int as n
    from social.media m
    join social.accounts a on a.ig_id = m.ig_id
    join social.channels c on lower(c.ig_username) = lower(a.username)
    where c.id = ${p.channel} and m.id <> ${mediaId} and coalesce(m.product_type,'') <> 'STORY'`;
  const m = med[0];
  const checks = checkCaption(p.caption).map((c) => `${c.ok ? "pass" : "fail"} · ${c.label} (${c.detail})`).join("\n");
  const block = `<post>
channel: ${p.channel} · format: ${formatOf(p)} · posted ${showDate(p.ts, true)}
reach ${p.reach ?? "n/a"} · views ${p.views ?? "n/a"} · likes ${p.likes ?? 0} · comments ${p.comments ?? 0} · saves ${p.saved ?? "n/a"} · shares ${p.shares ?? "n/a"}
channel medians over ${m?.n ?? 0} other feed posts: reach ${m?.reach ?? "n/a"} · saves ${m?.saved ?? "n/a"} · shares ${m?.shares ?? "n/a"}
caption:
${p.caption ?? "(none)"}
automatic caption check:
${checks}
</post>`;
  return { block, channel: p.channel };
}

export async function keyDatesBlock(fromDay: string, toDay: string): Promise<string> {
  const rows = await db()<{ date: string; label: string }[]>`
    select date::text as date, label from social.key_dates where date between ${fromDay}::date and ${toDay}::date order by date`;
  return rows.length ? `key dates:\n${rows.map((r) => `- ${r.date}: ${r.label}`).join("\n")}` : "no key dates entered for this window.";
}
