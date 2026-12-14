"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createItem, deleteItem } from "@/app/(app)/planner/actions";
import type { Ch, Item } from "./types";
import { useSaver, SavedLabel } from "./use-saver";
import { channelOptions, formatOptions, input, pillarOptions, Select, stageOptions } from "./fields";

type Props = {
  channels: Ch[];
  canEdit: boolean;
  defaultChannel: string;
  /** an existing item to edit, or a date to create a new one on */
  target: { item: Item } | { newOn: string | null } | null;
  onClose: () => void;
};

export function ItemDialog(p: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (p.target && !d.open) d.showModal();
    if (!p.target && d.open) d.close();
  }, [p.target]);

  return (
    <dialog
      ref={ref}
      onClose={p.onClose}
      onClick={(e) => e.target === ref.current && ref.current?.close()}
      className="m-auto w-[min(560px,92vw)] rounded-xl border border-line bg-surface-2 p-0 text-ink backdrop:bg-black/60"
    >
      {p.target && ("item" in p.target ? <EditForm key={p.target.item.id} item={p.target.item} {...p} /> : <NewForm {...p} on={p.target.newOn} />)}
    </dialog>
  );
}

function EditForm({ item, channels, canEdit, onClose }: Props & { item: Item }) {
  const [v, setV] = useState(item);
  const { save, flush, state } = useSaver(item.id, item.updated_at);
  const [pending, start] = useTransition();
  const router = useRouter();
  const set = <K extends keyof Item>(k: K, val: Item[K]) => {
    setV((x) => ({ ...x, [k]: val }));
    if (k === "title" && !String(val).trim()) return;
    save({ [k]: val } as never);
  };
  const ro = !canEdit;

  return (
    <div className="space-y-4 p-5">
      <div className="flex items-start justify-between gap-3">
        <input
          className="w-full bg-transparent font-serif text-2xl outline-none"
          value={v.title}
          disabled={ro}
          aria-label="title"
          onChange={(e) => set("title", e.target.value)}
        />
        <button onClick={async () => { await flush(); onClose(); }} className="text-ink-3 hover:text-ink" aria-label="close">✕</button>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Select label="channel" value={v.channel} options={channelOptions(channels)} disabled={ro} onChange={(x) => x && set("channel", x)} />
        <Select label="stage" value={v.stage} options={stageOptions} disabled={ro} onChange={(x) => x && set("stage", x as Item["stage"])} />
        <Select label="format" value={v.format} options={formatOptions} disabled={ro} allowEmpty="—" onChange={(x) => set("format", x as Item["format"])} />
        <Select label="pillar" value={v.pillar} options={pillarOptions} disabled={ro} allowEmpty="—" onChange={(x) => set("pillar", x as Item["pillar"])} />
        <label className="block text-xs text-ink-3">post date
          <input type="date" className={`${input} mt-1`} disabled={ro} value={v.post_date ?? ""} onChange={(e) => set("post_date", e.target.value || null)} />
        </label>
        <label className="block text-xs text-ink-3">film date
          <input type="date" className={`${input} mt-1`} disabled={ro} value={v.film_date ?? ""} onChange={(e) => set("film_date", e.target.value || null)} />
        </label>
      </div>
      <label className="block text-xs text-ink-3">notes
        <textarea rows={4} className={`${input} mt-1`} disabled={ro} value={v.notes ?? ""} onChange={(e) => set("notes", e.target.value || null)} />
      </label>
      {v.media_id && <p className="text-xs text-ink-3">linked to a live post · <a className="text-accent" href={`/posts/${v.media_id}`}>audit</a></p>}
      <div className="flex items-center justify-between border-t border-line pt-3">
        <SavedLabel state={state} />
        <div className="flex gap-3 text-sm">
          <a href={`/planner?tab=develop&item=${item.id}`} className="text-ink-2 hover:text-ink">open in develop →</a>
          {canEdit && (
            <button
              disabled={pending}
              className="text-bad hover:underline"
              onClick={() => {
                if (!confirm(`delete “${v.title}”?`)) return;
                start(async () => { await deleteItem(item.id); onClose(); router.refresh(); });
              }}
            >
              delete
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function NewForm({ channels, defaultChannel, onClose, on }: Props & { on: string | null }) {
  const [title, setTitle] = useState("");
  const [channel, setChannel] = useState(defaultChannel === "all" ? channels[0]?.id ?? "" : defaultChannel);
  const [format, setFormat] = useState<string | null>(null);
  const [date, setDate] = useState(on ?? "");
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();

  return (
    <form
      className="space-y-4 p-5"
      onSubmit={(e) => {
        e.preventDefault();
        setErr(null);
        start(async () => {
          const r = await createItem({
            title, channel, format: format as Item["format"], post_date: date || null,
            stage: date ? "develop" : "idea",
          });
          if (!r.ok) return setErr(r.error);
          onClose();
          router.refresh();
        });
      }}
    >
      <div className="flex items-start justify-between">
        <h2 className="font-serif text-2xl">new item{on ? ` · ${on}` : ""}</h2>
        <button type="button" onClick={onClose} className="text-ink-3 hover:text-ink" aria-label="close">✕</button>
      </div>
      <input autoFocus required className={input} placeholder="what's the post?" value={title} onChange={(e) => setTitle(e.target.value)} />
      <div className="grid grid-cols-3 gap-3">
        <Select label="channel" value={channel} options={channelOptions(channels)} onChange={(x) => x && setChannel(x)} />
        <Select label="format" value={format} options={formatOptions} allowEmpty="—" onChange={setFormat} />
        <label className="block text-xs text-ink-3">post date
          <input type="date" className={`${input} mt-1`} value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
      </div>
      <p className="text-xs text-ink-3">{date ? "dated items start in develop." : "undated items start as ideas."}</p>
      {err && <p className="text-sm text-bad">{err}</p>}
      <div className="flex justify-end">
        <button disabled={pending || !title.trim()} className="rounded-md bg-accent px-4 py-1.5 text-sm font-medium text-black disabled:opacity-50">
          {pending ? "adding…" : "add"}
        </button>
      </div>
    </form>
  );
}
