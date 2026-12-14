import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { supabaseAuth } from "./supabase/server";
import { db } from "./db/sql";
import type { Role } from "./db/types";

export type Viewer = { userId: string; email: string; role: Role };

const RANK: Record<Role, number> = { viewer: 0, editor: 1, owner: 2 };

export function can(v: Viewer, min: Role) {
  return RANK[v.role] >= RANK[min];
}

/** The signed-in member, or null (not signed in, or signed in but not on the allow-list). */
export const getViewer = cache(async (): Promise<Viewer | null> => {
  const supa = await supabaseAuth();
  const { data } = await supa.auth.getUser(); // verifies the JWT with Supabase, not just the cookie
  const user = data.user;
  if (!user?.email) return null;
  const email = user.email.toLowerCase();
  const rows = await db()<{ role: Role; user_id: string | null }[]>`
    select role, user_id from social.members where email = ${email}`;
  const m = rows[0];
  if (!m) return null;
  if (m.user_id && m.user_id !== user.id) return null; // email re-registered under another auth user
  return { userId: user.id, email, role: m.role };
});

/** Use at the top of every page, route handler and server action. */
export async function requireMember(min: Role = "viewer"): Promise<Viewer> {
  const v = await getViewer();
  if (!v) {
    const supa = await supabaseAuth();
    const { data } = await supa.auth.getUser();
    redirect(data.user ? "/no-access" : "/login");
  }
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
