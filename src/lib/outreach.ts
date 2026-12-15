// Shared by server and client: outreach statuses and channels.
export const OUT_STATUS = ["not contacted", "texted", "replied", "connected", "visit planned", "visited", "posted", "not interested"] as const;
export const OUT_CHANNEL = ["instagram dm", "email", "whatsapp", "call", "in person", "other"] as const;
export type OutStatus = (typeof OUT_STATUS)[number];
export type OutChannel = (typeof OUT_CHANNEL)[number];

export type Contact = {
  id: string; kind: "influencer" | "press"; source: string | null; name: string; handle: string | null; ig_url: string | null;
  outlet: string | null; role: string | null; beat: string | null; tier: string | null; priority: string | null;
  followers: string | null; city: string | null; focus: string | null; why: string | null;
  phone: string | null; manager: string | null; email: string | null;
  status: OutStatus; owner: string | null; notes: string | null;
  last_contacted_on: string | null; next_follow_up: string | null;
  log: { on_date: string; channel: OutChannel; note: string | null; by: string | null }[];
};
