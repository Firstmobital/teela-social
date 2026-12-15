"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { addChannel, addKeyDate, addMember, changeMyPassword, deleteChannel, removeKeyDate, removeMember, resetPassword, runSyncNow, saveChannel, setRole } from "@/app/(app)/settings/actions";

const inp = "rounded-md border border-line bg-surface px-2.5 py-1 text-sm outline-none focus:border-accent";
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
  const note = msg && <p className={`mt-2 text-xs ${msg.ok ? "text-good" : "text-bad"}`} role="status">{msg.text}</p>;
  return { pending, act, note };
}

export function MemberRow({ email, role, joined, me }: { email: string; role: string; joined: boolean; me: boolean }) {
  const { pending, act, note } = useAct();
  const [reset, setReset] = useState(false);
  const [pw, setPw] = useState("");
  return (
    <li className="py-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm">{email}{me && <span className="text-ink-3"> (you)</span>}{!joined && <span className="ml-2 text-xs text-ink-3">hasn&apos;t signed in yet</span>}</span>
        <span className="flex items-center gap-3">
          <select aria-label={`role for ${email}`} className={inp} value={role} disabled={pending} onChange={(e) => act(() => setRole(email, e.target.value))}>
            <option value="owner">owner</option><option value="editor">editor</option><option value="viewer">viewer</option>
          </select>
          {!me && <button disabled={pending} className="text-xs text-ink-3 hover:text-ink" onClick={() => setReset((x) => !x)}>reset password</button>}
          {!me && <button disabled={pending} className="text-xs text-ink-3 hover:text-bad" onClick={() => confirm(`remove ${email}?`) && act(() => removeMember(email))}>remove</button>}
        </span>
      </div>
      {reset && (
        <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); act(() => resetPassword(email, pw), () => { setPw(""); setReset(false); }); }}>
          <input type="password" autoComplete="new-password" placeholder="new password (10+ characters)" aria-label={`new password for ${email}`} className={`${inp} flex-1`} value={pw} onChange={(e) => setPw(e.target.value)} />
          <button disabled={pending || pw.length < 10} className="rounded-md border border-line px-3 text-sm hover:bg-surface-3 disabled:opacity-50">set</button>
        </form>
      )}
      {note}
    </li>
  );
}

export function AddMember() {
  const [email, setEmail] = useState("");
  const [role, setRoleV] = useState("editor");
  const [pw, setPw] = useState("");
  const { pending, act, note } = useAct();
  return (
    <form onSubmit={(e) => { e.preventDefault(); act(() => addMember(email, role, pw), () => { setEmail(""); setPw(""); }); }}>
      <div className="flex flex-wrap gap-2">
        <input type="email" required placeholder="name@example.com" aria-label="email" className={`${inp} min-w-56 flex-1`} value={email} onChange={(e) => setEmail(e.target.value)} />
        <input type="password" required minLength={10} autoComplete="new-password" placeholder="initial password" aria-label="initial password" className={`${inp} w-44`} value={pw} onChange={(e) => setPw(e.target.value)} />
        <select aria-label="role" className={inp} value={role} onChange={(e) => setRoleV(e.target.value)}>
          <option value="editor">editor</option><option value="viewer">viewer</option><option value="owner">owner</option>
        </select>
        <button disabled={pending} className="rounded-md bg-accent px-3 text-sm font-medium text-black disabled:opacity-50">add</button>
      </div>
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
      {dates.length === 0 ? <p className="mb-3 text-sm text-ink-3">no key dates yet. launches, festivals, long weekends, retreats.</p> : (
        <ul className="mb-3 divide-y divide-line">
          {dates.map((d) => (
            <li key={d.id} className={`flex items-center justify-between py-1.5 text-sm ${d.past ? "text-ink-3" : ""}`}>
              <span><span className="tabular text-ink-2">{d.date}</span> · {d.label}</span>
              <button disabled={pending} className="text-xs text-ink-3 hover:text-bad" onClick={() => act(() => removeKeyDate(d.id))} aria-label={`remove ${d.label}`}>✕</button>
            </li>
          ))}
        </ul>
      )}
      <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); act(() => addKeyDate(date, label), () => { setLabel(""); }); }}>
        <input type="date" required aria-label="date" className={inp} value={date} onChange={(e) => setDate(e.target.value)} />
        <input required placeholder="label" aria-label="label" className={`${inp} min-w-48 flex-1`} value={label} onChange={(e) => setLabel(e.target.value)} />
        <button disabled={pending} className="rounded-md border border-line px-3 text-sm hover:bg-surface-3 disabled:opacity-50">add</button>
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
    <li className="py-2">
      <div className="flex flex-wrap items-center gap-2">
        <input type="color" aria-label={`${c.id} colour`} value={v.color} onChange={(e) => setV({ ...v, color: e.target.value })} className="h-7 w-9 cursor-pointer rounded border border-line bg-transparent" />
        <span className="w-20 text-xs text-ink-3">{c.id}</span>
        <input aria-label={`${c.id} label`} className={`${inp} w-36`} value={v.label} onChange={(e) => setV({ ...v, label: e.target.value })} />
        <input aria-label={`${c.id} instagram username`} placeholder="manual (no instagram)" className={`${inp} w-44`} value={v.ig_username ?? ""} onChange={(e) => setV({ ...v, ig_username: e.target.value || null })} />
        {dirty && <button disabled={pending} className="text-sm text-accent" onClick={() => act(() => saveChannel(c.id, v))}>save</button>}
        <button disabled={pending} className="ml-auto text-xs text-ink-3 hover:text-bad" onClick={() => confirm(`delete channel ${c.label}?`) && act(() => deleteChannel(c.id))}>delete</button>
      </div>
      {note}
    </li>
  );
}

export function AddChannel() {
  const [v, setV] = useState<ChanIn>({ id: "", label: "", ig_username: null, color: "#a39a8e" });
  const { pending, act, note } = useAct();
  return (
    <form onSubmit={(e) => { e.preventDefault(); act(() => addChannel(v.id, v), () => setV({ id: "", label: "", ig_username: null, color: "#a39a8e" })); }}>
      <div className="flex flex-wrap items-center gap-2">
        <input type="color" aria-label="colour" value={v.color} onChange={(e) => setV({ ...v, color: e.target.value })} className="h-7 w-9 cursor-pointer rounded border border-line bg-transparent" />
        <input required placeholder="id (e.g. luna)" aria-label="id" className={`${inp} w-28`} value={v.id} onChange={(e) => setV({ ...v, id: e.target.value })} />
        <input required placeholder="label" aria-label="label" className={`${inp} w-36`} value={v.label} onChange={(e) => setV({ ...v, label: e.target.value })} />
        <input placeholder="instagram username" aria-label="instagram username" className={`${inp} w-44`} value={v.ig_username ?? ""} onChange={(e) => setV({ ...v, ig_username: e.target.value || null })} />
        <button disabled={pending} className="rounded-md border border-line px-3 py-1 text-sm hover:bg-surface-3 disabled:opacity-50">add channel</button>
      </div>
      {note}
    </form>
  );
}

export function SyncNow() {
  const { pending, act, note } = useAct();
  return (
    <div>
      <button disabled={pending} onClick={() => act(runSyncNow)} className="rounded-md bg-accent px-3 py-1.5 text-sm font-medium text-black disabled:opacity-50">
        {pending ? "syncing…" : "run sync now"}
      </button>
      {note}
    </div>
  );
}

export function ChangeMyPassword() {
  const [cur, setCur] = useState("");
  const [next, setNext] = useState("");
  const { pending, act, note } = useAct();
  return (
    <form onSubmit={(e) => { e.preventDefault(); act(() => changeMyPassword(cur, next), () => { setCur(""); setNext(""); }); }}>
      <div className="flex flex-wrap gap-2">
        <input type="password" required autoComplete="current-password" placeholder="current password" aria-label="current password" className={`${inp} w-48`} value={cur} onChange={(e) => setCur(e.target.value)} />
        <input type="password" required minLength={10} autoComplete="new-password" placeholder="new password (10+ characters)" aria-label="new password" className={`${inp} w-60`} value={next} onChange={(e) => setNext(e.target.value)} />
        <button disabled={pending} className="rounded-md bg-accent px-3 text-sm font-medium text-black disabled:opacity-50">change</button>
      </div>
      {note}
    </form>
  );
}
