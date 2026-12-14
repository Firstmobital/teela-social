"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateItem } from "@/app/(app)/planner/actions";
import type { Ch, Item, Shot } from "./types";
import { useSaver, SavedLabel } from "./use-saver";
import { ChannelDot, input } from "./fields";

export function Film({ items, channels, canEdit }: { items: Item[]; channels: Ch[]; canEdit: boolean }) {
  const list = items.filter((i) => i.stage === "film").sort((a, b) => (a.film_date ?? "9999").localeCompare(b.film_date ?? "9999"));
  if (!list.length) return <p className="rounded-xl border border-line bg-surface-2 p-6 text-sm text-ink-3">nothing ready to film. move an item to film from develop.</p>;
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {list.map((i) => <FilmCard key={i.id} item={i} ch={channels.find((c) => c.id === i.channel)} canEdit={canEdit} />)}
    </div>
  );
}

function FilmCard({ item, ch, canEdit }: { item: Item; ch?: Ch; canEdit: boolean }) {
  const [shots, setShots] = useState<Shot[]>(item.shots);
  const [filmDate, setFilmDate] = useState(item.film_date ?? "");
  const { save, flush, state } = useSaver(item.id, item.updated_at, 300);
  const [pending, start] = useTransition();
  const router = useRouter();
  const done = shots.filter((s) => s.done).length;
  const toggle = (k: number) => {
    const next = shots.map((s, j) => (j === k ? { ...s, done: !s.done } : s));
    setShots(next);
    save({ shots: next });
  };
  return (
    <section className="flex flex-col rounded-xl border border-line bg-surface-2 p-4">
      <h3 className="text-lg leading-snug">{item.title}</h3>
      <p className="flex items-center gap-1.5 text-xs text-ink-3"><ChannelDot ch={ch} />{ch?.label}{item.format ? ` · ${item.format}` : ""}{item.post_date ? ` · posts ${item.post_date}` : ""}</p>
      <label className="mt-3 block text-xs text-ink-3">film date
        <input type="date" className={`${input} mt-1`} disabled={!canEdit} value={filmDate}
          onChange={(e) => { setFilmDate(e.target.value); save({ film_date: e.target.value || null }); }} />
      </label>
      <p className="mt-3 text-xs text-ink-3 tabular">shots {done}/{shots.length}</p>
      {shots.length === 0 ? (
        <p className="mt-1 text-sm text-ink-3">no shot list. add one in develop.</p>
      ) : (
        <ul className="mt-1 space-y-1">
          {shots.map((s, k) => (
            <li key={k}>
              <label className="flex items-start gap-2 text-sm">
                <input type="checkbox" className="mt-1 accent-[var(--color-accent)]" checked={s.done} disabled={!canEdit} onChange={() => toggle(k)} />
                <span className={s.done ? "text-ink-3 line-through" : ""}>{s.text}</span>
              </label>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-auto flex items-center justify-between pt-4">
        <SavedLabel state={state} />
        {canEdit && (
          <button disabled={pending} className="text-sm text-accent"
            onClick={() => start(async () => { await flush(); await updateItem(item.id, { stage: "edit" }); router.refresh(); })}>
            filmed → edit
          </button>
        )}
      </div>
    </section>
  );
}
