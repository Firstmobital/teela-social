"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { requireMember } from "@/lib/auth";
import { CHANNEL_COOKIE, getChannels } from "@/lib/channels";

export async function setChannel(id: string) {
  await requireMember("viewer");
  const ok = id === "all" || (await getChannels()).some((c) => c.id === id);
  (await cookies()).set(CHANNEL_COOKIE, ok ? id : "all", {
    path: "/",
    sameSite: "lax",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60 * 24 * 365,
  });
  revalidatePath("/", "layout");
}
