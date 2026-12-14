"use server";

import { z } from "zod";
import { db } from "@/lib/db/sql";
import { supabaseAuth } from "@/lib/supabase/server";
import { headers } from "next/headers";

export type LoginState = { status: "idle" | "sent" | "no-access" | "error"; message?: string };

const Email = z.string().trim().toLowerCase().email();

export async function sendMagicLink(_prev: LoginState, form: FormData): Promise<LoginState> {
  const parsed = Email.safeParse(form.get("email"));
  if (!parsed.success) return { status: "error", message: "that doesn't look like an email" };
  const email = parsed.data;

  // Allow-list first: never send a link (or create an auth user) for a non-member.
  const rows = await db()`select 1 from social.members where email = ${email}`;
  if (rows.length === 0) return { status: "no-access" };

  const supa = await supabaseAuth();
  // explicit site url wins; otherwise come back to wherever this was requested from (preview urls differ)
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? (host?.startsWith("localhost") ? "http" : "https");
  const site = process.env.NEXT_PUBLIC_SITE_URL || (host ? `${proto}://${host}` : "http://localhost:3000");
  const { error } = await supa.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${site}/auth/callback`, shouldCreateUser: true },
  });
  if (error) return { status: "error", message: error.message };
  return { status: "sent" };
}
