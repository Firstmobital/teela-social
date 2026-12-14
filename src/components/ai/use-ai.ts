"use client";

import { useCallback, useRef, useState } from "react";
import type { TaskKind } from "@/lib/ai/tasks";

export type AiRequest = { kind: TaskKind; itemId?: string; mediaId?: string; params?: { channel?: string; pillar?: string; hint?: string } };
type State<T> = { status: "idle" | "running" | "done" | "error"; text: string; data: T | null; error: string | null; note: string | null; kind: TaskKind | null };

/** POSTs to /api/ai and reads the NDJSON stream: text deltas for text tasks, validated data for json tasks. */
export function useAi<T = unknown>() {
  const [s, setS] = useState<State<T>>({ status: "idle", text: "", data: null, error: null, note: null, kind: null });
  const ctrl = useRef<AbortController | null>(null);

  const run = useCallback(async (r: AiRequest): Promise<{ text: string; data: T | null } | null> => {
    ctrl.current?.abort();
    const ac = new AbortController();
    ctrl.current = ac;
    setS({ status: "running", text: "", data: null, error: null, note: null, kind: r.kind });
    const fail = (error: string) => { setS((x) => ({ ...x, status: "error", error, note: null })); return null; };
    try {
      const res = await fetch("/api/ai", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(r), signal: ac.signal });
      if (!res.ok || !res.body) {
        const j = await res.json().catch(() => null);
        return fail(j?.error ?? (res.status === 403 ? "ai needs editor access" : `request failed (${res.status})`));
      }
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = "", text = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        let nl: number;
        while ((nl = buf.indexOf("\n")) >= 0) {
          const line = buf.slice(0, nl).trim();
          buf = buf.slice(nl + 1);
          if (!line) continue;
          const e = JSON.parse(line);
          if (e.t === "delta") { text += e.text; setS((x) => ({ ...x, text })); }
          else if (e.t === "status") setS((x) => ({ ...x, note: e.text }));
          else if (e.t === "error") return fail(e.error);
          else if (e.t === "done") {
            setS((x) => ({ ...x, status: "done", text: e.text ?? text, data: e.data ?? null, note: null }));
            return { text: e.text ?? text, data: e.data ?? null };
          }
        }
      }
      return fail("the stream ended early. try again.");
    } catch (e) {
      if ((e as Error).name === "AbortError") { setS((x) => ({ ...x, status: "idle", note: null })); return null; }
      return fail("couldn't reach the server.");
    }
  }, []);

  const stop = useCallback(() => ctrl.current?.abort(), []);
  const reset = useCallback(() => setS({ status: "idle", text: "", data: null, error: null, note: null, kind: null }), []);
  return { ...s, run, stop, reset };
}
