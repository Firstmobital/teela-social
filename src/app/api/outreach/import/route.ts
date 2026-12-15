import { z } from "zod";
import { memberOr401 } from "@/lib/auth";
import { db } from "@/lib/db/sql";
import { OUT_STATUS } from "@/lib/outreach";

// Owner-only bulk import of outreach contacts (JSON array). Existing handles are skipped, never overwritten.
const s = (n: number) => z.string().trim().max(n).optional().nullable();
const Row = z.object({
  kind: z.enum(["influencer", "press"]), source: s(40), name: z.string().trim().min(1).max(120),
  handle: z.string().trim().toLowerCase().regex(/^@[a-z0-9._]{1,30}$/).optional().nullable(),
  ig_url: z.string().url().max(300).optional().nullable(),
  outlet: s(200), role: s(120), beat: s(200), tier: s(40), priority: s(40), followers: s(40), city: s(80),
  focus: s(300), why: s(1500), phone: s(40), manager: s(120), email: s(200), status: z.enum(OUT_STATUS).optional(), notes: s(2000),
});
const COLS = ["kind", "source", "name", "handle", "ig_url", "outlet", "role", "beat", "tier", "priority", "followers", "city", "focus", "why", "phone", "manager", "email", "status", "notes"] as const;

export async function POST(req: Request) {
  const g = await memberOr401("owner");
  if ("error" in g) return g.error;
  const p = z.array(Row).min(1).max(1000).safeParse(await req.json().catch(() => null));
  if (!p.success) return Response.json({ ok: false, error: p.error.issues.slice(0, 5) }, { status: 400 });
  const rows = p.data.map((r) => Object.fromEntries(COLS.map((c) => [c, (r as Record<string, unknown>)[c] ?? (c === "status" ? "not contacted" : null)])));
  const sql = db();
  const added = await sql`
    insert into social.outreach_contacts ${sql(rows as Record<string, unknown>[], ...COLS)}
    on conflict (lower(handle)) where handle is not null and handle <> '' do nothing
    returning id`;
  return Response.json({ ok: true, received: rows.length, added: added.length });
}
