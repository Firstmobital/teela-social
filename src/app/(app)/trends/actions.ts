"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { requireMember } from "@/lib/auth";
import { db } from "@/lib/db/sql";

const Tag = z.string().trim().toLowerCase().transform((s) => s.replace(/^#/, "")).pipe(z.string().regex(/^[\p{L}\p{N}_]{1,60}$/u));

export async function addTag(raw: string) {
  await requireMember("editor");
  const t = Tag.safeParse(raw);
  if (!t.success) return { ok: false as const, error: "letters, numbers and _ only" };
  await db()`insert into social.tracked_tags (tag) values (${t.data}) on conflict (tag) do nothing`;
  revalidatePath("/trends");
  return { ok: true as const };
}

export async function removeTag(id: string) {
  await requireMember("editor");
  if (!z.string().uuid().safeParse(id).success) return { ok: false as const, error: "invalid" };
  await db()`delete from social.tracked_tags where id = ${id}`;
  revalidatePath("/trends");
  return { ok: true as const };
}
