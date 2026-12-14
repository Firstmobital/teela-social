"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { updateItem, type PlanPatch } from "@/app/(app)/planner/actions";

export type SaveState = { status: "idle" | "pending" | "saving" | "saved" | "error"; at: string | null; error?: string };

/**
 * Debounced autosave for one plan item. Calls merge into one pending patch;
 * it is sent 700ms after the last change (or immediately on flush / unmount).
 */
export function useSaver(id: string | null, updatedAt: string | null, delay = 700) {
  const [state, setState] = useState<SaveState>({ status: "idle", at: updatedAt });
  const pending = useRef<PlanPatch>({});
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const idRef = useRef(id);

  const flush = useCallback(async () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const target = idRef.current;
    const patch = pending.current;
    if (!target || !Object.keys(patch).length) return;
    pending.current = {};
    setState((s) => ({ ...s, status: "saving" }));
    const r = await updateItem(target, patch);
    if (r.ok) setState({ status: "saved", at: r.updated_at });
    else {
      pending.current = { ...patch, ...pending.current }; // keep unsaved changes for the next try
      setState((s) => ({ ...s, status: "error", error: r.error }));
    }
  }, []);

  const save = useCallback(
    (patch: PlanPatch) => {
      pending.current = { ...pending.current, ...patch };
      setState((s) => ({ ...s, status: "pending" }));
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(flush, delay);
    },
    [flush, delay],
  );

  // switching items: flush the old one first
  useEffect(() => {
    if (idRef.current !== id) {
      void flush();
      idRef.current = id;
      setState({ status: "idle", at: updatedAt });
    }
  }, [id, updatedAt, flush]);

  useEffect(() => () => void flush(), [flush]);

  return { save, flush, state };
}

export function SavedLabel({ state }: { state: SaveState }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((x) => x + 1), 15000);
    return () => clearInterval(t);
  }, []);
  const ago = (iso: string) => {
    const s = Math.round((Date.now() - Date.parse(iso)) / 1000);
    if (s < 10) return "just now";
    if (s < 60) return `${s}s ago`;
    if (s < 3600) return `${Math.round(s / 60)}m ago`;
    if (s < 172800) return `${Math.round(s / 3600)}h ago`;
    return `${Math.round(s / 86400)}d ago`;
  };
  const txt =
    state.status === "saving" ? "saving…" :
    state.status === "pending" ? "editing…" :
    state.status === "error" ? `not saved: ${state.error}` :
    state.at ? `saved ${ago(state.at)}` : "";
  return (
    <span className={`text-xs ${state.status === "error" ? "text-bad" : "text-ink-3"}`} aria-live="polite">
      {txt}
    </span>
  );
}
