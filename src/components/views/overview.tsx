"use client";

import Link from "next/link";
import { WeeklyReview } from "./weekly-review";
import type { WeeklyReview as WeeklyReviewData } from "@/lib/queries/app-data";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { setWeeklyTarget } from "@/app/(app)/actions";
import { type Acc, type LivePost, accOf, fN, parse, sd, Thumb, todayS, addDaysS, useToast } from "@/components/ui/kit";

const DAY = 864e5;
const WD = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
const wdOf = (ds: string) => (new Date(ds + "T00:00:00Z").getUTCDay() + 6) % 7;
const inRange = (p: LivePost, days: number, offset = 0) => {
  const now = Date.now(), t = Date.parse(p.ts);
  return t <= now - offset * DAY && t > now - (days + offset) * DAY;
};
const sum = (a: LivePost[], k: "eng" | "likes" | "comments") => a.reduce((s, p) => s + p[k], 0);

export function Overview({ posts, accs, cur, target: target0, canSetTarget, canEdit, name, review }: {
  posts: LivePost[]; accs: Acc[]; cur: string; target: number; canSetTarget: boolean; canEdit: boolean; name: string; review: WeeklyReviewData | null;
}) {
  const [range, setRange] = useState(7);
  const [target, setTarget] = useState(target0);
  const [, start] = useTransition();
  const toast = useToast();

  const P = useMemo(() => posts.filter((p) => cur === "all" || p.acct === cur), [posts, cur]);
  const curP = P.filter((p) => inRange(p, range)), prev = P.filter((p) => inRange(p, range, range));
  const h = (new Date(Date.now() + 330 * 60e3).getUTCHours());
  const greet = (h < 12 ? "good morning" : h < 17 ? "good afternoon" : "good evening") + (name ? ", " + name : "");
  const who = cur === "all" ? "teela" : accOf(accs, cur).name;

  const eng = sum(curP, "eng"), peng = sum(prev, "eng");
  // instagram only keeps insights (reach, saves, shares) ~90 days: don't compare against a period that lacks them
  const prevInsights = prev.length > 0 && prev.filter((p) => p.reach != null).length / prev.length >= 0.8;
  const delta = (a: number, b: number) => (b ? ((a - b) / b) * 100 : null);
  const dl = (v: number | null) => v == null ? "nothing to compare yet" : (v >= 0 ? "↑ " : "↓ ") + Math.abs(Math.round(v)) + "% vs the " + range + " days before";
  const byF = (f: string) => { const xs = P.filter((p) => p.fmt === f); return xs.length >= 2 ? sum(xs, "eng") / xs.length : 0; };
  const cA = byF("carousel"), rA = byF("reel");
  const hasR = curP.some((p) => p.reach != null), rs = (a: LivePost[]) => a.reduce((s, p) => s + (p.reach ?? 0), 0);

  const kpis: [string, string, string, string][] = [
    hasR
      ? ["reach, last " + range + " days", fN(rs(curP)), dl(prevInsights ? delta(rs(curP), rs(prev)) : null), "--blush"]
      : ["likes, last " + range + " days", fN(sum(curP, "likes")), dl(delta(sum(curP, "likes"), sum(prev, "likes"))), "--blush"],
    ["avg engagement / post", curP.length ? fN(eng / curP.length) : "–", prev.length && prevInsights ? dl(delta(eng / (curP.length || 1), peng / prev.length)) : "likes + comments + saves + shares per post", "--sand"],
    ["comments, last " + range + " days", fN(sum(curP, "comments")), dl(delta(sum(curP, "comments"), sum(prev, "comments"))), "--dusk"],
    ["posts, last " + range + " days", String(curP.length), (["carousel", "reel", "static"] as const).map((f) => { const n = curP.filter((p) => p.fmt === f).length; return n + " " + f + (n === 1 ? "" : "s"); }).join(" · "), "--clay"],
  ];

  // best day (avg engagement by weekday, all loaded posts in scope)
  const by: number[][] = WD.map(() => []);
  P.forEach((p) => by[wdOf(p.ds)].push(p.eng));
  const av = by.map((a) => (a.length ? a.reduce((s, e) => s + e, 0) / a.length : 0));
  const mx = Math.max(...av, 1), bi = av.indexOf(Math.max(...av));

  // consistency (all accounts, last 28 days)
  const last28 = posts.filter((p) => inRange(p, 28)).length;
  const t = +target || 5, pct = Math.min(100, Math.round((last28 / (t * 4)) * 100));

  const top = [...curP].sort((a, b) => b.eng - a.eng).slice(0, 6);
  const mc = [...curP].sort((a, b) => b.comments - a.comments)[0], tp = top[0];
  const fm = (["carousel", "reel", "static"] as const).map((f) => ({ f, v: byF(f) })).filter((x) => x.v).sort((a, b) => b.v - a.v)[0];
  const hl = ([
    tp && ["★", "top post", tp.title + " · " + fN(tp.eng), tp.id],
    mc && mc.comments && ["✎", "most talked about", mc.title + " · " + fN(mc.comments) + " comments", mc.id],
    fm && ["▦", "strongest format", fm.f + "s · " + fN(fm.v) + " avg engagement", null],
  ].filter(Boolean) as [string, string, string, string | null][]);

  return (
    <section>
      <div className="vh hello">
        <div><h1>{greet}</h1><p>here&apos;s how {who} performed in the last {range} days{P.length ? `, with data as of ${sd(new Date())}.` : "."}</p></div>
        <select value={range} onChange={(e) => setRange(+e.target.value)} style={{ width: "auto" }} aria-label="period">
          <option value={7}>last 7 days</option><option value={30}>last 30 days</option><option value={90}>last 90 days</option>
        </select>
      </div>

      <div className="banner">
        <div className="ic">↗</div>
        <div>
          {posts.length ? (
            <>
              <b>you had {fN(eng)} engagements across {curP.length} post{curP.length === 1 ? "" : "s"}.</b>
              <span>
                {cA && rA ? `carousels average ${(cA / rA).toFixed(cA / rA >= 10 ? 0 : 1)}× the engagement of reels on ${who}. ` : ""}
                {curP.length < prev.length ? `posting slowed from ${prev.length} to ${curP.length}.` : curP.length > prev.length ? `posting picked up to ${curP.length} (+${curP.length - prev.length}).` : ""}
              </span>
            </>
          ) : (
            <><b>no instagram posts synced yet</b><span>the planner works without it. run a sync from settings to see live numbers.</span></>
          )}
        </div>
      </div>

      <div className="kpis">
        {kpis.map(([l, v, s, c]) => (
          <div key={l} className="kpi" style={{ background: `var(${c})` }}><small>{l}</small><strong>{v}</strong><span>{s}</span></div>
        ))}
      </div>

      <div className="ov">
        <div className="card"><h3>engagement by day posted</h3><Chart posts={P} accs={accs} cur={cur} range={range} /></div>
        <div className="card">
          <h3>best day to post</h3>
          <p className="muted" style={{ margin: 0, fontSize: 13 }}>
            {P.length ? `${WD[bi]}days average ${fN(av[bi])} engagements per post, the best of the week (${by[bi].length} post${by[bi].length === 1 ? "" : "s"}).` : "needs a few posts to tell."}
          </p>
          <div className="days">
            {WD.map((d, i) => (
              <div key={d}>
                <span style={{ fontSize: 11 }}>{av[i] ? fN(av[i]) : ""}</span>
                <i className={i === bi && av[i] ? "hi" : ""} style={{ height: `${Math.max(3, (av[i] / mx) * 100)}%` }} />
                {d}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="ov">
        <div className="card">
          <div className="vh" style={{ marginBottom: 6 }}><h3 style={{ margin: 0 }}>top content</h3><span className="muted" style={{ fontSize: 13 }}>last {range} days · most engagement</span></div>
          <div className="scroll">
            <table className="stack">
              <thead><tr><th>content</th><th>format</th><th className="r">likes</th><th className="r">comments</th><th /></tr></thead>
              <tbody>
                {top.length ? top.map((p) => (
                  <tr key={p.id}>
                    <td data-l="content"><div className="tt"><Thumb fmt={p.fmt} /><div><b>{p.title}</b><small>{accOf(accs, p.acct).name} · {sd(p.ts)}</small></div></div></td>
                    <td data-l="format">{p.fmt}</td>
                    <td data-l="likes" className="r">{fN(p.likes)}</td>
                    <td data-l="comments" className="r">{fN(p.comments)}</td>
                    <td className="r"><Link className="lnk" href={`/posts/${p.id}`}>audit</Link></td>
                  </tr>
                )) : <tr><td colSpan={5} className="empty">no posts in this period</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
        <div style={{ display: "grid", gap: 16 }}>
          <div className="card">
            <h3>posting consistency</h3>
            <div className="ring" style={{ background: `conic-gradient(var(--rust) ${pct * 3.6}deg,var(--soft) 0)` }}>
              <div><span><b>{pct}%</b><br /><small className="muted">{last28} of {t * 4} in 4 weeks</small></span></div>
            </div>
            <p className="muted" style={{ fontSize: 13, margin: "4px 0 0", textAlign: "center" }}>
              target{" "}
              <input type="number" min={1} max={21} value={target} disabled={!canSetTarget}
                title={canSetTarget ? undefined : "only an owner can change the target"}
                onChange={(e) => setTarget(Math.max(1, +e.target.value || 5))}
                onBlur={() => start(async () => { const r = await setWeeklyTarget(Math.max(1, +target || 5)); if (r && "error" in r) toast(r.error as string); })}
                style={{ width: 64, minHeight: 32, padding: "2px 6px", display: "inline" }} aria-label="weekly target" />{" "}
              posts a week, all accounts
            </p>
          </div>
          <div className="card">
            <h3>highlights</h3>
            <div className="hl">
              {hl.length ? hl.map(([i, l, v, id]) => {
                const inner = <><span className="pill">{i}</span><span><small>{l}</small>{v}</span></>;
                return id ? <Link key={l} href={`/posts/${id}`}>{inner}</Link> : <div key={l}>{inner}</div>;
              }) : <p className="empty">nothing yet</p>}
            </div>
          </div>
        </div>
      </div>

      <div style={{ marginTop: 16 }}><WeeklyReview review={review} isOwner={canSetTarget} canEdit={canEdit} /></div>
    </section>
  );
}

function Chart({ posts, accs, cur, range }: { posts: LivePost[]; accs: Acc[]; cur: string; range: number }) {
  const ref = useRef<SVGSVGElement>(null);
  const [W, setW] = useState(600);
  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(() => setW(ref.current?.clientWidth || 600));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  const H = 220, pl = 36, pb = 22, pt = 10;
  const t = todayS();
  const days: string[] = [];
  for (let i = range > 30 ? 89 : 29; i >= 0; i--) days.push(addDaysS(t, -i));
  const ids = cur === "all" ? accs.filter((a) => a.ig).map((a) => a.id) : [cur];
  const val = (a: string, ds: string) => posts.filter((p) => p.acct === a && p.ds === ds).reduce((s, p) => s + p.eng, 0);
  const tot = days.map((ds) => ids.reduce((s, a) => s + val(a, ds), 0)), mx = Math.max(...tot, 10);
  const bw = (W - pl - 4) / days.length;
  const step = Math.ceil(days.length / 6);
  return (
    <>
      <svg ref={ref} width="100%" height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label="engagement by day">
        {[0, 0.5, 1].map((f) => {
          const y = pt + (H - pt - pb) * (1 - f);
          return <g key={f}><line x1={pl} x2={W} y1={y} y2={y} stroke="currentColor" opacity=".12" /><text x={pl - 6} y={y + 4} textAnchor="end">{fN(mx * f)}</text></g>;
        })}
        {days.map((ds, i) => {
          let y0 = H - pb;
          return ids.map((a) => {
            const v = val(a, ds);
            if (!v) return null;
            const h = (v / mx) * (H - pt - pb);
            y0 -= h;
            return <rect key={ds + a} x={pl + i * bw + bw * 0.15} y={y0} width={Math.max(1.5, bw * 0.7)} height={h} rx={2} fill={accOf(accs, a).c}><title>{`${ds}: ${v} on ${accOf(accs, a).name}`}</title></rect>;
          });
        })}
        {days.map((ds, i) => (i % step === 0 ? <text key={ds} x={pl + i * bw} y={H - 5}>{sd(parse(ds))}</text> : null))}
      </svg>
      <div className="leg">
        {ids.map((a) => <span key={a}><span className="dot" style={{ background: accOf(accs, a).c }} />{accOf(accs, a).name}</span>)}
        <span>bars = likes + comments + saves + shares on posts published that day</span>
      </div>
    </>
  );
}
