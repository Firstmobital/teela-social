// Hand-written to mirror supabase/migrations until they are applied.
// After applying, regenerate with `npm run gen:types` (supabase gen types --schema social)
// — the shape below matches that generator's output so nothing else changes.
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

type T<Row> = { Row: Row; Insert: Partial<Row>; Update: Partial<Row>; Relationships: [] };

export type Database = {
  social: {
    Tables: {
      accounts: T<{ ig_id: string; username: string | null; name: string | null; followers: number | null; media_count: number | null; updated_at: string }>;
      media: T<{
        id: string; ig_id: string; caption: string | null; media_type: string | null; product_type: string | null; ts: string;
        permalink: string | null; likes: number | null; comments: number | null; reach: number | null; views: number | null;
        saved: number | null; shares: number | null; total_interactions: number | null; insights_at: string | null; updated_at: string;
      }>;
      followers_daily: T<{ ig_id: string; day: string; followers: number }>;
      sync_log: T<{ id: number; at: string; ok: boolean; message: string | null }>;
      channels: T<{ id: string; label: string; ig_username: string | null; color: string; sort: number }>;
      members: T<{ email: string; user_id: string | null; role: "owner" | "editor" | "viewer"; invited_by: string | null; created_at: string }>;
      plan_items: T<{
        id: string; title: string; channel: string;
        format: "carousel" | "reel" | "story" | "static" | "text post" | null;
        pillar: "luna" | "rait" | "founder story" | "retreats & events" | "behind the scenes" | "offers" | null;
        stage: "idea" | "research" | "develop" | "film" | "edit" | "scheduled" | "posted";
        post_date: string | null; film_date: string | null; notes: string | null; research: string | null;
        brief: Json; hooks: string[]; hook: string | null; script: string | null; caption: string | null; shots: Json;
        media_id: string | null; created_by: string | null; created_at: string; updated_at: string;
      }>;
      key_dates: T<{ id: string; date: string; label: string }>;
      tracked_tags: T<{ id: string; tag: string }>;
      settings: T<{ id: boolean; weekly_target: number }>;
      ai_runs: T<{ id: string; kind: string; plan_item_id: string | null; input: Json; output: string | null; created_by: string | null; created_at: string }>;
    };
    Views: { [_ in never]: never };
    Functions: { [_ in never]: never };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};
