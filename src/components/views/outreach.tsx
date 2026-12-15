"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { addContact, deleteContact, logContact, updateContact } from "@/app/(app)/outreach/actions";
import { type Contact, BANDS, OUT_CHANNEL, OUT_STATUS, followersNum, outletsOf } from "@/lib/outreach";
import { sd, todayS, useToast } from "@/components/ui/kit";

type Kind = Contact["kind"];
const daysSince = (d: string | null) => (d ? Math.round((Date.parse(todayS()) - Date.parse(d)) / 864e5) : null);
const ageColor = (n: number | null) => (n == null ? "var(--mute)" : n > 30 ? "var(--rust)" : n > 14 ? "#c9a046" : "#5f9e8a");
const STATUS_C: Record<string, string> = {
  "not contacted": "var(--mute)", texted: "#c9a046", replied: "#7f95c9", connected: "#5f9e8a", "visit planned": "#4f86f0",
  visited: "#3fae7a", posted: "#3fae7a", "not interested": "var(--rust)",
};
const tierOf = (c: Contact) => (c.kind === "press" ? c.priority : c.tier) ?? "";

const bandOf = (c: Contact) => {
  const n = followersNum(c.followers);
  return n == null ? "unknown" : BANDS.find(([, lo, hi]) => n >= lo && n < hi)![0];
};

export function Outreach({ contacts, canEdit, isOwner }: { contacts: Contact[]; canEdit: boolean; isOwner: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const [pending, start] = useTransition();
  const [kind, setKind] = useState<Kind>("influencer");
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [tier, setTier] = useState("");
  const [outlet, setOutlet] = useState("");
  const [band, setBand] = useState("");
  const [view, setView] = useState<"" | "due" | "stale">("");
  const [sort, setSort] = useState<"days" | "name" | "tier" | "recent">("tier");
  const [shown, setShown] = useState(60);
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const today = todayS();

  const act = (fn: () => Promise<{ ok: boolean; error?: string; message?: string }>, after?: () => void) =>
    start(async () => { const r = await fn(); if (r.ok) { if (r.message) toast(r.message); after?.(); router.refresh(); } else toast(r.error ?? "failed"); });

  const K = contacts.filter((c) => c.kind === kind);
  const tiers = [...new Set(K.map(tierOf).filter(Boolean))].sort();
  const outletCount = new Map<string, number>();
  K.forEach((c) => outletsOf(c).forEach((o) => outletCount.set(o, (outletCount.get(o) ?? 0) + 1)));
  const outlets = [...outletCount].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const bandCount = (b: string) => K.filter((c) => bandOf(c) === b).length;
  const isDue = (c: Contact) => !!c.next_follow_up && c.next_follow_up <= today && !["connected", "visited", "posted", "not interested"].includes(c.status);
  const isStale = (c: Contact) => ["texted", "replied"].includes(c.status) && (daysSince(c.last_contacted_on) ?? 0) > 14;

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    const r = K.filter((c) => (!status || c.status === status) && (!tier || tierOf(c) === tier)
      && (!outlet || outletsOf(c).includes(outlet)) && (!band || bandOf(c) === band)
      && (view !== "due" || isDue(c)) && (view !== "stale" || isStale(c))
      && (!s || [c.name, c.handle, c.outlet, c.role, c.city, c.focus, c.beat, c.manager].some((x) => x?.toLowerCase().includes(s))));
    const d = (c: Contact) => daysSince(c.last_contacted_on);
    return r.sort((a, b) =>
      sort === "name" ? a.name.localeCompare(b.name)
        : sort === "tier" ? (tierOf(a) ? 0 : 1) - (tierOf(b) ? 0 : 1) || tierOf(a).localeCompare(tierOf(b)) || a.name.localeCompare(b.name)
          : sort === "recent" ? (b.last_contacted_on ?? "").localeCompare(a.last_contacted_on ?? "")
            : (d(b) ?? -1) - (d(a) ?? -1));
  }, [K, q, status, tier, outlet, band, view, sort]); // eslint-disable-line react-hooks/exhaustive-deps

  const count = (f: (c: Contact) => boolean) => K.filter(f).length;
  const stats: [string, number, string, (() => void)?, boolean?][] = [
    ["◎", K.length, kind === "press" ? "journalists" : "creators"],
    ["○", count((c) => c.status === "not contacted"), "not contacted yet", () => { setView(""); setStatus("not contacted"); }],
    ["✉", count((c) => ["texted", "replied"].includes(c.status)), "waiting on", () => { setView(""); setStatus("texted"); }],
    ["✓", count((c) => ["connected", "visit planned", "visited", "posted"].includes(c.status)), "connected or further"],
    ["⏱", count(isDue), "follow-ups due", () => { setStatus(""); setView("due"); }, count(isDue) > 0],
    ["!", count(isStale), "texted, no news in 14+ days", () => { setStatus(""); setView("stale"); }, count(isStale) > 0],
  ];
  const cur = contacts.find((c) => c.id === open) ?? null;

  return (
    <section>
      <div className="vh">
        <div>
          <h1>outreach</h1>
          <p>who we&apos;ve reached, when we last did, and who needs a nudge.</p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <div className="seg" role="tablist">
            {(["influencer", "press"] as Kind[]).map((k) => (
              <button key={k} role="tab" aria-selected={kind === k} className={kind === k ? "on" : ""}
                onClick={() => { setKind(k); setTier(""); setOutlet(""); setBand(""); setStatus(""); setView(""); setShown(60); }}>
                {k === "press" ? "press" : "influencers"} <span className="muted" style={{ fontSize: 12 }}>{contacts.filter((c) => c.kind === k).length}</span>
              </button>
            ))}
          </div>
          {canEdit && <button onClick={() => setAdding(true)}>+ add person</button>}
        </div>
      </div>

      <div className="stats">
        {stats.map(([i, n, l, on, w]) => on
          ? <button key={l} type="button" className={`stat${w ? " warn" : ""}`} onClick={on} style={{ cursor: "pointer" }}>{i} <b>{n}</b>{l}</button>
          : <div key={l} className={`stat${w ? " warn" : ""}`}>{i} <b>{n}</b>{l}</div>)}
      </div>

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
        <input type="search" placeholder={kind === "press" ? "search name, outlet, beat…" : "search name, handle, city, focus…"} value={q}
          onChange={(e) => { setQ(e.target.value); setShown(60); }} style={{ flex: "1 1 220px", width: "auto" }} aria-label="search" />
        <select value={status} onChange={(e) => { setStatus(e.target.value); setView(""); }} style={{ width: "auto" }} aria-label="status">
          <option value="">any status</option>{OUT_STATUS.map((s) => <option key={s}>{s}</option>)}
        </select>
        {kind === "press" ? (
          <select value={outlet} onChange={(e) => { setOutlet(e.target.value); setShown(60); }} style={{ width: "auto" }} aria-label="publication">
            <option value="">every publication</option>{outlets.map(([o, n]) => <option key={o} value={o}>{o} ({n})</option>)}
          </select>
        ) : (
          <select value={band} onChange={(e) => { setBand(e.target.value); setShown(60); }} style={{ width: "auto" }} aria-label="followers">
            <option value="">any follower count</option>
            {[...BANDS.map(([b]) => b), "unknown"].map((b) => <option key={b} value={b}>{b === "unknown" ? "followers unknown" : b} ({bandCount(b)})</option>)}
          </select>
        )}
        <select value={tier} onChange={(e) => setTier(e.target.value)} style={{ width: "auto" }} aria-label={kind === "press" ? "priority" : "tier"}>
          <option value="">{kind === "press" ? "any priority" : "any tier"}</option>{tiers.map((t) => <option key={t}>{t}</option>)}
        </select>
        <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} style={{ width: "auto" }} aria-label="sort">
          <option value="tier">{kind === "press" ? "priority" : "tier"}</option><option value="days">longest since contact</option>
          <option value="recent">contacted most recently</option><option value="name">name</option>
        </select>
        {(view || status || tier || outlet || band || q) && <button className="linkbtn" onClick={() => { setView(""); setStatus(""); setTier(""); setOutlet(""); setBand(""); setQ(""); }}>clear</button>}
      </div>

      <div className="card scroll">
        <table className="stack">
          <thead><tr>
            <th>name</th><th>{kind === "press" ? "outlet · role" : "followers · tier"}</th><th>{kind === "press" ? "beat" : "city"}</th>
            <th>status</th><th>last contacted</th><th className="r">days since</th><th>follow up</th><th />
          </tr></thead>
          <tbody>
            {rows.length ? rows.slice(0, shown).map((c) => {
              const d = daysSince(c.last_contacted_on);
              return (
                <tr key={c.id}>
                  <td data-l="name">
                    <button className="linkbtn" style={{ color: "var(--ink)", textDecoration: "none", padding: 0, fontSize: 14, fontWeight: 600, textAlign: "start" }} onClick={() => setOpen(c.id)}>{c.name}</button>
                    {c.handle && <><br /><a href={c.ig_url ?? `https://www.instagram.com/${c.handle.slice(1)}/`} target="_blank" rel="noopener noreferrer" className="muted" style={{ fontSize: 12.5 }}>{c.handle} ↗</a></>}
                  </td>
                  <td data-l={kind === "press" ? "outlet" : "followers"}>
                    {kind === "press" ? <>{c.outlet}<br /><small className="muted">{c.role}</small></> : <>{c.followers ?? "–"}<br /><small className="muted">{c.tier ?? (c.source === "macro" ? "macro list" : c.source)}</small></>}
                    {kind === "press" && c.priority && <><br /><small className="muted">{c.priority}</small></>}
                  </td>
                  <td data-l={kind === "press" ? "beat" : "city"}><small>{kind === "press" ? c.beat : c.city ?? (c.manager ? "manager: " + c.manager : "")}</small></td>
                  <td data-l="status">
                    {canEdit ? (
                      <select value={c.status} disabled={pending} aria-label={`status for ${c.name}`}
                        onChange={(e) => act(() => updateContact(c.id, { status: e.target.value }))}
                        style={{ width: "auto", minHeight: 34, fontSize: 13, borderColor: STATUS_C[c.status], color: STATUS_C[c.status] }}>
                        {OUT_STATUS.map((s) => <option key={s}>{s}</option>)}
                      </select>
                    ) : <span className="pill" style={{ color: STATUS_C[c.status] }}>{c.status}</span>}
                  </td>
                  <td data-l="last contacted">
                    {c.last_contacted_on ? <>{sd(c.last_contacted_on + "T06:30:00Z")}<br /><small className="muted">{c.log[0]?.channel}</small></>
                      : c.status === "not contacted" ? <span className="muted">never</span> : <span className="muted">date unknown</span>}
                  </td>
                  <td data-l="days since" className="r" style={{ color: ageColor(d), fontWeight: 600 }}>{d == null ? "–" : d === 0 ? "today" : d + "d"}</td>
                  <td data-l="follow up">{c.next_follow_up ? <span style={{ color: isDue(c) ? "var(--rust)" : undefined }}>{sd(c.next_follow_up + "T06:30:00Z")}</span> : <span className="muted">–</span>}</td>
                  <td className="r">{canEdit && <button className="linkbtn" style={{ whiteSpace: "nowrap" }} onClick={() => setOpen(c.id)}>log contact</button>}</td>
                </tr>
              );
            }) : <tr><td colSpan={8} className="empty">{K.length ? "nobody matches these filters" : "no one on this list yet"}</td></tr>}
          </tbody>
        </table>
        {rows.length > shown && <div style={{ textAlign: "center", paddingTop: 12 }}><button onClick={() => setShown((n) => n + 60)}>show more ({rows.length - shown} left)</button></div>}
      </div>
      <p className="muted" style={{ fontSize: 12.5, marginTop: 10 }}>days since: green under 2 weeks, amber 2–4 weeks, red over a month. &quot;date unknown&quot; means the list said texted/connected but had no date: log the next contact to start the clock.</p>

      {cur && <ContactDialog c={cur} canEdit={canEdit} isOwner={isOwner} onClose={() => setOpen(null)} act={act} pending={pending} />}
      {adding && <AddDialog kind={kind} onClose={() => setAdding(false)} act={act} pending={pending} />}
    </section>
  );
}

type Act = (fn: () => Promise<{ ok: boolean; error?: string; message?: string }>, after?: () => void) => void;

function useModal(onClose: () => void) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  return { ref, onClose };
}

function ContactDialog({ c, canEdit, isOwner, onClose, act, pending }: { c: Contact; canEdit: boolean; isOwner: boolean; onClose: () => void; act: Act; pending: boolean }) {
  const { ref } = useModal(onClose);
  const [on, setOn] = useState(todayS());
  const [ch, setCh] = useState<string>(c.kind === "press" ? "email" : "instagram dm");
  const [note, setNote] = useState("");
  const [fu, setFu] = useState("");
  const [owner, setOwner] = useState(c.owner ?? "");
  const [notes, setNotes] = useState(c.notes ?? "");
  const [phone, setPhone] = useState(c.phone ?? "");
  const [email, setEmail] = useState(c.email ?? "");
  const [del, setDel] = useState(false);
  const d = daysSince(c.last_contacted_on);
  const row = (k: string, v: React.ReactNode) => v ? <div className="setrow" style={{ padding: "6px 0" }}><span className="muted">{k}</span><span style={{ textAlign: "end", maxWidth: "70%" }}>{v}</span></div> : null;

  return (
    <dialog ref={ref} onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); if (canEdit) act(() => logContact(c.id, { on_date: on, channel: ch, note, follow_up: fu }), () => { setNote(""); setFu(""); }); }}>
        <h2>{c.name}</h2>
        <p className="muted" style={{ margin: 0, fontSize: 14 }}>
          {c.handle && <a href={c.ig_url ?? `https://www.instagram.com/${c.handle.slice(1)}/`} target="_blank" rel="noopener noreferrer" style={{ color: "var(--rust)" }}>{c.handle} ↗</a>}
          {c.handle && " · "}{c.status}{c.last_contacted_on ? ` · last contacted ${sd(c.last_contacted_on + "T06:30:00Z")} (${d === 0 ? "today" : d + " days ago"})` : ""}
        </p>
        <div>
          {row("outlet", c.outlet)}{row("role", c.role)}{row("beat", c.beat)}{row("priority", c.priority)}
          {row("followers", c.followers)}{row("tier", c.tier)}{row("city", c.city)}{row("focus", c.focus)}
          {row(c.kind === "press" ? "why pitch them" : "why it fits", c.why)}{row("manager", c.manager)}{row("list", c.source)}
        </div>

        {canEdit && <>
          <h3 style={{ fontSize: 20, marginTop: 6 }}>log a contact</h3>
          <div className="fr">
            <label>date<input type="date" value={on} max={todayS()} onChange={(e) => setOn(e.target.value)} required /></label>
            <label>how<select value={ch} onChange={(e) => setCh(e.target.value)}>{OUT_CHANNEL.map((x) => <option key={x}>{x}</option>)}</select></label>
          </div>
          <label>what was said (optional)<input value={note} onChange={(e) => setNote(e.target.value)} placeholder="sent the luna invite, asked for dates…" /></label>
          <label>follow up on (optional)<input type="date" value={fu} min={todayS()} onChange={(e) => setFu(e.target.value)} /></label>
          <button type="submit" className="pri" disabled={pending}>{pending ? "saving…" : "log contact"}</button>
        </>}

        {c.log.length > 0 && <>
          <h3 style={{ fontSize: 20, marginTop: 6 }}>history</h3>
          <div>{c.log.map((l, i) => (
            <div key={i} className="setrow" style={{ padding: "6px 0" }}>
              <span>{sd(l.on_date + "T06:30:00Z")} · {l.channel}{l.note ? <><br /><small className="muted">{l.note}</small></> : null}</span>
              <small className="muted">{l.by?.split("@")[0]}</small>
            </div>
          ))}</div>
        </>}

        <h3 style={{ fontSize: 20, marginTop: 6 }}>details</h3>
        <div className="fr">
          <label>phone<input value={phone} onChange={(e) => setPhone(e.target.value)} disabled={!canEdit} inputMode="tel" /></label>
          <label>email<input value={email} onChange={(e) => setEmail(e.target.value)} disabled={!canEdit} inputMode="email" /></label>
        </div>
        <label>owner (who&apos;s handling them)<input value={owner} onChange={(e) => setOwner(e.target.value)} disabled={!canEdit} /></label>
        <label>notes<textarea style={{ minHeight: 70 }} value={notes} onChange={(e) => setNotes(e.target.value)} disabled={!canEdit} /></label>
        <div style={{ display: "flex", gap: 8, justifyContent: "space-between", flexWrap: "wrap" }}>
          <div style={{ display: "flex", gap: 8 }}>
            {canEdit && <button type="button" disabled={pending} onClick={() => act(() => updateContact(c.id, { owner, notes, phone, email }), () => undefined)}>save details</button>}
            <button type="button" onClick={() => ref.current?.close()}>close</button>
          </div>
          {isOwner && <button type="button" className="linkbtn bad" disabled={pending}
            onClick={() => (del ? act(() => deleteContact(c.id), () => ref.current?.close()) : setDel(true))}>{del ? "tap again to remove" : "remove from list"}</button>}
        </div>
      </form>
    </dialog>
  );
}

function AddDialog({ kind, onClose, act, pending }: { kind: Kind; onClose: () => void; act: Act; pending: boolean }) {
  const { ref } = useModal(onClose);
  const [v, setV] = useState<Record<string, string>>({ kind });
  const f = (k: string, label: string, ph = "") => <label>{label}<input value={v[k] ?? ""} placeholder={ph} onChange={(e) => setV((x) => ({ ...x, [k]: e.target.value }))} /></label>;
  return (
    <dialog ref={ref} onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); act(() => addContact(v), () => ref.current?.close()); }}>
        <h2>add {v.kind === "press" ? "a journalist" : "a creator"}</h2>
        <label>list<select value={v.kind} onChange={(e) => setV((x) => ({ ...x, kind: e.target.value }))}><option value="influencer">influencers</option><option value="press">press</option></select></label>
        {f("name", "name")}
        {f("handle", "instagram", "@handle or profile link")}
        {v.kind === "press" ? <div className="fr">{f("outlet", "outlet")}{f("role", "role")}</div> : <div className="fr">{f("followers", "followers", "e.g. 120k")}{f("city", "city")}</div>}
        <div className="fr">{f("phone", "phone")}{f("email", "email")}</div>
        {f("why", v.kind === "press" ? "why pitch them" : "why they fit teela")}
        <div style={{ display: "flex", gap: 8 }}>
          <button type="submit" className="pri" disabled={pending || !v.name?.trim()}>{pending ? "adding…" : "add"}</button>
          <button type="button" onClick={() => ref.current?.close()}>cancel</button>
        </div>
      </form>
    </dialog>
  );
}
