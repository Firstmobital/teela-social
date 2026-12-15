"use server";

import { z } from "zod";
import { redirect } from "next/navigation";
import { db } from "@/lib/db/sql";
import { verifyPassword } from "@/lib/password";
import { startSession } from "@/lib/session";

export type LoginState = { error?: string };

const Input = z.object({ email: z.string().trim().toLowerCase().email(), password: z.string().min(1).max(200) });
const WRONG = "wrong email or password";

export async function signIn(_prev: LoginState, form: FormData): Promise<LoginState> {
  const parsed = Input.safeParse({ email: form.get("email"), password: form.get("password") });
  if (!parsed.success) return { error: WRONG };
  const { email, password } = parsed.data;

  const rows = await db()<{ id: string; password_hash: string | null }[]>`
    select id, password_hash from social.members where email = ${email}`;
  const m = rows[0];
  // same answer (and roughly the same time) whether the email exists or not
  const ok = await verifyPassword(password, m?.password_hash ?? "scrypt$16384$8$1$AAAAAAAAAAAAAAAAAAAAAA$AAAA");
  if (!m || !ok) {
    await new Promise((r) => setTimeout(r, 600)); // slow down guessing
    return { error: WRONG };
  }
  await db()`update social.members set last_login_at = now() where id = ${m.id}`;
  await startSession(m.id, m.password_hash!);
  redirect("/");
}
