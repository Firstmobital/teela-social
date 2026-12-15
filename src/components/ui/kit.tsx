"use client";

// Shared helpers ported from the prototype's script, so every page formats and colours things the same way.
import { createContext, useCallback, useContext, useRef, useState } from "react";
import type { Format, Pillar, Stage } from "@/lib/db/types";

export const FMT: Format[] = ["carousel", "reel", "story", "static", "text post"];
export const PIL: Pillar[] = ["luna", "rait", "founder story", "retreats & events", "behind the scenes", "offers"];
export const ST: Stage[] = ["idea", "research", "develop", "film", "edit", "scheduled", "posted"];
export const STC: Record<Stage, string> = {
  idea: "#a6a29a", research: "#7f95c9", develop: "#c9a046", film: "#e47a45", edit: "#b07ac0", scheduled: "#5f9e8a", posted: "#4a5674",
};

/** Calendar chip colours by format; anything posted is green. Checked for colour-blind separation on the dark surface. */
export const FMTC: Record<Format, string> = {
  carousel: "#e47a45", reel: "#4f86f0", static: "#f0d264", story: "#f6b7d2", "text post": "#a6a29a",
};
export const POSTED_C = "#3fae7a";

/** An account in the switcher: an IG channel or a manual one (linkedin). */
export type Acc = { id: string; name: string; c: string; ig: boolean; followers: number | null };

/** A live post, shaped like the prototype's normalised post. Dates are IST. */
export type LivePost = {
  id: string; acct: string; caption: string; likes: number; comments: number; eng: number;
  reach: number | null; views: number | null; saved: number | null; shares: number | null;
  fmt: "carousel" | "reel" | "story" | "static"; ts: string; ds: string; title: string; link: string;
};

export const fN = (n: number | null | undefined) => {
  const x = +(n ?? 0) || 0;
  return x >= 1e6 ? (x / 1e6).toFixed(1) + "M" : x >= 1e4 ? Math.round(x / 1e3) + "K" : x >= 1e3 ? (x / 1e3).toFixed(1) + "K" : String(Math.round(x));
};
const TZ = "Asia/Kolkata";
export const sd = (d: Date | string) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: TZ });
export const sdy = (d: Date | string) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: TZ });
export const stime = (d: Date | string) => new Date(d).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", timeZone: TZ });
/** 'YYYY-MM-DD' → Date at noon UTC (safe to format in IST without day drift). */
export const parse = (s: string) => new Date(s + "T06:30:00Z");
export const todayS = () => new Date(Date.now() + 330 * 60e3).toISOString().slice(0, 10);
export const addDaysS = (s: string, n: number) => new Date(Date.parse(s + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
export const median = (a: number[]) => {
  if (!a.length) return 0;
  const s = [...a].sort((x, y) => x - y), m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

export const accOf = (accs: Acc[], id: string) => accs.find((a) => a.id === id) ?? accs[0];
export const thumbBg = (f: string) =>
  ({ carousel: "var(--blush)", reel: "var(--dusk)", static: "var(--sand)", story: "var(--clay)" } as Record<string, string>)[f] ?? "var(--soft)";
export function Thumb({ fmt, cls = "thumb", label }: { fmt: string; cls?: string; label?: string }) {
  return <div className={cls} style={{ background: thumbBg(fmt) }}>{label ?? (fmt === "carousel" ? "▦" : fmt === "reel" ? "▶" : "◻")}</div>;
}

/** Per-account medians, like the prototype's medOf(). */
export function medOf(posts: LivePost[], acct: string) {
  const xs = posts.filter((p) => p.acct === acct);
  const mk = (k: keyof LivePost) => median(xs.filter((p) => p[k] != null).map((p) => +(p[k] as number)));
  return { likes: mk("likes"), comments: mk("comments"), eng: mk("eng"), reach: mk("reach"), saved: mk("saved"), shares: mk("shares") };
}

// ---- toast ----
const ToastCtx = createContext<(t: string) => void>(() => {});
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [msg, setMsg] = useState("");
  const [on, setOn] = useState(false);
  const h = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toast = useCallback((t: string) => {
    setMsg(t);
    setOn(true);
    if (h.current) clearTimeout(h.current);
    h.current = setTimeout(() => setOn(false), 2400);
  }, []);
  return (
    <ToastCtx.Provider value={toast}>
      {children}
      <div className={`toast${on ? " on" : ""}`} role="status">{msg}</div>
    </ToastCtx.Provider>
  );
}
export const useToast = () => useContext(ToastCtx);
