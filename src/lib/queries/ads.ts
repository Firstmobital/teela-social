import "server-only";
import { db } from "../db/sql";

export type AdRow = {
  spend: number; impressions: number | null; reach: number | null; clicks: number | null; ctr: number | null; cpc: number | null; cpm: number | null;
  frequency: number | null; result_type: string; results: number | null; cost_per_result: number | null; leads: number | null;
};
export type Campaign = {
  id: string; name: string; status: string; objective: string; goal?: string | null; daily_budget: number | null; lifetime_budget: number | null; budget_remaining: number | null;
  start: string | null; stop: string | null; d30: AdRow | null; d7: AdRow | null; today: AdRow | null;
};
export type Ad = AdRow & { id: string; name: string; campaign: string; adset: string; status: string | null; thumb: string | null; permalink: string | null };
export type AdsData = {
  account: { id: string; name: string; currency: string; status: number; spend_cap: number | null };
  campaigns: Campaign[]; ads: Ad[]; daily: { day: string; spend: number; clicks: number | null; leads: number | null }[];
};
export type AdRead = {
  at: string; data: AdsData | null; model: string | null; error: string | null;
  analysis: { summary: string; working: string[]; wasting: string[]; fix_now: string[]; budget: string[] } | null;
};

/** Latest ads read with data, plus the newest error if a later run failed. */
export async function loadAds(): Promise<{ read: AdRead | null; latestError: { at: string; error: string } | null }> {
  const [read] = await db()<AdRead[]>`
    select taken_at as at, data, analysis, model, error from social.ad_reads where data is not null order by taken_at desc limit 1`;
  const [last] = await db()<{ at: string; error: string | null }[]>`select taken_at as at, error from social.ad_reads order by taken_at desc limit 1`;
  const latestError = last?.error && (!read || new Date(last.at) > new Date(read.at)) ? { at: last.at, error: last.error } : null;
  return { read: read ?? null, latestError };
}
