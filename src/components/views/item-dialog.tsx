"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createItem, deleteItem, unlinkMedia, updateItem } from "@/app/(app)/planner/actions";
import type { Item } from "@/components/planner/types";
import { type Acc, FMT, PIL, ST, useToast } from "@/components/ui/kit";
import { IgPreview, igEmbedUrl } from "@/components/ui/ig-preview";

export type Draft = Partial<Item> & { id?: string };

/** The prototype's "new post / edit post" dialog. Pass a draft to open it; null closes it. */
export function ItemDialog({ draft, accs, canEdit, onClose }: { draft: Draft | null; accs: Acc[]; canEdit: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [v, setV] = useState<Draft>({});
  const [sure, setSure] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();
  const toast = useToast();
  const isNew = !draft?.id;

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (draft) { setV(draft); setSure(false); if (!d.open) d.showModal(); }
    else if (d.open) d.close();
  }, [draft]);

  const set = <K extends keyof Draft>(k: K, val: Draft[K]) => setV((x) => ({ ...x, [k]: val }));
  const fields = () => ({
    title: (v.title ?? "").trim() || "untitled",
    channel: v.channel ?? accs[0]?.id ?? "teela",
    format: (v.format ?? "carousel") as Item["format"],
    pillar: (v.pillar ?? "luna") as Item["pillar"],
    stage: (v.stage ?? "idea") as Item["stage"],
    post_date: v.post_date || null,
    film_date: v.film_date || null,
    notes: v.notes || null,
  });
  const link = (v.brief?.link ?? "").trim();
  const linkOk = !link || /^https?:\/\/\S+$/i.test(link);

  const save = (then?: (id: string) => void) =>
    start(async () => {
      if (!linkOk) return toast("links must start with https://");
      const f = fields();
      if (isNew) {
        const r = await createItem({ title: f.title, channel: f.channel, format: f.format, pillar: f.pillar, stage: f.stage, post_date: f.post_date, notes: f.notes, link: link || undefined });
        if (!r.ok) return toast(r.error);
        if (f.film_date) await updateItem(r.id, { film_date: f.film_date });
        ref.current?.close();
        toast("saved");
        router.refresh();
        then?.(r.id);
      } else {
        const r = await updateItem(v.id!, { ...f, brief: { ...(v.brief as object ?? {}), link } });
        if (!r.ok) return toast(r.error);
        ref.current?.close();
        toast("saved");
        router.refresh();
        then?.(v.id!);
      }
    });

  return (
    <dialog ref={ref} onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); if (canEdit) save(); }}>
        <h2>{isNew ? "new post" : canEdit ? "edit post" : "post"}</h2>
        <label>working title<input required value={v.title ?? ""} onChange={(e) => set("title", e.target.value)} disabled={!canEdit} /></label>
        <div className="fr">
          <label>account<select value={v.channel ?? ""} onChange={(e) => set("channel", e.target.value)} disabled={!canEdit}>{accs.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
          <label>format<select value={v.format ?? "carousel"} onChange={(e) => set("format", e.target.value as Item["format"])} disabled={!canEdit}>{FMT.map((f) => <option key={f}>{f}</option>)}</select></label>
        </div>
        <div className="fr">
          <label>pillar<select value={v.pillar ?? "luna"} onChange={(e) => set("pillar", e.target.value as Item["pillar"])} disabled={!canEdit}>{PIL.map((f) => <option key={f}>{f}</option>)}</select></label>
          <label>stage<select value={v.stage ?? "idea"} onChange={(e) => set("stage", e.target.value as Item["stage"])} disabled={!canEdit}>{ST.map((f) => <option key={f}>{f}</option>)}</select></label>
        </div>
        <div className="fr">
          <label>post date<input type="date" value={v.post_date ?? ""} onChange={(e) => set("post_date", e.target.value)} disabled={!canEdit} /></label>
          <label>film day<input type="date" value={v.film_date ?? ""} onChange={(e) => set("film_date", e.target.value)} disabled={!canEdit} /></label>
        </div>
        <label>instagram link
          <span style={{ display: "flex", gap: 8 }}>
            <input type="url" inputMode="url" placeholder="https://www.instagram.com/reel/…" value={v.brief?.link ?? ""} disabled={!canEdit}
              onChange={(e) => setV((x) => ({ ...x, brief: { ...(x.brief ?? {}), link: e.target.value } }))} />
            {link && linkOk && <a href={link} target="_blank" rel="noopener noreferrer" style={{ alignSelf: "center", color: "var(--rust)", whiteSpace: "nowrap", fontSize: 14 }}>open ↗</a>}
          </span>
          {!linkOk && <span className="err" style={{ fontSize: 12.5 }}>links must start with https://</span>}
        </label>
        {link && linkOk && igEmbedUrl(link) && <IgPreview url={link} height={260} />}
        <label>notes<textarea style={{ minHeight: 80 }} value={v.notes ?? ""} onChange={(e) => set("notes", e.target.value)} disabled={!canEdit} /></label>
        {v.media_id && (
          <p className="muted" style={{ fontSize: 13, margin: 0 }}>
            linked to a live post · <a href={`/posts/${v.media_id}`} style={{ color: "var(--rust)" }}>audit</a>
            {canEdit && (
              <> · <button type="button" className="linkbtn" disabled={pending}
                onClick={() => start(async () => { const r = await unlinkMedia(v.id!); if (r.ok) { setV((x) => ({ ...x, media_id: null, stage: "develop" })); toast("unlinked · back in develop"); router.refresh(); } else toast(r.error); })}>
                wrong post? unlink</button></>
            )}
          </p>
        )}
        <div className="da">
          <button type="button" style={{ visibility: isNew || !canEdit ? "hidden" : "visible" }} disabled={pending}
            onClick={() => {
              if (!sure) return setSure(true);
              start(async () => { await deleteItem(v.id!); ref.current?.close(); toast("deleted"); router.refresh(); });
            }}>
            {sure ? "tap again to delete" : "delete"}
          </button>
          <div>
            {canEdit && (
              <button type="button" disabled={pending}
                onClick={() => {
                  if ((v.stage ?? "idea") === "idea") setV((x) => ({ ...x, stage: "develop" }));
                  const go = (id: string) => router.push(`/develop?item=${id}`);
                  if ((v.stage ?? "idea") === "idea") {
                    start(async () => {
                      if (!linkOk) return toast("links must start with https://");
                      const f = { ...fields(), stage: "develop" as const };
                      const r = isNew ? await createItem({ ...f, link: link || undefined })
                        : await updateItem(v.id!, { ...f, brief: { ...(v.brief as object ?? {}), link } });
                      ref.current?.close();
                      router.refresh();
                      if (r.ok) go(isNew ? (r as { id: string }).id : v.id!);
                    });
                  } else save(go);
                }}>
                open in develop
              </button>
            )}
            <button type="button" onClick={() => ref.current?.close()}>cancel</button>
            {canEdit && <button className="pri" type="submit" disabled={pending}>save</button>}
          </div>
        </div>
      </form>
    </dialog>
  );
}
