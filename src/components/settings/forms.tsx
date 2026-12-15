"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  addChannel, addKeyDate, addMember, changeMyPassword, deleteChannel, removeKeyDate, removeMember, resetPassword, runSyncNow, saveChannel, setRole,
} from "@/app/(app)/settings/actions";
import { setWeeklyTarget } from "@/app/(app)/actions";

type R = { ok: true; message?: string } | { ok: false; error: string };

function useAct() {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const router = useRouter();
  const act = (fn: () => Promise<R>, after?: () => void) =>
    start(async () => {
      const r = await fn();
      setMsg(r.ok ? (r.message ? { ok: true, text: r.message } : null) : { ok: false, text: r.error });
      if (r.ok) { after?.(); router.refresh(); }
    });
  const note = msg && <p className={msg.ok ? "ok" : "err"} role="status" style={{ margin: "6px 0 0" }}>{msg.text}</p>;
  return { pending, act, note };
}

export function MemberRow({ email, role, joined, me }: { email: string; role: string; joined: boolean; me: boolean }) {
  const { pending, act, note } = useAct();
  const [reset, setReset] = useState(false);
  const [pw, setPw] = useState("");
  return (
    <div className="setrow" style={{ display: "block" }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
        <span>{email}{me && <span className="muted"> (you)</span>}{!joined && <small className="muted"> · hasn&apos;t signed in yet</small>}</span>
        <span className="acts" style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <select aria-label={`role for ${email}`} value={role} disabled={pending} onChange={(e) => act(() => setRole(email, e.target.value))} style={{ width: "auto", minHeight: 36, fontSize: 14 }}>
            <option value="owner">owner</option><option value="editor">editor</option><option value="viewer">viewer</option>
          </select>
          {!me && <button className="linkbtn" disabled={pending} onClick={() => setReset((x) => !x)}>reset password</button>}
          {!me && <button className="linkbtn bad" disabled={pending} onClick={() => confirm(`remove ${email}?`) && act(() => removeMember(email))}>remove</button>}
        </span>
      </div>
      {reset && (
        <form className="qa" style={{ margin: "8px 0 0" }} onSubmit={(e) => { e.preventDefault(); act(() => resetPassword(email, pw), () => { setPw(""); setReset(false); }); }}>
          <input type="password" autoComplete="new-password" placeholder="new password (10+ characters)" aria-label={`new password for ${email}`} value={pw} onChange={(e) => setPw(e.target.value)} />
          <button disabled={pending || pw.length < 10}>set</button>
        </form>
      )}
      {note}
    </div>
  );
}

export function AddMember() {
  const [email, setEmail] = useState("");
  const [role, setRoleV] = useState("editor");
  const [pw, setPw] = useState("");
  const { pending, act, note } = useAct();
  return (
    <form onSubmit={(e) => { e.preventDefault(); act(() => addMember(email, role, pw), () => { setEmail(""); setPw(""); }); }}>
      <div className="inline">
        <input type="email" required placeholder="name@example.com" aria-label="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <input type="password" required minLength={10} autoComplete="new-password" placeholder="initial password" aria-label="initial password" value={pw} onChange={(e) => setPw(e.target.value)} />
        <select aria-label="role" value={role} onChange={(e) => setRoleV(e.target.value)} style={{ flex: "0 0 auto" }}>
          <option value="editor">editor</option><option value="viewer">viewer</option><option value="owner">owner</option>
        </select>
        <button className="pri" disabled={pending}>add</button>
      </div>
      {note}
    </form>
  );
}

export function ChangeMyPassword() {
  const [cur, setCur] = useState("");
  const [next, setNext] = useState("");
  const { pending, act, note } = useAct();
  return (
    <form onSubmit={(e) => { e.preventDefault(); act(() => changeMyPassword(cur, next), () => { setCur(""); setNext(""); }); }}>
      <div className="inline">
        <input type="password" required autoComplete="current-password" placeholder="current password" aria-label="current password" value={cur} onChange={(e) => setCur(e.target.value)} />
        <input type="password" required minLength={10} autoComplete="new-password" placeholder="new password (10+ characters)" aria-label="new password" value={next} onChange={(e) => setNext(e.target.value)} />
        <button className="pri" disabled={pending}>change</button>
      </div>
      {note}
    </form>
  );
}

export function TargetForm({ value }: { value: number }) {
  const [v, setV] = useState(value);
  const { pending, act, note } = useAct();
  return (
    <form className="inline" onSubmit={(e) => { e.preventDefault(); act(async () => { const r = await setWeeklyTarget(v); return r && "error" in r ? { ok: false, error: r.error as string } : { ok: true, message: "saved" }; }); }}>
      <input type="number" min={1} max={50} value={v} onChange={(e) => setV(+e.target.value)} aria-label="posts per week" style={{ flex: "0 0 90px" }} />
      <span className="muted" style={{ fontSize: 14 }}>posts a week</span>
      <button disabled={pending || v === value}>save</button>
      {note}
    </form>
  );
}

export function KeyDates({ dates }: { dates: { id: string; date: string; label: string; past: boolean }[] }) {
  const [date, setDate] = useState("");
  const [label, setLabel] = useState("");
  const { pending, act, note } = useAct();
  return (
    <div>
      {dates.length === 0 ? <p className="empty">no key dates yet. launches, festivals, long weekends, retreats.</p> : (
        <div style={{ marginBottom: 10 }}>
          {dates.map((d) => (
            <div key={d.id} className="setrow" style={{ opacity: d.past ? 0.55 : 1 }}>
              <span>{d.date} · {d.label}</span>
              <button className="linkbtn bad" disabled={pending} onClick={() => act(() => removeKeyDate(d.id))} aria-label={`remove ${d.label}`}>remove</button>
            </div>
          ))}
        </div>
      )}
      <form className="inline" onSubmit={(e) => { e.preventDefault(); act(() => addKeyDate(date, label), () => setLabel("")); }}>
        <input type="date" required aria-label="date" value={date} onChange={(e) => setDate(e.target.value)} style={{ flex: "0 0 170px" }} />
        <input required placeholder="label" aria-label="label" value={label} onChange={(e) => setLabel(e.target.value)} />
        <button disabled={pending}>add</button>
      </form>
      {note}
    </div>
  );
}

type ChanIn = { id: string; label: string; ig_username: string | null; color: string };

export function ChannelRow({ c }: { c: ChanIn }) {
  const [v, setV] = useState(c);
  const { pending, act, note } = useAct();
  const dirty = v.label !== c.label || (v.ig_username ?? "") !== (c.ig_username ?? "") || v.color.toLowerCase() !== c.color.toLowerCase();
  return (
    <div className="setrow" style={{ display: "block" }}>
      <div className="inline">
        <input type="color" aria-label={`${c.id} colour`} value={v.color} onChange={(e) => setV({ ...v, color: e.target.value })} style={{ flex: "0 0 48px", padding: 4 }} />
        <span className="muted" style={{ flex: "0 0 70px", fontSize: 13 }}>{c.id}</span>
        <input aria-label={`${c.id} label`} value={v.label} onChange={(e) => setV({ ...v, label: e.target.value })} />
        <input aria-label={`${c.id} instagram username`} placeholder="manual (no instagram)" value={v.ig_username ?? ""} onChange={(e) => setV({ ...v, ig_username: e.target.value || null })} />
        {dirty && <button className="pri" disabled={pending} onClick={() => act(() => saveChannel(c.id, v))}>save</button>}
        <button className="linkbtn bad" disabled={pending} onClick={() => confirm(`delete channel ${c.label}?`) && act(() => deleteChannel(c.id))}>delete</button>
      </div>
      {note}
    </div>
  );
}

export function AddChannel() {
  const blank: ChanIn = { id: "", label: "", ig_username: null, color: "#a39a8e" };
  const [v, setV] = useState<ChanIn>(blank);
  const { pending, act, note } = useAct();
  return (
    <form onSubmit={(e) => { e.preventDefault(); act(() => addChannel(v.id, v), () => setV(blank)); }}>
      <div className="inline">
        <input type="color" aria-label="colour" value={v.color} onChange={(e) => setV({ ...v, color: e.target.value })} style={{ flex: "0 0 48px", padding: 4 }} />
        <input required placeholder="id (e.g. luna)" aria-label="id" value={v.id} onChange={(e) => setV({ ...v, id: e.target.value })} />
        <input required placeholder="label" aria-label="label" value={v.label} onChange={(e) => setV({ ...v, label: e.target.value })} />
        <input placeholder="instagram username" aria-label="instagram username" value={v.ig_username ?? ""} onChange={(e) => setV({ ...v, ig_username: e.target.value || null })} />
        <button disabled={pending}>add channel</button>
      </div>
      {note}
    </form>
  );
}

export function SyncNow() {
  const { pending, act, note } = useAct();
  return (
    <div>
      <button className="ai" disabled={pending} onClick={() => act(runSyncNow)}>{pending ? "syncing…" : "run sync now"}</button>
      {note}
    </div>
  );
}
