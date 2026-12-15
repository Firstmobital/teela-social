// Client-safe shapes for the planner (dates as 'YYYY-MM-DD' strings, IST).
import type { Format, Pillar, Stage } from "@/lib/db/types";

export type Shot = { text: string; done: boolean };
export type Brief = { goal?: string; audience?: string; notes?: string; link?: string; author?: string };

export type Item = {
  id: string;
  title: string;
  channel: string;
  format: Format | null;
  pillar: Pillar | null;
  stage: Stage;
  post_date: string | null;
  film_date: string | null;
  notes: string | null;
  research: string | null;
  brief: Brief;
  hooks: string[];
  hook: string | null;
  script: string | null;
  caption: string | null;
  shots: Shot[];
  media_id: string | null;
  updated_at: string;
};

export type Ch = { id: string; label: string; color: string };
export type PostedChip = { id: string; channel: string; day: string; title: string; format: string };
export type LinkSuggestion = { itemId: string; itemTitle: string; mediaId: string; mediaTitle: string; channel: string; day: string };

// Stages are ordered, so they get one ramp (dim → accent) plus their name on every chip.
export const STAGE_COLOR: Record<Stage, string> = {
  idea: "#4a443d",
  research: "#5e554b",
  develop: "#7a6a58",
  film: "#9c7a5a",
  edit: "#c07a4f",
  scheduled: "#e47a45",
  posted: "#7fb77e",
};
