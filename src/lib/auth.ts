import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { db } from "./db/sql";
import { passwordTag, readSession } from "./session";
import type { Role } from "./db/types";

export type Viewer = { userId: string; email: string; role: Role };

const RANK: Record<Role, number> = { viewer: 0, editor: 1, owner: 2 };

export function can(v: Viewer, min: Role) {
  return RANK[v.role] >= RANK[min];
}

/** The signed-in member, or null. Re-checked against social.members on every request. */
export const getViewer = cache(async (): Promise<Viewer | null> => {
  const s = await readSession();
  if (!s) return null;
  const rows = await db()<{ id: string; email: string; role: Role; password_hash: string | null }[]>`
    select id, email, role, password_hash from social.members where id = ${s.id}`;
  const m = rows[0];
  if (!m || passwordTag(m.password_hash) !== s.v) return null; // removed, or password changed since
  return { userId: m.id, email: m.email, role: m.role };
});

/** Use at the top of every page, route handler and server action. */
export async function requireMember(min: Role = "viewer"): Promise<Viewer> {
  const v = await getViewer();
  if (!v) redirect("/login");
  if (!can(v, min)) redirect("/no-access?need=" + min);
  return v;
}

/** For route handlers that must answer with JSON instead of redirecting. */
export async function memberOr401(min: Role = "viewer") {
  const v = await getViewer();
  if (!v) return { error: new Response("unauthorized", { status: 401 }) } as const;
  if (!can(v, min)) return { error: new Response("forbidden", { status: 403 }) } as const;
  return { viewer: v } as const;
}
