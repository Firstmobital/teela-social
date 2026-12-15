"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { refreshAdsNow } from "@/app/(app)/ads/actions";
import type { AdRead, AdRow, Campaign, PastRead } from "@/lib/queries/ads";
import { AddIdea } from "@/components/ui/add-idea";
import { fN, sd, stime, useToast } from "@/components/ui/kit";

type P = "today" | "d7" | "d30";
const PL: Record<P, string> = { today: "today", d7: "last 7 days", d30: "last 30 days" };
const inr = (n: number | null | undefined, d = 0) => (n == null ? "–" : "₹" + n.toLocaleString("en-IN", { maximumFractionDigits: d, minimumFractionDigits: d }));
const pct = (n: number | null | undefined) => (n == null ? "–" : n.toFixed(n < 1 ? 2 : 1) + "%");
const STATUS_C: Record<string, string> = { ACTIVE: "#3fae7a", WITH_ISSUES: "#c9a046", PAUSED: "var(--mute)", CAMPAIGN_PAUSED: "var(--mute)", ADSET_PAUSED: "var(--mute)", DISAPPROVED: "var(--rust)" };
const status = (s: string | null) => (s ?? "").toLowerCase().replace(/_/g, " ");
const sum = (rows: (AdRow | null)[], k: keyof AdRow) => rows.reduce((a, r) => a + (Number(r?.[k]) || 0), 0);
/** change vs the 7 days before, as a small coloured arrow. good = lower is better (cost) or higher is better. */
function Delta({ now, before, lowerIsBetter = false, money = false }: { now: number | null | undefined; before: number | null | undefined; lowerIsBetter?: boolean; money?: boolean }) {
  if (now == null || before == null || before === 0) return before == null && now ? <small className="muted"> new</small> : null;
  const ch = (now - before) / before;
  if (Math.abs(ch) < 0.03) return <small className="muted"> ≈</small>;
  const good = lowerIsBetter ? ch < 0 : ch > 0;
  return <small style={{ color: money ? "var(--mute)" : good ? "#3fae7a" : "var(--rust)", whiteSpace: "nowrap" }}> {ch > 0 ? "↑" : "↓"}{Math.round(Math.abs(ch) * 100)}%</small>;
}

const COLS: [keyof NonNullable<AdRead["analysis"]>, string, string][] = [
  ["working", "working", "#5f9e8a"], ["wasting", "wasting money", "var(--rust)"], ["fix_now", "fix today", "#c9a046"], ["budget", "next 7 days of budget", "#7f95c9"],
];

export function Ads({ read, latestError, history, isOwner, canEdit }: { read: AdRead | null; latestError: { at: string; error: string } | null; history: PastRead[]; isOwner: boolean; canEdit: boolean }) {
  const [p, setP] = useState<P>("d7");
  const [showAll, setShowAll] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();
  const toast = useToast();
  const d = read?.data;
  const a = read?.analysis;
  const refresh = () => start(async () => {
    const r = await refreshAdsNow();
    if (!r.ok) return toast(r.error ?? "failed");
    toast("refreshing ads now. takes about a minute: reload after.");
    setTimeout(() => router.refresh(), 75000);
  });

  const camps = useMemo(() => (d?.campaigns ?? []).filter((c) => showAll || (c[p]?.spend ?? 0) > 0 || ["ACTIVE", "WITH_ISSUES"].includes(c.status))
    .sort((x, y) => (y[p]?.spend ?? 0) - (x[p]?.spend ?? 0)), [d, p, showAll]);
  const live = (d?.campaigns ?? []).filter((c) => ["ACTIVE", "WITH_ISSUES"].includes(c.status));
  const tot = (k: P) => sum((d?.campaigns ?? []).map((c) => c[k]), "spend");
  const leads7 = sum((d?.campaigns ?? []).map((c) => c.d7), "leads");
  const prevTot = sum((d?.campaigns ?? []).map((c) => c.prev7 ?? null), "spend");
  const leadsP = sum((d?.campaigns ?? []).map((c) => c.prev7 ?? null), "leads");
  const hasPrev = (d?.campaigns ?? []).some((c) => c.prev7 !== undefined);
  const mx = Math.max(...(d?.daily ?? []).map((x) => x.spend), 1);

  return (
    <section>
      <div className="vh">
        <div>
          <h1>ads</h1>
          <p>{d ? `${d.account.name} · refreshed ${sd(read!.at)} at ${stime(read!.at)} · every day at 8:00 and 18:00` : "meta ads, refreshed every day at 8:00 and 18:00"}</p>
        </div>
        {isOwner && <button disabled={pending} onClick={refresh}>{pending ? "starting…" : "refresh now"}</button>}
      </div>

      {latestError && (
        <div className="card" style={{ marginBottom: 16, borderColor: "var(--rust)" }}>
          <p className="err" style={{ margin: 0 }}>{d ? "the last refresh failed" : "no ads data yet"}: {latestError.error}.</p>
          {/ads_read|access to the ad account/i.test(latestError.error) && (
            <ol className="muted" style={{ margin: "8px 0 0", paddingLeft: 18, fontSize: 14, display: "grid", gap: 4 }}>
              <li>meta business settings (teela 2) → users → system users → <b>command-center</b> → assign assets → ad accounts → <b>teela new</b> → switch on <b>view performance</b> → save.</li>
              <li>same system user → <b>generate new token</b> → tick <b>ads_read</b> → copy it.</li>
              <li>supabase → edge functions → secrets → add <b>ADS_TOKEN</b> with that token. then press refresh now.</li>
            </ol>
          )}
        </div>
      )}

      {d && <>
        <div className="stats">
          <div className="stat">₹ <b>{inr(tot("today"))}</b>spent today</div>
          <div className="stat">₹ <b>{inr(tot("d7"))}</b>last 7 days<Delta now={tot("d7")} before={prevTot} money /></div>
          <div className="stat">₹ <b>{inr(tot("d30"))}</b>last 30 days</div>
          <div className="stat">✉ <b>{fN(leads7)}</b>leads in 7 days<Delta now={leads7} before={leadsP} />{leads7 ? ` · ${inr(tot("d7") / leads7)} each` : ""}{leads7 && leadsP ? <Delta now={tot("d7") / leads7} before={prevTot / leadsP} lowerIsBetter /> : null}</div>
          <div className={`stat${live.some((c) => c.status === "WITH_ISSUES") ? " warn" : ""}`}>● <b>{live.length}</b>running{live.some((c) => c.status === "WITH_ISSUES") ? ` · ${live.filter((c) => c.status === "WITH_ISSUES").length} with issues` : ""}</div>
        </div>

        <div className="dark" style={{ marginBottom: 16 }}>
          <div className="vh" style={{ marginBottom: 8 }}>
            <h3 style={{ margin: 0 }}>the read</h3>
            <span style={{ color: "#9aa1b5", fontSize: 13 }}>{a ? `written by claude from this refresh's numbers` : ""}</span>
          </div>
          {a ? <>
            <p style={{ margin: "0 0 12px", fontSize: 16, lineHeight: 1.5, color: "#e9e4d8" }}>{a.summary}</p>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(240px,1fr))", gap: 12 }}>
              {COLS.map(([k, label, c]) => (
                <div key={k} className="sug" style={{ marginTop: 0, borderLeft: `3px solid ${c}` }}>
                  <b style={{ marginBottom: 6 }}>{label}</b>
                  {k === "fix_now"
                    ? <ol style={{ margin: 0, paddingLeft: 18, color: "#c9c3b6", fontSize: 14, display: "grid", gap: 4 }}>{(a[k] as string[]).map((t, i) => <li key={i}>{t}{canEdit && <AddIdea text={t} source={`ads read, ${sd(read!.at)} ${stime(read!.at)}`} />}</li>)}</ol>
                    : <ul style={{ margin: 0, paddingLeft: 18, color: "#c9c3b6", fontSize: 14, display: "grid", gap: 4 }}>{(a[k] as string[]).map((t, i) => <li key={i}>{t}</li>)}</ul>}
                </div>
              ))}
            </div>
          </> : <p style={{ margin: 0, color: "#c9c3b6" }}>no read for this refresh{read?.error ? `: ${read.error}` : ""}.</p>}
        </div>

        <div className="card" style={{ marginBottom: 16 }}>
          <div className="vh" style={{ marginBottom: 6 }}><h3 style={{ margin: 0 }}>spend per day</h3><span className="muted" style={{ fontSize: 13 }}>last 30 days · bar = rupees spent, number = leads</span></div>
          {d.daily.length ? (
            <div style={{ display: "flex", alignItems: "flex-end", gap: 3, height: 150, paddingTop: 16 }} role="img" aria-label="daily ad spend, last 30 days">
              {d.daily.map((x) => (
                <div key={x.day} title={`${sd(x.day + "T06:30:00Z")}: ${inr(x.spend)}${x.leads ? ` · ${x.leads} leads` : ""}`}
                  style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-end", height: "100%" }}>
                  {x.leads ? <small className="muted" style={{ fontSize: 10 }}>{x.leads}</small> : null}
                  <div style={{ width: "100%", height: `${Math.max(2, (x.spend / mx) * 120)}px`, background: "var(--rust)", borderRadius: "3px 3px 0 0", opacity: 0.85 }} />
                </div>
              ))}
            </div>
          ) : <p className="empty">no spend in the last 30 days</p>}
          {d.daily.length > 0 && <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }} className="muted"><span>{sd(d.daily[0].day + "T06:30:00Z")}</span><span>{sd(d.daily[d.daily.length - 1].day + "T06:30:00Z")}</span></div>}
        </div>

        <div className="vh" style={{ marginBottom: 8 }}>
          <h3 style={{ margin: 0, fontSize: 22 }}>campaigns</h3>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            <div className="seg">{(Object.keys(PL) as P[]).map((k) => <button key={k} className={p === k ? "on" : ""} onClick={() => setP(k)}>{PL[k]}</button>)}</div>
            {p === "d7" && hasPrev && <span className="muted" style={{ fontSize: 12.5 }}>arrows: vs the 7 days before (green = better)</span>}
            <label className="muted" style={{ fontSize: 13, display: "flex", gap: 6, alignItems: "center" }}><input type="checkbox" checked={showAll} onChange={(e) => setShowAll(e.target.checked)} style={{ width: "auto", minHeight: 0 }} />show paused with no spend</label>
          </div>
        </div>
        <div className="card scroll" style={{ marginBottom: 16 }}>
          <table className="stack">
            <thead><tr><th>campaign</th><th>status</th><th className="r">budget</th><th className="r">spent</th><th>result</th><th className="r">cost each</th><th className="r">ctr</th><th className="r">frequency</th></tr></thead>
            <tbody>
              {camps.length ? camps.map((c: Campaign) => {
                const r = c[p];
                const wow = p === "d7" && hasPrev;
                return (
                  <tr key={c.id}>
                    <td data-l="campaign"><b>{c.name}</b><br /><small className="muted">{c.objective?.replace("OUTCOME_", "").toLowerCase()}</small></td>
                    <td data-l="status"><span className="pill" style={{ color: STATUS_C[c.status] ?? "var(--mute)" }}>{status(c.status)}</span></td>
                    <td data-l="budget" className="r">{c.daily_budget ? inr(c.daily_budget) + "/day" : c.lifetime_budget ? inr(c.lifetime_budget) + " total" : <span className="muted">ad set</span>}</td>
                    <td data-l="spent" className="r"><b>{inr(r?.spend)}</b>{wow && <Delta now={r?.spend} before={c.prev7?.spend} money />}</td>
                    <td data-l="result">{r?.results != null ? <>{fN(r.results)} <small className="muted">{r.result_type}</small></> : <span className="muted">–</span>}{wow && <Delta now={r?.results} before={c.prev7?.results} />}</td>
                    <td data-l="cost each" className="r">{inr(r?.cost_per_result, r?.cost_per_result != null && r.cost_per_result < 10 ? 2 : 0)}{wow && <Delta now={r?.cost_per_result} before={c.prev7?.cost_per_result} lowerIsBetter />}</td>
                    <td data-l="ctr" className="r">{pct(r?.ctr)}{wow && <Delta now={r?.ctr} before={c.prev7?.ctr} />}</td>
                    <td data-l="frequency" className="r" style={{ color: (r?.frequency ?? 0) > 3 ? "var(--rust)" : undefined }}>{r?.frequency?.toFixed(2) ?? "–"}</td>
                  </tr>
                );
              }) : <tr><td colSpan={8} className="empty">nothing spent in this period</td></tr>}
            </tbody>
          </table>
        </div>

        <h3 style={{ margin: "0 0 8px", fontSize: 22 }}>ads, last 7 days</h3>
        <div className="card scroll">
          <table className="stack">
            <thead><tr><th>ad</th><th>campaign · ad set</th><th className="r">spent</th><th>result</th><th className="r">cost each</th><th className="r">ctr</th><th className="r">frequency</th></tr></thead>
            <tbody>
              {d.ads.length ? d.ads.map((x) => (
                <tr key={x.id}>
                  <td data-l="ad">
                    <b>{x.name}</b>{x.status && <><br /><small style={{ color: STATUS_C[x.status] ?? "var(--mute)" }}>{status(x.status)}</small></>}
                    {x.permalink && <> · <a href={x.permalink} target="_blank" rel="noopener noreferrer" className="muted" style={{ fontSize: 12.5 }}>view ↗</a></>}
                  </td>
                  <td data-l="campaign"><small>{x.campaign}<br /><span className="muted">{x.adset}</span></small></td>
                  <td data-l="spent" className="r"><b>{inr(x.spend)}</b></td>
                  <td data-l="result">{x.results != null ? <>{fN(x.results)} <small className="muted">{x.result_type}</small></> : <span className="muted">–</span>}</td>
                  <td data-l="cost each" className="r">{inr(x.cost_per_result, x.cost_per_result != null && x.cost_per_result < 10 ? 2 : 0)}</td>
                  <td data-l="ctr" className="r">{pct(x.ctr)}</td>
                  <td data-l="frequency" className="r" style={{ color: (x.frequency ?? 0) > 3 ? "var(--rust)" : undefined }}>{x.frequency?.toFixed(2) ?? "–"}</td>
                </tr>
              )) : <tr><td colSpan={7} className="empty">no ad spent anything in the last 7 days</td></tr>}
            </tbody>
          </table>
        </div>
        {history.length > 1 && (
          <details className="card" style={{ marginTop: 16 }}>
            <summary style={{ cursor: "pointer", fontFamily: "var(--serif)", fontSize: 22 }}>past reads <span className="muted" style={{ fontSize: 13, fontFamily: "inherit" }}>· {history.length - 1} earlier, to see whether the fixes worked</span></summary>
            <div style={{ marginTop: 10 }}>
              {history.slice(1).map((h) => (
                <div key={h.at} className="setrow" style={{ display: "block" }}>
                  <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "baseline" }}>
                    <b>{sd(h.at)} · {stime(h.at)}</b>
                    <small className="muted">7 days: {inr(h.spend7)} spent{h.leads7 ? ` · ${fN(h.leads7)} leads · ${inr((h.spend7 ?? 0) / h.leads7)} each` : ""}</small>
                  </div>
                  <p style={{ margin: "4px 0", fontSize: 14 }}>{h.summary}</p>
                  {h.fix_now.length > 0 && <ol className="muted" style={{ margin: 0, paddingLeft: 18, fontSize: 13, display: "grid", gap: 2 }}>{h.fix_now.map((t, i) => <li key={i}>{t}</li>)}</ol>}
                </div>
              ))}
            </div>
          </details>
        )}
        <p className="muted" style={{ fontSize: 12.5, marginTop: 10 }}>&quot;result&quot; follows each campaign&apos;s goal: leads for lead campaigns, landing page views for traffic, reach for awareness. frequency above 3 (red) means the same people keep seeing the ad. meta can&apos;t see bookings, so check which leads actually booked.</p>
      </>}
    </section>
  );
}
