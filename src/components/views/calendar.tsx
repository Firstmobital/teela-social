"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { assignItem, linkMedia, updateItem } from "@/app/(app)/planner/actions";
import type { Item, LinkSuggestion } from "@/components/planner/types";
import type { Stage } from "@/lib/db/types";
import { type Acc, type LivePost, accOf, addDaysS, FMT, FMTC, parse, POSTED_C, sd, ST, STC, todayS, useToast } from "@/components/ui/kit";
import { ItemDialog, type Draft } from "./item-dialog";

type Mode = "cal" | "pipe" | "list";
const WD = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
const dow = (s: string) => (new Date(s + "T00:00:00Z").getUTCDay() + 6) % 7;
const monthLabel = (ym: string) => new Date(ym + "-15T00:00:00Z").toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });
const shiftMonth = (ym: string, n: number) => { const d = new Date(ym + "-01T00:00:00Z"); d.setUTCMonth(d.getUTCMonth() + n); return d.toISOString().slice(0, 7); };
/** Same day next month (clamped to the month's last day). */
const sameDayNextMonth = (ds: string, from: string) => {
  const base = ds > from ? ds : from;
  const ym = shiftMonth(base.slice(0, 7), 1), day = Number(base.slice(8));
  const last = new Date(Date.UTC(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0)).getUTCDate();
  return `${ym}-${String(Math.min(day, last)).padStart(2, "0")}`;
};

export function Calendar({ plan, posts, accs, cur, canEdit, suggestions, openId }: {
  plan: Item[]; posts: LivePost[]; accs: Acc[]; cur: string; canEdit: boolean; suggestions: LinkSuggestion[]; openId: string | null;
}) {
  const q = (useSearchParams().get("q") ?? "").trim().toLowerCase();
  const router = useRouter();
  const toast = useToast();
  const [, start] = useTransition();
  const t = todayS();
  const [mode, setMode] = useState<Mode>("cal");
  const [fa, setFa] = useState("");
  const [fs, setFs] = useState("");
  const [month, setMonth] = useState(t.slice(0, 7));
  const [draft, setDraft] = useState<Draft | null>(() => (openId ? plan.find((p) => p.id === openId) ?? null : null));
  const [dragId, setDragId] = useState<string | null>(null);
  const [overCol, setOverCol] = useState<string | null>(null);
  const [overDay, setOverDay] = useState<string | null>(null);
  const [moved, setMoved] = useState<Record<string, string>>({});
  const dateOf = (p: Item) => moved[p.id] ?? p.post_date;
  const moveTo = (id: string, ds: string) => {
    const it = plan.find((x) => x.id === id);
    if (!it || dateOf(it) === ds) return;
    setMoved((m) => ({ ...m, [id]: ds }));
    start(async () => {
      const r = await updateItem(id, { post_date: ds });
      if (r.ok) { toast(`moved to ${sd(parse(ds))}`); router.refresh(); }
      else { toast(r.error); setMoved((m) => { const n = { ...m }; delete n[id]; return n; }); }
    });
  };

  let P = plan.filter((p) => (!fa || p.channel === fa) && (!fs || p.stage === fs) && (cur === "all" || p.channel === cur));
  if (q) P = P.filter((p) => (p.title + " " + (p.notes ?? "")).toLowerCase().includes(q));
  const scoped = useMemo(() => posts.filter((p) => cur === "all" || p.acct === cur), [posts, cur]);

  // stat chips
  const ws = addDaysS(t, -dow(t)), we = addDaysS(ws, 6), mStart = t.slice(0, 7) + "-01";
  const active = plan.filter((p) => p.stage !== "posted");
  const thisWk = plan.filter((p) => p.post_date && p.post_date >= ws && p.post_date <= we);
  const over = active.filter((p) => p.post_date && p.post_date < t);
  const postedN = posts.filter((p) => p.ds >= mStart).length
    + plan.filter((p) => p.stage === "posted" && !p.media_id && (p.post_date ?? "") >= mStart && !accOf(accs, p.channel).ig).length;
  const stats: [string, number, string, boolean?][] = [
    ["◎", active.length, "in pipeline"], ["▤", thisWk.length, "posting this week"], ["●", plan.filter((p) => p.stage === "film").length, "ready to film"],
    ["△", over.length, "overdue", over.length > 0], ["✓", postedN, "posted this month"],
  ];

  const open = (p: Item) => setDraft(p);
  const notPosted = plan
    .filter((p) => p.post_date && p.post_date < t && p.stage !== "posted" && !p.media_id && (cur === "all" || p.channel === cur))
    .sort((a, b) => (a.post_date ?? "").localeCompare(b.post_date ?? ""));
  const newOn = (ds: string) => canEdit && setDraft({ post_date: ds, stage: "develop", channel: cur === "all" ? "teela" : cur, format: "carousel", pillar: "luna" });
  // colour by format; anything posted turns green
  const chip = (p: Item) => {
    const posted = p.stage === "posted" || !!p.media_id;
    const c = posted ? POSTED_C : FMTC[p.format ?? "carousel"];
    return (
      <div key={p.id} className="ch fmt" title={`${p.title} · ${p.format ?? "—"} · ${p.stage}${canEdit ? " · drag to move" : ""}`} onClick={(e) => { e.stopPropagation(); open(p); }}
        draggable={canEdit}
        onDragStart={(e) => { e.stopPropagation(); e.dataTransfer.setData("text/plain", p.id); e.dataTransfer.effectAllowed = "move"; setDragId(p.id); }}
        onDragEnd={() => { setDragId(null); setOverDay(null); }}
        style={{ ["--c" as string]: c, borderLeftColor: c, opacity: dragId === p.id ? 0.4 : 1 }}>
        <span>{posted ? "✓ " : p.format === "reel" ? "▶ " : ""}{p.title}</span>
      </div>
    );
  };

  // month grid (monday-start, stops after the 5th week if the 6th is all next month)
  const first = month + "-01";
  const gridStart = addDaysS(first, -dow(first));
  const L = fs && fs !== "posted" ? [] : scoped.filter((p) => !fa || p.acct === fa);
  const cells: string[] = [];
  for (let i = 0; i < 42; i++) { const ds = addDaysS(gridStart, i); if (i === 35 && !ds.startsWith(month)) break; cells.push(ds); }

  return (
    <section>
      <div className="vh">
        <div><h1>content calendar</h1><p>plan, schedule and track everything. posted instagram content shows up on its own. drag a post to move it to another day.</p></div>
        {canEdit && <button className="pri" onClick={() => setDraft({ stage: "develop", post_date: t, channel: cur === "all" ? "teela" : cur, format: "carousel", pillar: "luna" })}>+ new post</button>}
      </div>
      <div className="stats">{stats.map(([i, n, l, w]) => <div key={l} className={`stat${w ? " warn" : ""}`}>{i} <b>{n}</b>{l}</div>)}</div>

      {canEdit && suggestions.length > 0 && (
        <div className="card" style={{ marginBottom: 14 }}>
          <h3 style={{ fontSize: 20 }}>looks like these went live</h3>
          {suggestions.map((s) => (
            <div key={s.itemId + s.mediaId} className="ctrl" style={{ marginBottom: 6 }}>
              <span style={{ fontSize: 14 }}><span className="dot" style={{ background: accOf(accs, s.channel).c }} /> “{s.itemTitle}” ↔ <span className="muted">{s.mediaTitle} · {sd(parse(s.day))}</span></span>
              <button className="ai" onClick={() => start(async () => { const r = await linkMedia(s.itemId, s.mediaId); if (r.ok) { toast("linked · marked posted"); router.refresh(); } else toast(r.error); })}>link → posted</button>
            </div>
          ))}
        </div>
      )}

      {notPosted.length > 0 && (
        <div className="card" style={{ marginBottom: 14 }}>
          <div className="vh" style={{ marginBottom: 8 }}>
            <h3 style={{ fontSize: 20, margin: 0 }}>not posted</h3>
            <span className="muted" style={{ fontSize: 13 }}>{notPosted.length} from past days · move them, or mark posted if they went up</span>
          </div>
          {notPosted.map((p) => <NotPostedRow key={p.id} p={p} today={t} canEdit={canEdit} onOpen={() => open(p)} />)}
        </div>
      )}

      <div className="ctrl">
        <div className="seg">
          {([["cal", "calendar"], ["pipe", "pipeline"], ["list", "list"]] as [Mode, string][]).map(([m, l]) => (
            <button key={m} className={mode === m ? "on" : ""} onClick={() => setMode(m)}>{l}</button>
          ))}
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <select value={fa} onChange={(e) => setFa(e.target.value)} style={{ width: "auto" }} aria-label="account filter">
            <option value="">all accounts</option>{accs.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
          <select value={fs} onChange={(e) => setFs(e.target.value)} style={{ width: "auto" }} aria-label="status filter">
            <option value="">all stages</option>{ST.map((s) => <option key={s}>{s}</option>)}
          </select>
        </div>
      </div>

      {mode === "cal" && (
        <div>
          <div className="ctrl">
            <div className="mnav">
              <button onClick={() => setMonth(shiftMonth(month, -1))} aria-label="previous month">‹</button>
              <h2>{monthLabel(month)}</h2>
              <button onClick={() => setMonth(shiftMonth(month, 1))} aria-label="next month">›</button>
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <select value={month} onChange={(e) => setMonth(e.target.value)} aria-label="month" style={{ width: "auto", minHeight: 36 }}>
                {Array.from({ length: 19 }, (_, i) => shiftMonth(t.slice(0, 7), i - 6)).concat(month).filter((m, i, a) => a.indexOf(m) === i).sort().map((m) => (
                  <option key={m} value={m}>{monthLabel(m)}</option>
                ))}
              </select>
              <button onClick={() => setMonth(t.slice(0, 7))}>today</button>
            </div>
          </div>
          <div className="grid">
            {WD.map((d) => <div key={d} className="dh">{d}</div>)}
            {cells.map((ds) => {
              const items = [
                ...P.filter((p) => dateOf(p) === ds).map(chip),
                ...L.filter((p) => p.ds === ds).map((p) => (
                  <Link key={p.id} href={`/posts/${p.id}`} className="ch fmt" title={`${p.title} · live on instagram`} onClick={(e) => e.stopPropagation()} style={{ ["--c" as string]: POSTED_C, borderLeftColor: POSTED_C }}>
                    <span>✓ {p.title}</span>
                  </Link>
                )),
              ];
              return (
                <div key={ds} className={`cell${ds.startsWith(month) ? "" : " out"}${ds === t ? " now" : ""}${overDay === ds && dragId ? " drop" : ""}`} onClick={() => newOn(ds)}
                  onDragOver={(e) => { if (canEdit && dragId) { e.preventDefault(); e.dataTransfer.dropEffect = "move"; if (overDay !== ds) setOverDay(ds); } }}
                  onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOverDay((d) => (d === ds ? null : d)); }}
                  onDrop={(e) => { e.preventDefault(); const id = e.dataTransfer.getData("text/plain"); setDragId(null); setOverDay(null); if (id) moveTo(id, ds); }}>
                  <span className="n">{Number(ds.slice(8))}</span>
                  {items.slice(0, 3)}
                  {items.length > 3 && <div className="more">+{items.length - 3} more</div>}
                </div>
              );
            })}
          </div>
          <div className="legend">
            {FMT.map((f) => <span key={f}><i style={{ background: FMTC[f] }} />{f}</span>)}
            <span><i style={{ background: POSTED_C }} />✓ posted / live on instagram</span>
          </div>
        </div>
      )}

      {mode === "pipe" && (
        <div className="board">
          {ST.map((s) => {
            const xs = P.filter((p) => p.stage === s);
            return (
              <div key={s} className={`col${overCol === s && dragId ? " drop" : ""}`}
                onDragOver={(e) => { if (canEdit && dragId) { e.preventDefault(); setOverCol(s); } }}
                onDragLeave={() => setOverCol((c) => (c === s ? null : c))}
                onDrop={(e) => {
                  e.preventDefault();
                  const id = e.dataTransfer.getData("text/plain");
                  setDragId(null); setOverCol(null);
                  const it = plan.find((x) => x.id === id);
                  if (it && it.stage !== s) start(async () => { const r = await updateItem(id, { stage: s as Stage }); if (r.ok) { toast("moved to " + s); router.refresh(); } else toast(r.error); });
                }}>
                <h3>{s}<small>{xs.length}</small></h3>
                {xs.map((p) => (
                  <div key={p.id} className="kc" draggable={canEdit} onClick={() => open(p)}
                    onDragStart={(e) => { e.dataTransfer.setData("text/plain", p.id); setDragId(p.id); }} onDragEnd={() => { setDragId(null); setOverCol(null); }}
                    style={{ opacity: dragId === p.id ? 0.4 : 1 }}>
                    <b>{p.title}</b>
                    <small><span className="dot" style={{ background: accOf(accs, p.channel).c }} />{accOf(accs, p.channel).name} · {p.format ?? "—"}{p.post_date ? " · " + sd(parse(p.post_date)) : ""}</small>
                  </div>
                ))}
                {!xs.length && <p className="empty">empty</p>}
              </div>
            );
          })}
        </div>
      )}

      {mode === "list" && (
        <div className="card scroll">
          <table className="stack">
            <thead><tr><th>post</th><th>account</th><th>format</th><th>stage</th><th>date</th></tr></thead>
            <tbody>
              {P.length ? [...P].sort((a, b) => (a.post_date ?? "9").localeCompare(b.post_date ?? "9")).map((p) => (
                <tr key={p.id} style={{ cursor: "pointer" }} onClick={() => open(p)}>
                  <td data-l="post">{p.title}</td>
                  <td data-l="account">{accOf(accs, p.channel).name}</td>
                  <td data-l="format">{p.format ?? "—"}</td>
                  <td data-l="stage"><span className="pill"><span className="dot" style={{ background: STC[p.stage] }} />{p.stage}</span></td>
                  <td data-l="date" style={{ color: p.post_date && p.post_date < t && p.stage !== "posted" ? "var(--rust)" : undefined }}>{p.post_date ? sd(parse(p.post_date)) : "–"}</td>
                </tr>
              )) : <tr><td colSpan={5} className="empty">nothing planned</td></tr>}
            </tbody>
          </table>
        </div>
      )}

      <ItemDialog draft={draft} accs={accs} canEdit={canEdit} onClose={() => setDraft(null)} />
    </section>
  );
}

function NotPostedRow({ p, today, canEdit, onOpen }: { p: Item; today: string; canEdit: boolean; onOpen: () => void }) {
  const [date, setDate] = useState(today);
  const [pending, start] = useTransition();
  const router = useRouter();
  const toast = useToast();
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, msg: string) =>
    start(async () => { const r = await fn(); if (r.ok) { toast(msg); router.refresh(); } else toast(r.error ?? "failed"); });
  const next = sameDayNextMonth(p.post_date!, today);
  const c = FMTC[p.format ?? "carousel"];
  return (
    <div className="setrow">
      <span style={{ display: "flex", gap: 8, alignItems: "center", flex: "1 1 260px" }}>
        <span className="dot" style={{ background: c }} />
        <span>
          <b onClick={onOpen} style={{ cursor: "pointer", fontWeight: 500 }}>{p.title}</b><br />
          <small className="muted">{p.format ?? "—"} · was {sd(parse(p.post_date!))}</small>
          {p.brief?.link && <> · <a href={p.brief.link} target="_blank" rel="noopener noreferrer" style={{ color: "var(--rust)", fontSize: 12.5 }}>open ↗</a></>}
        </span>
      </span>
      {canEdit && (
        <span className="acts">
          <input type="date" value={date} min={today} onChange={(e) => setDate(e.target.value)} aria-label={`new date for ${p.title}`} style={{ minHeight: 36 }} />
          <button disabled={pending || !date} onClick={() => run(() => assignItem(p.id, date), `moved to ${sd(parse(date))}`)}>move</button>
          <button disabled={pending} onClick={() => run(() => assignItem(p.id, next), `moved to ${sd(parse(next))}`)}>next month</button>
          <button disabled={pending} onClick={() => run(() => updateItem(p.id, { stage: "posted" }), "marked posted")}>mark posted</button>
          <button className="linkbtn" disabled={pending} onClick={() => run(() => updateItem(p.id, { post_date: null, stage: "idea" }), "back in ideas")}>back to ideas</button>
        </span>
      )}
    </div>
  );
}
