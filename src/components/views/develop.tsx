"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateItem } from "@/app/(app)/planner/actions";
import { CTA_RE } from "@/lib/caption";
import type { TaskKind } from "@/lib/ai/tasks";
import type { Brief, Item, Shot } from "@/components/planner/types";
import { useSaver } from "@/components/planner/use-saver";
import { useAi } from "@/components/ai/use-ai";
import { type Acc, accOf, ST, useToast } from "@/components/ui/kit";

const STEPS = ["brief", "hook", "script", "caption", "shots"] as const;
const GOALS = ["", "bookings", "reach", "saves & shares", "comments / dms", "brand building"];
const DEFAULT_AUD = "delhi/mumbai founders & creatives, 28–40";

type Act = { kind: TaskKind; title: string; sub: string; target?: "hook" | "script" | "caption" };
const CLA: Record<"write" | "improve" | "repurpose", Act[]> = {
  write: [
    { kind: "hooks", title: "draft hooks", sub: "5 scroll-stopping first lines" },
    { kind: "script", title: "draft the script", sub: "from your brief and hook", target: "script" },
    { kind: "caption", title: "write caption", sub: "long, bold, with a cta", target: "caption" },
    { kind: "shots", title: "plan shots", sub: "a shot list for film day" },
  ],
  improve: [
    { kind: "sharpen_hook", title: "sharpen the hook", sub: "punchier, less generic" },
    { kind: "tighten_script", title: "tighten the script", sub: "cut 30%, keep the bite", target: "script" },
    { kind: "fix_caption", title: "fix the caption", sub: "run the caption check and repair it", target: "caption" },
  ],
  repurpose: [
    { kind: "to_carousel", title: "turn into a carousel", sub: "7 slides from this idea" },
    { kind: "to_reel", title: "turn into a reel", sub: "a 20–30s script" },
    { kind: "to_linkedin", title: "founder post for linkedin", sub: "first person, honest" },
  ],
};

export function Develop({ plan, accs, cur, canEdit, selected, step0 }: {
  plan: Item[]; accs: Acc[]; cur: string; canEdit: boolean; selected: string | null; step0: number;
}) {
  const router = useRouter();
  const xs = plan.filter((p) => ["develop", "research", "film", "edit"].includes(p.stage) && (cur === "all" || p.channel === cur))
    .sort((a, b) => ST.indexOf(a.stage) - ST.indexOf(b.stage));
  const p = plan.find((x) => x.id === selected) ?? null;
  return (
    <section>
      <div className="vh"><div><h1>develop</h1><p>brief → hook → script → caption → shots. claude helps at every step.</p></div></div>
      <div className="dev">
        <div className="pick">
          {xs.length ? xs.map((x) => (
            <div key={x.id} className={`ii${x.id === selected ? " on" : ""}`} onClick={() => router.replace(`/develop?item=${x.id}`, { scroll: false })}>
              <div className="t"><b>{x.title}</b><small>{x.stage} · {x.format ?? "—"}</small></div>
            </div>
          )) : <p className="empty">nothing in develop yet.</p>}
        </div>
        {p ? <Editor key={p.id} item={p} accs={accs} canEdit={canEdit} step0={step0} /> : (
          <>
            <div className="card"><p className="empty">pick a post on the left, or move an idea into develop.</p></div>
            <ClaudeBox canEdit={false} run={async () => {}} ai={null} />
          </>
        )}
      </div>
    </section>
  );
}

function Editor({ item, accs, canEdit, step0 }: { item: Item; accs: Acc[]; canEdit: boolean; step0: number }) {
  const [v, setV] = useState(item);
  const [step, setStep] = useState(step0);
  const [shotIn, setShotIn] = useState("");
  const { save, flush, state } = useSaver(item.id, item.updated_at);
  const [pending, start] = useTransition();
  const router = useRouter();
  const toast = useToast();
  const ai = useAi<{ hooks?: string[]; shots?: string[] }>();
  const [result, setResult] = useState<{ act: Act; text: string; note?: string } | null>(null);
  const ro = !canEdit;

  const set = <K extends keyof Item>(k: K, val: Item[K]) => { setV((x) => ({ ...x, [k]: val })); save({ [k]: val } as never); };
  const setBrief = (k: keyof Brief, val: string) => set("brief", { ...v.brief, [k]: val });
  const setShots = (s: Shot[]) => set("shots", s);
  const b = v.brief ?? {};
  const done = [!!(b.goal || b.notes), !!v.hook, !!v.script, !!v.caption, v.shots.length > 0];
  const savedTxt = state.status === "saving" || state.status === "pending" ? "saving…" : state.status === "error" ? "not saved: " + state.error
    : state.at ? "saved " + new Date(state.at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" }) : "";

  const run = async (act: Act) => {
    setResult({ act, text: "" });
    await flush();
    const r = await ai.run({ kind: act.kind, itemId: item.id });
    if (!r) return setResult(null);
    if (act.kind === "hooks" && r.data?.hooks) {
      const hooks = r.data.hooks.slice(0, 6);
      setV((x) => ({ ...x, hooks, hook: x.hook || hooks[0] || null }));
      save({ hooks, ...(v.hook ? {} : { hook: hooks[0] ?? null }) });
      setStep(1);
      return setResult({ act, text: "", note: `${hooks.length} hooks added. tap one to choose it.` });
    }
    if (act.kind === "shots" && r.data?.shots) {
      setShots([...v.shots, ...r.data.shots.map((t) => ({ text: t, done: false }))]);
      setStep(4);
      return setResult({ act, text: "", note: "shot list added." });
    }
    setResult({ act, text: r.text.trim() });
  };

  let body: React.ReactNode = null;
  if (step === 0) body = (
    <div className="fld">
      <label htmlFor="dGoal">goal</label>
      <select id="dGoal" value={b.goal ?? ""} disabled={ro} onChange={(e) => setBrief("goal", e.target.value)}>{GOALS.map((g) => <option key={g} value={g}>{g}</option>)}</select>
      <label htmlFor="dAud">audience</label>
      <input id="dAud" value={b.audience ?? DEFAULT_AUD} disabled={ro} onChange={(e) => setBrief("audience", e.target.value)} />
      <label htmlFor="dNotes">notes</label>
      <textarea id="dNotes" value={b.notes ?? v.notes ?? ""} disabled={ro} placeholder="talking points, what's happening, anything claude should use" onChange={(e) => setBrief("notes", e.target.value)} />
    </div>
  );
  if (step === 1) body = (
    <div className="fld">
      <label htmlFor="dHook">chosen hook</label>
      <input id="dHook" value={v.hook ?? ""} disabled={ro} placeholder="first line / slide one" onChange={(e) => set("hook", e.target.value || null)} />
      <label>options</label>
      <div className="hooks">
        {v.hooks.length ? v.hooks.map((h, i) => <button key={i} className={h === v.hook ? "on" : ""} disabled={ro} onClick={() => set("hook", h)}>{h}</button>)
          : <p className="empty">ask claude for hook options →</p>}
      </div>
    </div>
  );
  if (step === 2) body = (
    <div className="fld">
      <label htmlFor="dScript">{v.format === "carousel" ? "slides" : v.format === "reel" ? "script (on-screen + voiceover)" : "script"}</label>
      <textarea id="dScript" style={{ minHeight: 300 }} value={v.script ?? ""} disabled={ro} onChange={(e) => set("script", e.target.value || null)} />
    </div>
  );
  if (step === 3) body = (
    <div className="fld">
      <label htmlFor="dCap">caption</label>
      <textarea id="dCap" style={{ minHeight: 260 }} value={v.caption ?? ""} disabled={ro} onChange={(e) => set("caption", e.target.value || null)} />
      <small className="muted">{(v.caption ?? "").length} chars · {((v.caption ?? "").match(/#[\p{L}\p{N}_]+/gu) ?? []).length} hashtags · cta {CTA_RE.test(v.caption ?? "") ? "✓" : "missing"}</small>
    </div>
  );
  if (step === 4) body = (
    <div className="fld">
      <label>shot list</label>
      {v.shots.map((s, i) => (
        <label key={i} className="shot">
          <input type="checkbox" checked={s.done} disabled={ro} onChange={() => setShots(v.shots.map((x, j) => (j === i ? { ...x, done: !x.done } : x)))} />
          <span>{s.text}</span>
          {canEdit && <button type="button" aria-label="remove shot" onClick={() => setShots(v.shots.filter((_, j) => j !== i))}>×</button>}
        </label>
      ))}
      {canEdit && (
        <form className="qa" style={{ marginTop: 10 }} onSubmit={(e) => { e.preventDefault(); const t = shotIn.trim(); if (!t) return; setShots([...v.shots, { text: t, done: false }]); setShotIn(""); }}>
          <input value={shotIn} onChange={(e) => setShotIn(e.target.value)} placeholder="add a shot" aria-label="add shot" /><button>add</button>
        </form>
      )}
      <label htmlFor="dFilm">film day</label>
      <input type="date" id="dFilm" value={v.film_date ?? ""} disabled={ro} onChange={(e) => set("film_date", e.target.value || null)} />
    </div>
  );

  return (
    <>
      <div className="card">
        <div className="steps">
          {STEPS.map((s, i) => (
            <button key={s} className={`${i === step ? "on" : ""} ${done[i] ? "done" : ""}`} onClick={() => setStep(i)}>
              <i>{done[i] && i !== step ? "✓" : i + 1}</i>{s}
            </button>
          ))}
        </div>
        <h3 style={{ fontSize: 26 }}>{v.title}</h3>
        <small className="muted">{accOf(accs, v.channel).name} · {v.format ?? "—"} · {v.pillar ?? "—"} · {v.stage}</small>
        {body}
        <div style={{ display: "flex", justifyContent: "space-between", gap: 8, marginTop: 14, flexWrap: "wrap" }}>
          <span className="saved">{savedTxt}</span>
          <div style={{ display: "flex", gap: 8 }}>
            {step < 4 ? <button className="pri" onClick={() => setStep(step + 1)}>{STEPS[step + 1]} →</button>
              : canEdit && <button className="pri" disabled={pending} onClick={() => start(async () => { await flush(); await updateItem(item.id, { stage: "film" }); toast("moved to film"); router.refresh(); })}>ready to film →</button>}
          </div>
        </div>
      </div>
      <ClaudeBox canEdit={canEdit} run={run} ai={ai} result={result}
        onUse={(target, text) => { set(target, text); setStep(STEPS.indexOf(target)); toast("added to " + target); }} />
    </>
  );
}

function ClaudeBox({ canEdit, run, ai, result, onUse }: {
  canEdit: boolean; run: (a: Act) => Promise<void>; ai: ReturnType<typeof useAi> | null;
  result?: { act: Act; text: string; note?: string } | null; onUse?: (t: "hook" | "script" | "caption", text: string) => void;
}) {
  const [tab, setTab] = useState<keyof typeof CLA>("write");
  const [copied, setCopied] = useState(false);
  const running = ai?.status === "running";
  const shown = result ? (result.note ?? (running ? ai?.text || "thinking…" : result.text)) : null;
  return (
    <div className="dark cl" style={{ opacity: canEdit ? 1 : 0.5 }}>
      <h3>claude</h3>
      <p>uses your brief, your step and your best past posts to write and refine.</p>
      <div className="tabs3">
        {(Object.keys(CLA) as (keyof typeof CLA)[]).map((t) => <button key={t} className={tab === t ? "on" : ""} onClick={() => setTab(t)}>{t}</button>)}
      </div>
      <div>
        {CLA[tab].map((a) => (
          <button key={a.kind} className="act" disabled={!canEdit || running} onClick={() => { setCopied(false); void run(a); }}>
            <span>✦</span><span><b>{a.title}</b><small>{a.sub}</small></span>
          </button>
        ))}
      </div>
      {result && (
        <div>
          <div className="resp"><h4>{result.act.title}</h4>{ai?.error ?? shown}</div>
          {!running && !ai?.error && result.text && (
            <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" }}>
              {result.act.target && <button className="ai" onClick={() => onUse?.(result.act.target!, result.text)}>use as {result.act.target}</button>}
              <button onClick={async () => { try { await navigator.clipboard.writeText(result.text); setCopied(true); } catch { /* blocked */ } }}>{copied ? "copied" : "copy"}</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
