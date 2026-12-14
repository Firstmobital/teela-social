"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { requireMember } from "@/lib/auth";
import { db } from "@/lib/db/sql";

export async function setWeeklyTarget(value: number) {
  await requireMember("owner");
  const v = z.number().int().min(1).max(50).safeParse(value);
  if (!v.success) return { error: "pick a number from 1 to 50" };
  await db()`update social.settings set weekly_target = ${v.data}`;
  revalidatePath("/");
  return { ok: true };
}
