import type { Database } from "./database.types";

type Tables = Database["social"]["Tables"];
export type Row<K extends keyof Tables> = Tables[K]["Row"];

// Check-constrained text columns come out of `supabase gen types` as `string`;
// these unions mirror the CHECK constraints in supabase/migrations/*_social_app.sql.
export type Role = "owner" | "editor" | "viewer";
export type Stage = "idea" | "research" | "develop" | "film" | "edit" | "scheduled" | "posted";
export type Format = "carousel" | "reel" | "story" | "static" | "text post";
export type Pillar = "luna" | "rait" | "founder story" | "retreats & events" | "behind the scenes" | "offers";

export type Media = Row<"media">;
export type Channel = Row<"channels">;
export type Member = Omit<Row<"members">, "role"> & { role: Role };
export type PlanItem = Omit<Row<"plan_items">, "stage" | "format" | "pillar"> & {
  stage: Stage;
  format: Format | null;
  pillar: Pillar | null;
};

export const STAGES: Stage[] = ["idea", "research", "develop", "film", "edit", "scheduled", "posted"];
export const FORMATS: Format[] = ["carousel", "reel", "story", "static", "text post"];
export const PILLARS: Pillar[] = ["luna", "rait", "founder story", "retreats & events", "behind the scenes", "offers"];
