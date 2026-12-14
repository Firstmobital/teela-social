"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateItem } from "@/app/(app)/planner/actions";
import { checkCaption } from "@/lib/caption";
import type { Stage } from "@/lib/db/types";
import { STAGE_COLOR, type Brief, type Ch, type Item, type Shot } from "./types";
import { useSaver, SavedLabel } from "./use-saver";
import { ChannelDot, input } from "./fields";

const STEPS = ["brief", "hook", "script", "caption", "shots"] as const;
type Step = (typeof STEPS)[number];
const LIST_STAGES: Stage[] = ["research", "develop", "film", "edit"];

export function Develop({ items, channels, canEdit, selected }: { items: Item[]; channels: Ch[]; canEdit: boolean; selected: string | null }) {
  const list = items.filter((i) => LIST_STAGES.includes(i.stage));
  const router = useRouter();
  const current = list.find((i) => i.id === selected) ?? list[0] ?? null;
  const chan = (id: string) => channels.find((c) => c.id === id);

  if (!list.length)
    return <p className="rounded-xl border border-line bg-surface-2 p-6 text-sm text-ink-3">nothing in research, develop, film or edit yet.</p>;

  return (
    <div className="grid gap-4 lg:grid-cols-[240px_1fr] xl:grid-cols-[240px_1fr_300px]">
      <nav className="space-y-1" aria-label="items">
        {LIST_STAGES.map((s) => {
          const its = list.filter((i) => i.stage === s);
          if (!its.length) return null;
          return (
            <div key={s} className="mb-3">
              <p className="mb-1 flex items-center gap-1.5 px-2 text-[11px] uppercase tracking-[0.18em] text-ink-3">
                <span className="size-2 rounded-sm" style={{ background: STAGE_COLOR[s] }} aria-hidden />{s}
              </p>
              {its.map((i) => (
                <button key={i.id}
                  onClick={() => router.replace(`/planner?tab=develop&item=${i.id}`, { scroll: false })}
                  aria-current={current?.id === i.id ? "true" : undefined}
                  className={`block w-full rounded-md px-2 py-1.5 text-left text-sm ${current?.id === i.id ? "bg-surface-3 text-ink" : "text-ink-2 hover:bg-surface-2"}`}>
                  <span className="flex items-center gap-1.5"><ChannelDot ch={chan(i.channel)} /><span className="truncate">{i.title}</span></span>
                </button>
              ))}
            </div>
          );
        })}
      </nav>
      {current && <Editor key={current.id} item={current} ch={chan(current.channel)} canEdit={canEdit} />}
      <aside className="rounded-xl border border-dashed border-line p-4 max-xl:hidden">
        <p className="text-[11px] uppercase tracking-[0.18em] text-ink-3">claude</p>
        <div className="mt-2 flex gap-1 text-sm">
          {["write", "improve", "repurpose"].map((t) => <span key={t} className="rounded-md px-2 py-1 text-ink-3">{t}</span>)}
        </div>
        <p className="mt-3 text-xs text-ink-3">draft hooks, script, caption and shots, sharpen and tighten, repurpose to carousel / reel / linkedin. arrives with the ai step.</p>
      </aside>
    </div>
  );
}

function Editor({ item, ch, canEdit }: { item: Item; ch?: Ch; canEdit: boolean }) {
  const [v, setV] = useState(item);
  const [step, setStep] = useState<Step>("brief");
  const [newHook, setNewHook] = useState("");
  const [newShot, setNewShot] = useState("");
  const { save, flush, state } = useSaver(item.id, item.updated_at);
  const [pending, start] = useTransition();
  const router = useRouter();
  const ro = !canEdit;

  const set = <K extends keyof Item>(k: K, val: Item[K]) => {
    setV((x) => ({ ...x, [k]: val }));
    save({ [k]: val } as never);
  };
  const setBrief = (k: keyof Brief, val: string) => set("brief", { ...v.brief, [k]: val });
  const setShots = (s: Shot[]) => set("shots", s);
  const filled: Record<Step, boolean> = {
    brief: !!(v.brief.goal || v.brief.audience || v.brief.notes),
    hook: !!v.hook,
    script: !!v.script,
    caption: !!v.caption,
    shots: v.shots.length > 0,
  };
  const move = (stage: Stage) => start(async () => { await flush(); await updateItem(item.id, { stage }); router.refresh(); });
  const next: Partial<Record<Stage, Stage>> = { research: "develop", develop: "film", film: "edit", edit: "scheduled" };

  return (
    <section className="min-w-0 rounded-xl border border-line bg-surface-2 p-5">
      <div className="mb-1 flex items-start justify-between gap-3">
        <input className="w-full bg-transparent font-serif text-3xl outline-none" value={v.title} disabled={ro} aria-label="title"
          onChange={(e) => { setV((x) => ({ ...x, title: e.target.value })); if (e.target.value.trim()) save({ title: e.target.value }); }} />
        {canEdit && next[v.stage] && (
          <button disabled={pending} onClick={() => move(next[v.stage]!)} className="shrink-0 rounded-md border border-line px-3 py-1 text-sm hover:bg-surface-3">
            → {next[v.stage]}
          </button>
        )}
      </div>
      <p className="mb-4 flex items-center gap-1.5 text-xs text-ink-3">
        <ChannelDot ch={ch} />{ch?.label} · {v.stage}{v.format ? ` · ${v.format}` : ""}{v.post_date ? ` · posts ${v.post_date}` : ""}
        <span className="ml-auto"><SavedLabel state={state} /></span>
      </p>

      <ol className="mb-5 flex flex-wrap gap-1 text-sm" aria-label="steps">
        {STEPS.map((s, k) => (
          <li key={s}>
            <button onClick={() => setStep(s)} aria-current={step === s ? "step" : undefined}
              className={`flex items-center gap-1.5 rounded-md px-3 py-1 ${step === s ? "bg-surface-3 text-ink" : "text-ink-3 hover:text-ink-2"}`}>
              <span className={`grid size-4 place-items-center rounded-full text-[10px] ${filled[s] ? "bg-accent text-black" : "border border-line"}`}>{filled[s] ? "✓" : k + 1}</span>
              {s}
            </button>
          </li>
        ))}
      </ol>

      {step === "brief" && (
        <div className="space-y-3">
          {([["goal", "what should this post do?"], ["audience", "who is it for?"], ["notes", "anything else: constraints, references, must-says"]] as const).map(([k, ph]) => (
            <label key={k} className="block text-xs text-ink-3">{k}
              <textarea rows={k === "notes" ? 4 : 2} className={`${input} mt-1`} disabled={ro} placeholder={ph}
                value={v.brief[k] ?? ""} onChange={(e) => setBrief(k, e.target.value)} />
            </label>
          ))}
          {v.research && (
            <details className="text-xs text-ink-3"><summary className="cursor-pointer">research notes</summary>
              <p className="mt-2 whitespace-pre-wrap text-ink-2">{v.research}</p></details>
          )}
        </div>
      )}

      {step === "hook" && (
        <div className="space-y-3">
          <label className="block text-xs text-ink-3">the hook
            <textarea rows={2} className={`${input} mt-1 text-base`} disabled={ro} value={v.hook ?? ""} placeholder="first line / first second. make it impossible to scroll past."
              onChange={(e) => set("hook", e.target.value || null)} />
          </label>
          <div>
            <p className="mb-1 text-xs text-ink-3">options ({v.hooks.length})</p>
            <ul className="space-y-1">
              {v.hooks.map((h, k) => (
                <li key={k} className="flex items-start justify-between gap-3 rounded-md border border-line px-3 py-2 text-sm">
                  <span className={h === v.hook ? "text-accent" : ""}>{h}</span>
                  {canEdit && (
                    <span className="flex shrink-0 gap-2 text-xs">
                      <button className="text-ink-2 hover:text-ink" onClick={() => set("hook", h)}>use</button>
                      <button className="text-ink-3 hover:text-bad" onClick={() => set("hooks", v.hooks.filter((_, j) => j !== k))}>✕</button>
                    </span>
                  )}
                </li>
              ))}
            </ul>
            {canEdit && (
              <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (newHook.trim()) { set("hooks", [...v.hooks, newHook.trim()]); setNewHook(""); } }}>
                <input className={input} placeholder="add a hook option" value={newHook} onChange={(e) => setNewHook(e.target.value)} />
                <button className="rounded-md border border-line px-3 text-sm">add</button>
              </form>
            )}
          </div>
        </div>
      )}

      {step === "script" && (
        <textarea rows={14} className={`${input} font-mono text-[13px] leading-relaxed`} disabled={ro} aria-label="script"
          placeholder={v.format === "carousel" ? "slide 1: …\nslide 2: …" : "beat by beat: what's on screen, what's said, what's written"}
          value={v.script ?? ""} onChange={(e) => set("script", e.target.value || null)} />
      )}

      {step === "caption" && (
        <div className="grid gap-4 md:grid-cols-[1fr_220px]">
          <div>
            <textarea rows={10} className={input} disabled={ro} aria-label="caption" value={v.caption ?? ""} onChange={(e) => set("caption", e.target.value || null)} />
            <p className="mt-1 text-xs text-ink-3 tabular">{(v.caption ?? "").length} / 2200</p>
          </div>
          <ul className="space-y-1.5 text-xs">
            {checkCaption(v.caption).map((c) => (
              <li key={c.key} className="flex gap-2">
                <span className={c.ok ? "text-good" : "text-bad"} aria-label={c.ok ? "pass" : "fail"}>{c.ok ? "✓" : "✕"}</span>
                <span><span className="text-ink-2">{c.label}</span><br /><span className="text-ink-3">{c.detail}</span></span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {step === "shots" && (
        <div>
          {v.shots.length === 0 && <p className="mb-2 text-sm text-ink-3">no shots yet.</p>}
          <ul className="space-y-1">
            {v.shots.map((s, k) => (
              <li key={k} className="flex items-center gap-2 rounded-md border border-line px-3 py-1.5 text-sm">
                <input type="checkbox" checked={s.done} disabled={ro} className="accent-[var(--color-accent)]" aria-label="shot done"
                  onChange={() => setShots(v.shots.map((x, j) => (j === k ? { ...x, done: !x.done } : x)))} />
                <input className="flex-1 bg-transparent outline-none" value={s.text} disabled={ro} aria-label={`shot ${k + 1}`}
                  onChange={(e) => setShots(v.shots.map((x, j) => (j === k ? { ...x, text: e.target.value } : x)))} />
                {canEdit && <button className="text-xs text-ink-3 hover:text-bad" onClick={() => setShots(v.shots.filter((_, j) => j !== k))} aria-label="remove shot">✕</button>}
              </li>
            ))}
          </ul>
          {canEdit && (
            <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (newShot.trim()) { setShots([...v.shots, { text: newShot.trim(), done: false }]); setNewShot(""); } }}>
              <input className={input} placeholder="add a shot" value={newShot} onChange={(e) => setNewShot(e.target.value)} />
              <button className="rounded-md border border-line px-3 text-sm">add</button>
            </form>
          )}
        </div>
      )}
    </section>
  );
}
