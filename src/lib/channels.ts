import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { db } from "./db/sql";
import type { Channel } from "./db/types";

export const CHANNEL_COOKIE = "ch";

export const getChannels = cache(async (): Promise<Channel[]> => {
  return db()<Channel[]>`select id, label, ig_username, color, sort from social.channels order by sort, id`;
});

/** The sidebar account switcher: 'all' or a channel id. */
export const getChannelFilter = cache(async (): Promise<string> => {
  const v = (await cookies()).get(CHANNEL_COOKIE)?.value;
  if (!v || v === "all") return "all";
  const chans = await getChannels();
  return chans.some((c) => c.id === v) ? v : "all";
});
