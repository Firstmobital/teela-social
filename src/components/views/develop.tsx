"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateItem } from "@/app/(app)/planner/actions";
import { CTA_RE } from "@/lib/caption";
import type { Brief, Item, Shot } from "@/components/planner/types";
import { useSaver } from "@/components/planner/use-saver";
import { type Acc, accOf, ST, useToast } from "@/components/ui/kit";

const STEPS = ["brief", "hook", "script", "caption", "shots"] as const;
const GOALS = ["", "bookings", "reach", "saves & shares", "comments / dms", "brand building"];
const DEFAULT_AUD = "delhi/mumbai founders & creatives, 28–40";

export function Develop({ plan, accs, cur, canEdit, selected, step0 }: {
  plan: Item[]; accs: Acc[]; cur: string; canEdit: boolean; selected: string | null; step0: number;
}) {
  const router = useRouter();
  const xs = plan.filter((p) => ["develop", "research", "film", "edit"].includes(p.stage) && (cur === "all" || p.channel === cur))
    .sort((a, b) => ST.indexOf(a.stage) - ST.indexOf(b.stage));
  const p = plan.find((x) => x.id === selected) ?? null;
  return (
    <section>
      <div className="vh"><div><h1>develop</h1><p>brief → hook → script → caption → shots.</p></div></div>
      <div className="dev" style={{ gridTemplateColumns: "240px minmax(0,1fr)" }}>
        <div className="pick">
          {xs.length ? xs.map((x) => (
            <div key={x.id} className={`ii${x.id === selected ? " on" : ""}`} onClick={() => router.replace(`/develop?item=${x.id}`, { scroll: false })}>
              <div className="t"><b>{x.title}</b><small>{x.stage} · {x.format ?? "—"}</small></div>
            </div>
          )) : <p className="empty">nothing in develop yet.</p>}
        </div>
        {p ? <Editor key={p.id} item={p} accs={accs} canEdit={canEdit} step0={step0} /> : (
          <div className="card"><p className="empty">pick a post on the left, or move an idea into develop.</p></div>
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
  const ro = !canEdit;

  const set = <K extends keyof Item>(k: K, val: Item[K]) => { setV((x) => ({ ...x, [k]: val })); save({ [k]: val } as never); };
  const setBrief = (k: keyof Brief, val: string) => set("brief", { ...v.brief, [k]: val });
  const setShots = (s: Shot[]) => set("shots", s);
  const b = v.brief ?? {};
  const done = [!!(b.goal || b.notes), !!v.hook, !!v.script, !!v.caption, v.shots.length > 0];
  const savedTxt = state.status === "saving" || state.status === "pending" ? "saving…" : state.status === "error" ? "not saved: " + state.error
    : state.at ? "saved " + new Date(state.at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" }) : "";

  let body: React.ReactNode = null;
  if (step === 0) body = (
    <div className="fld">
      <label htmlFor="dLink">instagram link</label>
      <span style={{ display: "flex", gap: 8 }}>
        <input id="dLink" type="url" inputMode="url" value={b.link ?? ""} disabled={ro} placeholder="https://www.instagram.com/reel/…" onChange={(e) => setBrief("link", e.target.value)} />
        {b.link && /^https?:\/\/\S+$/i.test(b.link) && <a href={b.link} target="_blank" rel="noopener noreferrer" style={{ alignSelf: "center", color: "var(--rust)", whiteSpace: "nowrap" }}>open ↗</a>}
      </span>
      <label htmlFor="dGoal">goal</label>
      <select id="dGoal" value={b.goal ?? ""} disabled={ro} onChange={(e) => setBrief("goal", e.target.value)}>{GOALS.map((g) => <option key={g} value={g}>{g}</option>)}</select>
      <label htmlFor="dAud">audience</label>
      <input id="dAud" value={b.audience ?? DEFAULT_AUD} disabled={ro} onChange={(e) => setBrief("audience", e.target.value)} />
      <label htmlFor="dNotes">notes</label>
      <textarea id="dNotes" value={b.notes ?? v.notes ?? ""} disabled={ro} placeholder="talking points, what's happening, references" onChange={(e) => setBrief("notes", e.target.value)} />
    </div>
  );
  if (step === 1) body = (
    <div className="fld">
      <label htmlFor="dHook">chosen hook</label>
      <input id="dHook" value={v.hook ?? ""} disabled={ro} placeholder="first line / slide one" onChange={(e) => set("hook", e.target.value || null)} />
      <label>options</label>
      <div className="hooks">
        {v.hooks.length ? v.hooks.map((h, i) => <button key={i} className={h === v.hook ? "on" : ""} disabled={ro} onClick={() => set("hook", h)}>{h}</button>)
          : <p className="empty">no options yet.</p>}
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
    </>
  );
}
