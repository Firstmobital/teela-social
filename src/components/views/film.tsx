"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateItem } from "@/app/(app)/planner/actions";
import type { Item, Shot } from "@/components/planner/types";
import { useSaver } from "@/components/planner/use-saver";
import { type Acc, accOf, parse, sd, useToast } from "@/components/ui/kit";
import { ItemDialog, type Draft } from "./item-dialog";

export function Film({ plan, accs, cur, canEdit }: { plan: Item[]; accs: Acc[]; cur: string; canEdit: boolean }) {
  const [draft, setDraft] = useState<Draft | null>(null);
  const xs = plan.filter((p) => p.stage === "film" && (cur === "all" || p.channel === cur)).sort((a, b) => (a.film_date ?? "9").localeCompare(b.film_date ?? "9"));
  return (
    <section>
      <div className="vh"><div><h1>film</h1><p>shot lists for everything that&apos;s ready to shoot. tick as you go.</p></div></div>
      <div className="plats">
        {xs.length ? xs.map((p) => <FilmCard key={p.id} p={p} accs={accs} canEdit={canEdit} onOpen={() => setDraft(p)} />) : <p className="empty">nothing ready to film.</p>}
      </div>
      <ItemDialog draft={draft} accs={accs} canEdit={canEdit} onClose={() => setDraft(null)} />
    </section>
  );
}

function FilmCard({ p, accs, canEdit, onOpen }: { p: Item; accs: Acc[]; canEdit: boolean; onOpen: () => void }) {
  const [shots, setShots] = useState<Shot[]>(p.shots);
  const { save, flush } = useSaver(p.id, p.updated_at, 300);
  const [pending, start] = useTransition();
  const router = useRouter();
  const toast = useToast();
  const dn = shots.filter((s) => s.done).length;
  return (
    <div className="card">
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
        <div><b onClick={onOpen} style={{ cursor: "pointer", fontWeight: 600 }}>{p.title}</b><br /><small className="muted">{accOf(accs, p.channel).name} · {p.format ?? "—"} · film {p.film_date ? sd(parse(p.film_date)) : "day not set"}</small></div>
        <span className="pill">{dn}/{shots.length}</span>
      </div>
      <div style={{ margin: "10px 0" }}>
        {shots.length ? shots.map((s, i) => (
          <label key={i} className="shot">
            <input type="checkbox" checked={s.done} disabled={!canEdit} onChange={() => { const n = shots.map((x, j) => (j === i ? { ...x, done: !x.done } : x)); setShots(n); save({ shots: n }); }} />
            <span>{s.text}</span>
          </label>
        )) : <p className="empty">no shot list yet. add one in develop.</p>}
      </div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button onClick={() => router.push(`/develop?item=${p.id}&step=4`)}>shot list</button>
        {canEdit && <button className="pri" disabled={pending} onClick={() => start(async () => { await flush(); await updateItem(p.id, { stage: "edit" }); toast("moved to edit"); router.refresh(); })}>filmed → edit</button>}
      </div>
    </div>
  );
}
