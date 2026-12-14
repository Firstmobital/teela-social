import type { Database } from "./database.types";

type Tables = Database["social"]["Tables"];
export type Row<K extends keyof Tables> = Tables[K]["Row"];

export type Media = Row<"media">;
export type Channel = Row<"channels">;
export type Member = Row<"members">;
export type PlanItem = Row<"plan_items">;
export type Role = Member["role"];
export type Stage = PlanItem["stage"];
export type Format = NonNullable<PlanItem["format"]>;
export type Pillar = NonNullable<PlanItem["pillar"]>;

export const STAGES: Stage[] = ["idea", "research", "develop", "film", "edit", "scheduled", "posted"];
export const FORMATS: Format[] = ["carousel", "reel", "story", "static", "text post"];
export const PILLARS: Pillar[] = ["luna", "rait", "founder story", "retreats & events", "behind the scenes", "offers"];
