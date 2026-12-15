"use client";

import Link from "next/link";
import { Fragment, useEffect, useRef, useState } from "react";
import { CTA_RE } from "@/lib/caption";
import { useAi } from "@/components/ai/use-ai";
import { type Acc, type LivePost, accOf, fN, medOf, sd, sdy, stime, Thumb } from "@/components/ui/kit";

function capChecks(c: string): [string, string, boolean][] {
  const first = (c.split("\n").find((l) => l.trim()) ?? "").trim();
  const ht = c.match(/#[\p{L}\p{N}_]+/gu) ?? [];
  const letters = c.replace(/#[\p{L}\p{N}_]+/gu, "").replace(/[^A-Za-z]/g, "");
  const low = letters ? letters.replace(/[^a-z]/g, "").length / letters.length : 1;
  const cta = CTA_RE.test(c);
  return [
    ["call to action", cta ? "present" : "missing", cta],
    ["opening line", !first ? "missing" : first.length <= 90 ? "short and clear" : "long (" + first.length + " chars)", !!first && first.length <= 90],
    ["length", c.length < 40 ? "very short" : c.length + " chars", c.length >= 40],
    ["hashtags", ht.length + " used", ht.length <= 10],
    ["teela voice (lowercase)", Math.round(low * 100) + "% lowercase", low > 0.9],
  ];
}

export function Audit({ post: p, siblings: xs, accs, canEdit }: { post: LivePost; siblings: LivePost[]; accs: Acc[]; canEdit: boolean }) {
  const m = medOf(xs, p.acct);
  const ck = capChecks(p.caption), bad = ck.filter((c) => !c[2]).length;
  const ai = useAi();
  const svgRef = useRef<SVGSVGElement>(null);
  const [W, setW] = useState(500);
  useEffect(() => {
    if (!svgRef.current) return;
    const ro = new ResizeObserver(() => setW(svgRef.current?.clientWidth || 500));
    ro.observe(svgRef.current);
    return () => ro.disconnect();
  }, []);

  const kv: [string, React.ReactNode][] = [
    ...(p.reach != null ? ([["reach", fN(p.reach)], ["views", p.views != null ? fN(p.views) : "–"], ["saves", fN(p.saved ?? 0)], ["shares", fN(p.shares ?? 0)]] as [string, string][]) : []),
    ["likes", fN(p.likes)], ["comments", fN(p.comments)], ["engagement", fN(p.eng)], ["account", "@" + accOf(accs, p.acct).name],
  ];
  const vs: [string, number, number, string][] = [
    ...(p.reach != null ? ([["reach", p.reach, m.reach, "#5f9e8a"], ["saves", p.saved ?? 0, m.saved, "#b07ac0"], ["shares", p.shares ?? 0, m.shares, "#4a5674"]] as [string, number, number, string][]) : []),
    ["likes", p.likes, m.likes, "var(--rust)"], ["comments", p.comments, m.comments, "#7f95c9"], ["engagement", p.eng, m.eng, "#c9a046"],
  ];
  const H = 150, srt = [...xs].sort((a, b) => Date.parse(a.ts) - Date.parse(b.ts)), mx = Math.max(...srt.map((x) => x.eng), 1), bw = W / Math.max(srt.length, 1);
  const better = xs.filter((x) => x.id !== p.id && x.eng > p.eng).length, r = m.eng ? p.eng / m.eng : 0;
  const sim = xs.filter((x) => x.id !== p.id && x.fmt === p.fmt).sort((a, b) => b.eng - a.eng).slice(0, 3);

  return (
    <section>
      <div className="crumb"><Link href="/posts"><button>← posts</button></Link> <span>{accOf(accs, p.acct).name} → {p.title}</span></div>
      <div className="audit">
        <div style={{ display: "grid", gap: 16, alignContent: "start" }}>
          <div className="card">
            <div className="ahead"><Thumb fmt={p.fmt} label={p.fmt} /><div><h1>{p.title}</h1><p className="muted" style={{ margin: "6px 0 0" }}>{sdy(p.ts)} · {stime(p.ts)} · {p.fmt}</p></div></div>
            <div className="kv">
              {kv.map(([k, v]) => <Fragment key={k}><span>{k}</span><b>{v}</b></Fragment>)}
              {p.link && <><span>link</span><a href={p.link} target="_blank" rel="noopener noreferrer" style={{ color: "var(--rust)" }}>open on instagram ↗</a></>}
            </div>
          </div>
          <div className="card">
            <div className="vh" style={{ marginBottom: 8 }}><h3 style={{ margin: 0 }}>caption check</h3><span className="pill" style={{ color: bad ? "var(--rust)" : undefined }}>{bad ? bad + " to fix" : "all good"}</span></div>
            <div className="checks">{ck.map(([l, v, ok]) => <div key={l} className="chk"><span>{l}</span><em className={ok ? "" : "bad"}>{v}</em></div>)}</div>
            <h3 style={{ fontSize: 18, margin: "14px 0 6px" }}>caption</h3>
            <div className="cap">{p.caption || "(no caption)"}</div>
          </div>
        </div>
        <div style={{ display: "grid", gap: 16, alignContent: "start" }}>
          <div className="card">
            <h3>post audit</h3>
            <h3 style={{ fontSize: 18, margin: "4px 0 12px" }} className="muted">performance vs your typical post</h3>
            <div className="vs">
              {vs.map(([l, v, md, c]) => {
                const mxv = Math.max(v, md * 2, 1);
                return <div key={l} className="row"><span>{l}</span><div className="track"><i style={{ width: `${(v / mxv) * 100}%`, background: c }} /><b style={{ left: `${(md / mxv) * 100}%` }} /></div><span style={{ textAlign: "right" }}>{fN(v)}</span></div>;
              })}
            </div>
            <p className="muted" style={{ fontSize: 12.5, margin: "12px 0 0" }}>the tick marks your median post on this account. typical = median.</p>
          </div>
          <div className="card">
            <h3>ranking</h3>
            <svg ref={svgRef} width="100%" height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label="ranking among posts">
              {srt.map((x, i) => {
                const h = Math.max(2, (x.eng / mx) * (H - 24));
                return <rect key={x.id} x={i * bw + 1} y={H - 18 - h} width={Math.max(2, bw - 2)} height={h} rx={2} fill={x.id === p.id ? "var(--rust)" : "var(--dusk)"}><title>{`${x.title}: ${x.eng}`}</title></rect>;
              })}
              {srt.length > 0 && <><text x={0} y={H - 4}>{sd(srt[0].ts)}</text><text x={W} y={H - 4} textAnchor="end">{sd(srt[srt.length - 1].ts)}</text></>}
            </svg>
            <p style={{ margin: "8px 0 0", fontSize: 14 }}>
              <b>{fN(p.eng)}</b> this post · <b>{fN(m.eng)}</b> typical · <b style={{ color: r >= 1 ? "#5f9e8a" : "var(--rust)" }}>{r >= 1 ? "↑ " + r.toFixed(1) + "×" : "↓ " + Math.round((1 - r) * 100) + "%"}</b><br />
              <span className="muted">{better === 0 ? "your best post in the loaded history." : `${better} of your other ${xs.length - 1} loaded posts got more engagement.`}</span>
            </p>
          </div>
          <div className="card">
            <div className="vh" style={{ marginBottom: 8 }}>
              <h3 style={{ margin: 0 }}>claude&apos;s read</h3>
              <button className="ai" disabled={!canEdit || ai.status === "running"} title={canEdit ? undefined : "needs editor access"} onClick={() => void ai.run({ kind: "audit_post", mediaId: p.id })}>audit this post</button>
            </div>
            <div className={`aiout${ai.status === "idle" ? " muted" : ""}`}>
              {ai.status === "idle" ? "a short read on why this worked or didn't, and what to do next time." : ai.error ? ai.error : ai.text || (ai.note ?? "reading the post…")}
            </div>
          </div>
          <div className="card">
            <h3>similar posts</h3>
            <div className="hl">
              {sim.length ? sim.map((x) => (
                <Link key={x.id} href={`/posts/${x.id}`}><Thumb fmt={x.fmt} /><span><b style={{ fontWeight: 500 }}>{x.title}</b><small>{fN(x.eng)} engagement · {sd(x.ts)}</small></span></Link>
              )) : <p className="empty">no other {p.fmt}s loaded</p>}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
