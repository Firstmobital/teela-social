"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { addTag, addWatch, refreshTrendsNow, removeTag, removeWatch } from "@/app/(app)/trends/actions";
import { createItem } from "@/app/(app)/planner/actions";
import type { Item } from "@/components/planner/types";
import type { loadTrends } from "@/lib/queries/trends";
import { CATEGORIES } from "@/lib/categories";
import { tokens, hashtags as tagsOf } from "@/lib/words";
import { type LivePost, fN, sd, stime, useToast } from "@/components/ui/kit";
import { IgPreview, igEmbedUrl } from "@/components/ui/ig-preview";

type Data = Awaited<ReturnType<typeof loadTrends>>;
const fmtOfMedia = (t: string | null): Item["format"] => (t === "CAROUSEL_ALBUM" ? "carousel" : t === "VIDEO" ? "reel" : t === "IMAGE" ? "static" : "carousel");
const SECTIONS: [string, string, string][] = [
  ["working", "what's working for us", "#5f9e8a"],
  ["not_working", "what's not", "var(--rust)"],
  ["niche", "in the niche", "#7f95c9"],
  ["hashtags", "hashtags", "#c9a046"],
  ["try_next", "try next", "#e9dcc4"],
];

export function Trends({ posts, cur, data, canEdit, isOwner }: { posts: LivePost[]; cur: string; data: Data; canEdit: boolean; isOwner: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const [pending, start] = useTransition();
  const [cat, setCat] = useState<string>("");
  const [days, setDays] = useState(90);
  const [shown, setShown] = useState(12);
  const [added, setAdded] = useState<Set<string>>(new Set());
  const [tagIn, setTagIn] = useState(""), [tagCat, setTagCat] = useState<string>("hospitality");
  const [userIn, setUserIn] = useState(""), [userCat, setUserCat] = useState<string>("hotel");

  const act = (fn: () => Promise<{ ok: boolean; error?: string; message?: string }>, after?: () => void) =>
    start(async () => { const r = await fn(); if (r.ok) { if (r.message) toast(r.message); after?.(); router.refresh(); } else toast(r.error ?? "failed"); });

  const ins = data.insight;
  // instagram's "top" list for a hashtag is all-time, so default to recent posts
  const cutoff = Date.now() - days * 864e5;
  const niche = data.niche.filter((p) => (!cat || p.category === cat) && (days === 0 || (p.ts && Date.parse(p.ts) >= cutoff)));

  // our own captions: words, and how our posts using each tracked tag did
  const P = posts.filter((p) => cur === "all" || p.acct === cur);
  const m: Record<string, number[]> = {};
  P.forEach((p) => tokens(p.caption).forEach((w) => (m[w] ||= []).push(p.eng)));
  const words = Object.entries(m).filter(([, v]) => v.length >= 2).map(([w, v]) => ({ w, n: v.length, a: v.reduce((s, x) => s + x, 0) / v.length }))
    .sort((a, b) => b.a - a.a).slice(0, 10);
  const mx = Math.max(...words.map((r) => r.a), 1);

  return (
    <section>
      <div className="vh">
        <div>
          <h1>trends</h1>
          <p>refreshed every morning at 7:37.{data.latest ? ` niche data from ${sd(data.latest + "T06:30:00Z")}.` : " first refresh hasn't finished yet."}</p>
        </div>
        {isOwner && <button disabled={pending} onClick={() => act(refreshTrendsNow)}>refresh now</button>}
      </div>

      {/* ---- the morning read ---- */}
      <div className="dark" style={{ marginBottom: 16 }}>
        <div className="vh" style={{ marginBottom: 8 }}>
          <h3 style={{ margin: 0 }}>this morning&apos;s read</h3>
          {ins && <span style={{ color: "#9aa1b5", fontSize: 13 }}>{sd(ins.at)} · {stime(ins.at)}{ins.body ? " · written by claude from your numbers" : ""}</span>}
        </div>
        {!ins ? <p>nothing yet. it's written each morning after the refresh.</p>
          : ins.body ? (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(260px,1fr))", gap: 12 }}>
              {SECTIONS.filter(([k]) => (ins.body?.[k] ?? []).length).map(([k, label, c]) => (
                <div key={k} className="sug" style={{ marginTop: 0, borderLeft: `3px solid ${c}` }}>
                  <b style={{ marginBottom: 6 }}>{label}</b>
                  <ul style={{ margin: 0, paddingLeft: 18, color: "#c9c3b6", fontSize: 14, display: "grid", gap: 4 }}>
                    {ins.body![k].map((t, i) => <li key={i}>{t}</li>)}
                  </ul>
                </div>
              ))}
            </div>
          ) : (
            <p style={{ margin: 0 }}>
              couldn&apos;t write today&apos;s read: {ins.error}.
              {/ANTHROPIC_API_KEY|credits/i.test(ins.error ?? "") ? " add an anthropic api key with credit in supabase → edge functions → secrets (ANTHROPIC_API_KEY). the rest of this page still updates." : ""}
            </p>
          )}
      </div>

      {/* ---- niche top posts ---- */}
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="vh" style={{ marginBottom: 10 }}>
          <div><h3 style={{ margin: 0 }}>top posts in our niche</h3>
            <p className="muted" style={{ fontSize: 13, margin: "2px 0 0" }}>instagram&apos;s top posts for your hashtags (its list is all-time, so filter by when they were posted), plus posts from accounts you watch. ranked by likes + comments.</p></div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <select value={days} onChange={(e) => { setDays(+e.target.value); setShown(12); }} style={{ width: "auto" }} aria-label="posted within">
              <option value={30}>posted in the last 30 days</option><option value={90}>last 90 days</option><option value={365}>last year</option><option value={0}>any time</option>
            </select>
            <select value={cat} onChange={(e) => { setCat(e.target.value); setShown(12); }} style={{ width: "auto" }} aria-label="category">
              <option value="">all categories</option>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
        </div>
        {niche.length ? (
          <>
            <div className="plats ideas">
              {niche.slice(0, shown).map((p) => (
                <div key={p.id} style={{ display: "grid", gap: 6, alignContent: "start" }}>
                  {p.link && igEmbedUrl(p.link) ? <IgPreview url={p.link} height={260} /> : null}
                  <b style={{ fontWeight: 500, fontSize: 14, lineHeight: 1.3 }}>{p.title}</b>
                  <small className="muted">{fN(p.likes)} likes · {fN(p.comments)} comments · {p.category}{p.ts ? " · " + sd(p.ts) : ""}</small>
                  <small className="muted" style={{ overflowWrap: "anywhere" }}>{p.src}</small>
                  {canEdit && p.link && (
                    <button disabled={pending || added.has(p.id)} style={{ justifySelf: "start", minHeight: 34, fontSize: 13 }}
                      onClick={() => start(async () => {
                        const r = await createItem({ title: p.title.slice(0, 120), channel: cur === "all" ? "teela" : cur, format: fmtOfMedia(p.media_type), stage: "idea", link: p.link! });
                        if (r.ok) { setAdded((s) => new Set(s).add(p.id)); toast("added to ideas"); router.refresh(); } else toast(r.error);
                      })}>
                      {added.has(p.id) ? "✓ in ideas" : "+ add to ideas"}
                    </button>
                  )}
                </div>
              ))}
            </div>
            {niche.length > shown && <button style={{ marginTop: 12 }} onClick={() => setShown((n) => n + 12)}>show more</button>}
          </>
        ) : <p className="empty">{data.niche.length ? "nothing in this period. try a longer one." : "no niche posts yet. they arrive with the morning refresh."}</p>}
      </div>

      <div className="two" style={{ alignItems: "start" }}>
        {/* ---- hashtags ---- */}
        <div className="card">
          <h3>hashtags</h3>
          <p className="muted" style={{ fontSize: 13, margin: "-4px 0 10px" }}>how strong each hashtag&apos;s top posts are (median likes + comments of instagram&apos;s top list), vs a week ago, and how your own posts using it did.</p>
          <div className="scroll">
            <table className="stack">
              <thead><tr><th>hashtag</th><th className="r">top posts</th><th className="r">vs week ago</th><th className="r">your posts</th><th /></tr></thead>
              <tbody>
                {data.tags.length ? data.tags.map((t) => {
                  const used = P.filter((p) => tagsOf(p.caption).includes(t.tag));
                  const d = t.today != null && t.week_ago ? (t.today - t.week_ago) / t.week_ago : null;
                  return (
                    <tr key={t.id}>
                      <td data-l="hashtag">#{t.tag} <small className="muted">· {t.category}</small>{t.last_error && <><br /><small className="err" style={{ fontSize: 12 }}>{t.last_error}</small></>}</td>
                      <td data-l="top posts" className="r">{t.today != null ? fN(t.today) : "–"}</td>
                      <td data-l="vs week ago" className="r" style={{ color: d == null ? undefined : d >= 0 ? "#5f9e8a" : "var(--rust)" }}>{d == null ? "–" : (d >= 0 ? "↑ " : "↓ ") + Math.abs(Math.round(d * 100)) + "%"}</td>
                      <td data-l="your posts" className="r">{used.length ? `${used.length} · ${fN(used.reduce((s, p) => s + p.eng, 0) / used.length)} avg` : "–"}</td>
                      <td className="r">{canEdit && <button className="linkbtn bad" disabled={pending} onClick={() => act(() => removeTag(t.id))} aria-label={`stop tracking ${t.tag}`}>remove</button>}</td>
                    </tr>
                  );
                }) : <tr><td colSpan={5} className="empty">no hashtags tracked yet.</td></tr>}
              </tbody>
            </table>
          </div>
          {canEdit && (
            <form className="inline" style={{ marginTop: 12 }} onSubmit={(e) => { e.preventDefault(); if (tagIn.trim()) act(() => addTag(tagIn, tagCat), () => setTagIn("")); }}>
              <input value={tagIn} onChange={(e) => setTagIn(e.target.value)} placeholder="add a hashtag, like jaipurstaycation" aria-label="hashtag" />
              <select value={tagCat} onChange={(e) => setTagCat(e.target.value)} aria-label="hashtag category" style={{ flex: "0 0 auto" }}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
              <button disabled={pending}>track</button>
            </form>
          )}
          <p className="muted" style={{ fontSize: 12.5, margin: "8px 0 0" }}>instagram allows about 30 hashtag lookups a week, so tracking is capped at 25. week-ago comparisons start after a week of refreshes.</p>
        </div>

        <div style={{ display: "grid", gap: 16 }}>
          {/* ---- watched accounts ---- */}
          <div className="card">
            <h3>accounts we watch</h3>
            {data.watch.length ? data.watch.map((w) => (
              <div key={w.username} className="setrow">
                <span>
                  <a href={`https://www.instagram.com/${w.username}/`} target="_blank" rel="noopener noreferrer" style={{ color: "inherit" }}>@{w.username}</a>{" "}
                  <small className="muted">· {w.category}{w.followers ? ` · ${fN(w.followers)} followers` : ""}{w.posts ? ` · ${w.posts} posts` : ""}</small>
                  {w.last_error && <><br /><small className="err" style={{ fontSize: 12 }}>{w.last_error}</small></>}
                </span>
                {canEdit && <button className="linkbtn bad" disabled={pending} onClick={() => act(() => removeWatch(w.username))}>remove</button>}
              </div>
            )) : <p className="empty">no accounts yet.</p>}
            {canEdit && (
              <form className="inline" style={{ marginTop: 10 }} onSubmit={(e) => { e.preventDefault(); if (userIn.trim()) act(() => addWatch(userIn, userCat), () => setUserIn("")); }}>
                <input value={userIn} onChange={(e) => setUserIn(e.target.value)} placeholder="username or profile link" aria-label="instagram username" />
                <select value={userCat} onChange={(e) => setUserCat(e.target.value)} aria-label="account category" style={{ flex: "0 0 auto" }}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
                <button disabled={pending}>watch</button>
              </form>
            )}
            <p className="muted" style={{ fontSize: 12.5, margin: "8px 0 0" }}>business or creator accounts only: that&apos;s all instagram shares.</p>
          </div>

          {/* ---- our words ---- */}
          <div className="card">
            <h3>words that pull engagement</h3>
            <p className="muted" style={{ fontSize: 13, margin: "-4px 0 12px" }}>themes from your own captions, ranked by average engagement on posts that use them.</p>
            {words.length ? words.map((r, i) => (
              <div key={r.w} className="wrow">
                <span>{r.w} <small className="muted">({r.n})</small></span>
                <i className={i < 3 ? "hi" : ""} style={{ width: `${Math.max(3, (r.a / mx) * 100)}%` }} />
                <b>{fN(r.a)}</b>
              </div>
            )) : <p className="empty">needs more posts to spot patterns.</p>}
          </div>
        </div>
      </div>
    </section>
  );
}
