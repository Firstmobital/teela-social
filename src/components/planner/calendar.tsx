"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { STAGES, type Stage } from "@/lib/db/types";
import { linkMedia, updateItem } from "@/app/(app)/planner/actions";
import { STAGE_COLOR, type Ch, type Item, type LinkSuggestion, type PostedChip } from "./types";
import { ItemDialog } from "./item-dialog";
import { ChannelDot } from "./fields";

type View = "calendar" | "pipeline" | "list";

const DOW = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];

function addDays(ymd: string, n: number) {
  return new Date(Date.parse(ymd + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
}
function mondayOf(ymd: string) {
  const dow = (new Date(ymd + "T00:00:00Z").getUTCDay() + 6) % 7;
  return addDays(ymd, -dow);
}
function monthLabel(ym: string) {
  return new Date(ym + "-01T00:00:00Z").toLocaleString("en", { month: "long", year: "numeric", timeZone: "UTC" }).toLowerCase();
}
function shiftMonth(ym: string, n: number) {
  const d = new Date(ym + "-01T00:00:00Z");
  d.setUTCMonth(d.getUTCMonth() + n);
  return d.toISOString().slice(0, 7);
}

export function Calendar(p: {
  items: Item[]; channels: Ch[]; posted: PostedChip[]; suggestions: LinkSuggestion[];
  month: string; today: string; canEdit: boolean; defaultChannel: string; openItem: string | null;
}) {
  const router = useRouter();
  const params = useSearchParams();
  const [view, setView] = useState<View>((params.get("view") as View) || "calendar");
  const [chFilter, setChFilter] = useState<string>(p.defaultChannel);
  const [stageFilter, setStageFilter] = useState<Stage | "all">("all");
  const initial = p.openItem ? p.items.find((i) => i.id === p.openItem) : undefined;
  const [target, setTarget] = useState<{ item: Item } | { newOn: string | null } | null>(initial ? { item: initial } : null);
  const [pending, start] = useTransition();
  const [dragId, setDragId] = useState<string | null>(null);
  const [linkErr, setLinkErr] = useState<string | null>(null);
  const chan = (id: string) => p.channels.find((c) => c.id === id);

  const items = useMemo(
    () => p.items.filter((i) => (chFilter === "all" || i.channel === chFilter) && (stageFilter === "all" || i.stage === stageFilter)),
    [p.items, chFilter, stageFilter],
  );
  const posted = p.posted.filter((m) => chFilter === "all" || m.channel === chFilter);

  // stat chips (always over the channel filter, not the stage filter)
  const scope = p.items.filter((i) => chFilter === "all" || i.channel === chFilter);
  const weekStart = mondayOf(p.today), weekEnd = addDays(weekStart, 6);
  const thisMonth = p.today.slice(0, 7);
  const stats = [
    { label: "in pipeline", n: scope.filter((i) => !["idea", "posted"].includes(i.stage)).length },
    { label: "posting this week", n: scope.filter((i) => i.post_date && i.post_date >= weekStart && i.post_date <= weekEnd && i.stage !== "posted").length },
    { label: "ready to film", n: scope.filter((i) => i.stage === "film").length },
    { label: "overdue", n: scope.filter((i) => i.post_date && i.post_date < p.today && i.stage !== "posted").length, warn: true },
    { label: "posted this month", n: scope.filter((i) => i.stage === "posted" && i.post_date?.startsWith(thisMonth)).length },
  ];

  const moveStage = (id: string, stage: Stage) =>
    start(async () => {
      const r = await updateItem(id, { stage });
      if (r.ok) router.refresh();
    });

  const goMonth = (ym: string) => {
    const u = new URLSearchParams(params);
    u.set("m", ym);
    router.push(`/planner?${u.toString()}`);
  };

  // month grid: monday-start weeks covering the month
  const first = p.month + "-01";
  const gridStart = mondayOf(first);
  const lastDay = addDays(shiftMonth(p.month, 1) + "-01", -1);
  const gridEnd = addDays(mondayOf(lastDay), 6);
  const days: string[] = [];
  for (let d = gridStart; d <= gridEnd; d = addDays(d, 1)) days.push(d);

  return (
    <div className={pending ? "opacity-80" : ""}>
      <div className="mb-4 flex flex-wrap gap-2">
        {stats.map((s) => (
          <span key={s.label} className={`rounded-full border px-3 py-1 text-xs tabular ${s.warn && s.n ? "border-bad/50 text-bad" : "border-line text-ink-2"}`}>
            <span className="text-ink">{s.n}</span> {s.label}
          </span>
        ))}
      </div>

      {p.canEdit && p.suggestions.length > 0 && (
        <div className="mb-4 space-y-2 rounded-xl border border-accent/40 bg-accent/5 p-4">
          <p className="text-sm text-ink">looks like these went live. link them?</p>
          {p.suggestions.map((s) => (
            <div key={s.itemId + s.mediaId} className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="text-ink-2">
                <ChannelDot ch={chan(s.channel)} /> “{s.itemTitle}” ↔ <span className="text-ink">{s.mediaTitle}</span> · {s.day}
              </span>
              <button
                className="rounded-md bg-accent px-3 py-1 text-xs font-medium text-black"
                onClick={() => start(async () => {
                  setLinkErr(null);
                  const r = await linkMedia(s.itemId, s.mediaId);
                  if (r.ok) router.refresh(); else setLinkErr(r.error);
                })}
              >
                link → posted
              </button>
            </div>
          ))}
          {linkErr && <p className="text-xs text-bad">{linkErr}</p>}
        </div>
      )}

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg border border-line p-0.5 text-sm" role="tablist" aria-label="view">
          {(["calendar", "pipeline", "list"] as View[]).map((v) => (
            <button key={v} role="tab" aria-selected={view === v} onClick={() => setView(v)}
              className={`rounded-md px-3 py-1 ${view === v ? "bg-surface-3 text-ink" : "text-ink-3 hover:text-ink-2"}`}>{v}</button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <select aria-label="channel filter" value={chFilter} onChange={(e) => setChFilter(e.target.value)} className="rounded-md border border-line bg-surface-2 px-2 py-1">
            <option value="all">all channels</option>
            {p.channels.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
          </select>
          <select aria-label="stage filter" value={stageFilter} onChange={(e) => setStageFilter(e.target.value as Stage | "all")} className="rounded-md border border-line bg-surface-2 px-2 py-1">
            <option value="all">all stages</option>
            {STAGES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          {p.canEdit && (
            <button onClick={() => setTarget({ newOn: null })} className="rounded-md bg-accent px-3 py-1 font-medium text-black">+ new</button>
          )}
        </div>
      </div>

      {view === "calendar" && (
        <div>
          <div className="mb-2 flex items-center gap-3">
            <button onClick={() => goMonth(shiftMonth(p.month, -1))} className="px-2 text-ink-3 hover:text-ink" aria-label="previous month">←</button>
            <h2 className="w-44 text-center font-serif text-2xl">{monthLabel(p.month)}</h2>
            <button onClick={() => goMonth(shiftMonth(p.month, 1))} className="px-2 text-ink-3 hover:text-ink" aria-label="next month">→</button>
            {p.month !== thisMonth && <button onClick={() => goMonth(thisMonth)} className="text-xs text-ink-3 hover:text-ink">today</button>}
          </div>
          <div className="grid grid-cols-7 overflow-hidden rounded-xl border border-line text-xs">
            {DOW.map((d) => <div key={d} className="border-b border-line bg-surface-2 px-2 py-1.5 text-ink-3">{d}</div>)}
            {days.map((d) => {
              const inMonth = d.startsWith(p.month);
              const its = items.filter((i) => i.post_date === d);
              const live = posted.filter((m) => m.day === d);
              return (
                <div
                  key={d}
                  className={`group relative min-h-28 border-b border-r border-line p-1.5 ${inMonth ? "bg-surface" : "bg-surface/40 text-ink-3"} ${d === p.today ? "ring-1 ring-inset ring-accent/60" : ""}`}
                  onClick={(e) => { if (p.canEdit && e.target === e.currentTarget) setTarget({ newOn: d }); }}
                >
                  <span className={`pointer-events-none text-[11px] ${d === p.today ? "text-accent" : "text-ink-3"}`}>{Number(d.slice(8))}</span>
                  <div className="mt-1 space-y-1">
                    {its.map((i) => (
                      <button key={i.id} onClick={() => setTarget({ item: i })}
                        className="block w-full truncate rounded px-1.5 py-0.5 text-left text-[11px] text-ink hover:brightness-125"
                        style={{ background: STAGE_COLOR[i.stage] + "33", borderLeft: `3px solid ${chan(i.channel)?.color ?? "#777"}` }}
                        title={`${i.title} · ${chan(i.channel)?.label} · ${i.stage}`}>
                        {i.title} <span className="text-ink-3">· {i.stage}</span>
                      </button>
                    ))}
                    {live.map((m) => (
                      <Link key={m.id} href={`/posts/${m.id}`}
                        className="block truncate rounded border border-good/40 px-1.5 py-0.5 text-[11px] text-good hover:bg-good/10"
                        title={`posted: ${m.title}`}>
                        ✓ posted · {m.title}
                      </Link>
                    ))}
                  </div>
                  {p.canEdit && its.length + live.length === 0 && inMonth && (
                    <span className="pointer-events-none absolute bottom-1 right-1.5 text-ink-3 opacity-0 group-hover:opacity-100">+</span>
                  )}
                </div>
              );
            })}
          </div>
          <p className="mt-2 text-xs text-ink-3">coloured edge = channel · tint and label = stage · green ✓ = live post (opens its audit){p.canEdit ? " · click an empty day to add" : ""}</p>
        </div>
      )}

      {view === "pipeline" && (
        <div className="flex gap-3 overflow-x-auto pb-2">
          {STAGES.filter((s) => stageFilter === "all" || s === stageFilter).map((s) => {
            const col = items.filter((i) => i.stage === s);
            return (
              <div
                key={s}
                className={`w-56 shrink-0 rounded-xl border bg-surface-2 p-2 ${dragId ? "border-dashed border-ink-3" : "border-line"}`}
                onDragOver={(e) => { if (p.canEdit) e.preventDefault(); }}
                onDrop={(e) => {
                  e.preventDefault();
                  const id = e.dataTransfer.getData("text/plain");
                  setDragId(null);
                  const it = p.items.find((x) => x.id === id);
                  if (it && it.stage !== s) moveStage(id, s);
                }}
              >
                <p className="mb-2 flex items-center justify-between px-1 text-xs text-ink-3">
                  <span className="flex items-center gap-1.5"><span className="size-2 rounded-sm" style={{ background: STAGE_COLOR[s] }} aria-hidden />{s}</span>
                  <span className="tabular">{col.length}</span>
                </p>
                <div className="min-h-16 space-y-1.5">
                  {col.map((i) => (
                    <div
                      key={i.id}
                      draggable={p.canEdit}
                      onDragStart={(e) => { e.dataTransfer.setData("text/plain", i.id); setDragId(i.id); }}
                      onDragEnd={() => setDragId(null)}
                      onClick={() => setTarget({ item: i })}
                      className={`cursor-pointer rounded-lg border border-line bg-surface p-2 text-sm hover:border-ink-3 ${dragId === i.id ? "opacity-40" : ""}`}
                    >
                      <p className="leading-snug">{i.title}</p>
                      <p className="mt-1 flex items-center gap-1.5 text-[11px] text-ink-3">
                        <ChannelDot ch={chan(i.channel)} />{chan(i.channel)?.label}{i.format ? ` · ${i.format}` : ""}{i.post_date ? ` · ${i.post_date.slice(5)}` : ""}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {view === "list" && (
        items.length === 0 ? (
          <p className="rounded-xl border border-line bg-surface-2 p-6 text-sm text-ink-3">nothing here yet.</p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-line bg-surface-2">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-xs text-ink-3">
                {["title", "channel", "format", "pillar", "stage", "post", "film"].map((h) => <th key={h} className="px-3 py-2 font-normal">{h}</th>)}
              </tr></thead>
              <tbody>
                {items.map((i) => (
                  <tr key={i.id} className="cursor-pointer border-t border-line hover:bg-surface-3/50" onClick={() => setTarget({ item: i })}>
                    <td className="px-3 py-2">{i.title}</td>
                    <td className="px-3 py-2 text-ink-2"><span className="flex items-center gap-1.5"><ChannelDot ch={chan(i.channel)} />{chan(i.channel)?.label}</span></td>
                    <td className="px-3 py-2 text-ink-2">{i.format ?? "—"}</td>
                    <td className="px-3 py-2 text-ink-2">{i.pillar ?? "—"}</td>
                    <td className="px-3 py-2 text-ink-2">{i.stage}</td>
                    <td className={`px-3 py-2 tabular ${i.post_date && i.post_date < p.today && i.stage !== "posted" ? "text-bad" : "text-ink-2"}`}>{i.post_date ?? "—"}</td>
                    <td className="px-3 py-2 tabular text-ink-2">{i.film_date ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}

      <ItemDialog
        channels={p.channels}
        canEdit={p.canEdit}
        defaultChannel={chFilter}
        target={target}
        onClose={() => { setTarget(null); router.refresh(); }}
      />
    </div>
  );
}
