"use client";

import { useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { assignItem, createItem } from "@/app/(app)/planner/actions";
import type { Item } from "@/components/planner/types";
import { type Acc, accOf, FMT, FMTC, todayS, useToast } from "@/components/ui/kit";
import { ItemDialog, type Draft } from "./item-dialog";
import { IgPreview, igEmbedUrl } from "@/components/ui/ig-preview";

/** Guess the format from an instagram link. */
export function fmtFromLink(url: string): Item["format"] {
  if (/instagram\.com\/(reels?|tv)\//i.test(url)) return "reel";
  if (/instagram\.com\/stories\//i.test(url)) return "story";
  if (/instagram\.com\/p\//i.test(url)) return "carousel";
  return null;
}
const shortLink = (url: string) => url.replace(/^https?:\/\/(www\.)?/i, "").replace(/\?.*$/, "").replace(/\/$/, "");
const firstOfNextMonth = () => { const d = new Date(todayS() + "T00:00:00Z"); d.setUTCMonth(d.getUTCMonth() + 1, 1); return d.toISOString().slice(0, 10); };

export function Ideas({ plan, accs, cur, canEdit }: { plan: Item[]; accs: Acc[]; cur: string; canEdit: boolean }) {
  const q = (useSearchParams().get("q") ?? "").trim().toLowerCase();
  const [link, setLink] = useState("");
  const [title, setTitle] = useState("");
  const [author, setAuthor] = useState("");
  const [acc, setAcc] = useState(cur === "all" ? accs[0]?.id ?? "teela" : cur);
  const [fmt, setFmt] = useState<string>("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  const toast = useToast();

  let xs = plan.filter((p) => p.stage === "idea" && !p.post_date && (cur === "all" || p.channel === cur));
  if (q) xs = xs.filter((p) => (p.title + " " + (p.brief?.link ?? "") + " " + (p.notes ?? "")).toLowerCase().includes(q));
  xs = [...xs].sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  const guessed = fmtFromLink(link.trim());

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const url = link.trim();
    if (url && !/^https?:\/\/\S+$/i.test(url)) return toast("paste the full link, starting with https://");
    if (!url && !title.trim()) return toast("paste a link or type an idea");
    const f = (fmt || guessed || "carousel") as NonNullable<Item["format"]>;
    start(async () => {
      const r = await createItem({
        title: title.trim() || (url ? `${f} idea · ${shortLink(url).split("/").pop()}` : "untitled"),
        channel: acc, format: f, stage: "idea", link: url || undefined, author: author.trim() || undefined,
      });
      if (!r.ok) return toast(r.error);
      setLink(""); setTitle(""); setFmt(""); setAuthor("");
      toast("added to ideas");
      router.refresh();
    });
  };

  return (
    <section>
      <div className="vh"><div><h1>ideas</h1><p>saw a reel you liked? paste the link (and whose it is), then put it on the calendar when you&apos;re ready. accounts you&apos;re inspired by show up in trends.</p></div></div>
      {canEdit && (
        <form className="card" onSubmit={add} style={{ display: "grid", gap: 8, marginBottom: 16 }}>
          <div className="qa" style={{ margin: 0 }}>
            <input value={link} onChange={(e) => setLink(e.target.value)} placeholder="paste an instagram link (reel or post)" aria-label="instagram link" inputMode="url" autoFocus />
            <button className="pri" disabled={pending}>{pending ? "adding…" : "add idea"}</button>
          </div>
          <div className="inline">
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="what's the idea? (optional)" aria-label="idea title" />
            <input value={author} onChange={(e) => setAuthor(e.target.value)} placeholder="inspired by @account (optional)" aria-label="inspired by account" style={{ flex: "0 1 220px" }} />
            <select value={acc} onChange={(e) => setAcc(e.target.value)} aria-label="account" style={{ flex: "0 0 auto" }}>
              {accs.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
            <select value={fmt} onChange={(e) => setFmt(e.target.value)} aria-label="format" style={{ flex: "0 0 auto" }}>
              <option value="">{guessed ? `${guessed} (from link)` : "format"}</option>
              {FMT.map((f) => <option key={f}>{f}</option>)}
            </select>
          </div>
        </form>
      )}
      <div className="plats ideas">
        {xs.length ? xs.map((p) => <IdeaCard key={p.id} p={p} accs={accs} canEdit={canEdit} onOpen={() => setDraft(p)} />)
          : <p className="empty">{q ? "no ideas match." : "no ideas yet. paste a link above."}</p>}
      </div>
      <ItemDialog draft={draft} accs={accs} canEdit={canEdit} onClose={() => setDraft(null)} />
    </section>
  );
}

function IdeaCard({ p, accs, canEdit, onOpen }: { p: Item; accs: Acc[]; canEdit: boolean; onOpen: () => void }) {
    const [pending, start] = useTransition();
    const router = useRouter();
    const toast = useToast();
    const [date, setDate] = useState(firstOfNextMonth());
    const c = FMTC[p.format ?? "carousel"];
    const url = p.brief?.link;
    return (
      <div className="card" style={{ display: "grid", gap: 8, borderLeft: `4px solid ${c}` }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "start" }}>
          <b onClick={onOpen} style={{ cursor: "pointer", fontWeight: 600, lineHeight: 1.3 }}>{p.title}</b>
          <span className="pill" style={{ background: `color-mix(in srgb,${c} 30%,var(--card))` }}>{p.format ?? "—"}</span>
        </div>
        <small className="muted"><span className="dot" style={{ background: accOf(accs, p.channel).c }} /> {accOf(accs, p.channel).name}{p.brief?.author ? <> · inspired by <a href={`https://www.instagram.com/${p.brief.author}/`} target="_blank" rel="noopener noreferrer" style={{ color: "inherit" }}>@{p.brief.author}</a></> : ""}{p.notes ? " · " + p.notes.slice(0, 60) : ""}</small>
        {url && igEmbedUrl(url) && <IgPreview url={url} />}
        {url ? (
          <a href={url} target="_blank" rel="noopener noreferrer" style={{ color: "var(--rust)", fontSize: 13, overflowWrap: "anywhere" }}>
            {igEmbedUrl(url) ? <span className="muted">{shortLink(url)}</span> : <>open ↗ <span className="muted">{shortLink(url)}</span></>}
          </a>
        ) : <small className="muted">no link</small>}
        {canEdit && (
          <div className="inline" style={{ marginTop: 4 }}>
            <input type="date" value={date} min={todayS()} onChange={(e) => setDate(e.target.value)} aria-label={`date for ${p.title}`} style={{ flex: "1 1 140px", minHeight: 38 }} />
            <button className="pri" disabled={pending || !date}
              onClick={() => start(async () => { const r = await assignItem(p.id, date); if (r.ok) { toast("added to the calendar"); router.refresh(); } else toast(r.error); })}>
              add to calendar
            </button>
          </div>
        )}
      </div>
    );
  }
