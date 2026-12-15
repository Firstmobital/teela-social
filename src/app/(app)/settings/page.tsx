import { requireMember } from "@/lib/auth";
import { db } from "@/lib/db/sql";
import { getChannels } from "@/lib/channels";
import { showDateTime, today } from "@/lib/time";
import { AddChannel, AddMember, ChangeMyPassword, ChannelRow, KeyDates, MemberRow, SyncNow, TargetForm } from "@/components/settings/forms";

export const metadata = { title: "settings · Social command center" };
export const maxDuration = 300; // the direct-call fallback of "run sync now" can take a while

export default async function Settings() {
  const me = await requireMember("owner");
  const sql = db();
  const [members, dates, settings, logs, channels, cron, vault] = await Promise.all([
    sql<{ email: string; role: string; last_login_at: Date | null }[]>`select email, role, last_login_at from social.members order by role = 'owner' desc, role, email`,
    sql<{ id: string; date: string; label: string }[]>`select id, date::text as date, label from social.key_dates where date >= ${today()}::date - 30 order by date`,
    sql<{ weekly_target: number }[]>`select weekly_target from social.settings limit 1`,
    sql<{ id: number; at: Date; ok: boolean; message: string | null }[]>`select id, at, ok, message from social.sync_log order by at desc limit 10`,
    getChannels(),
    sql<{ active: boolean }[]>`select active from cron.job where jobname = 'ig-sync-every-6h'`,
    sql<{ ok: boolean }[]>`select exists(select 1 from vault.secrets where name = 'social_ig_sync_key') as ok`,
  ]);
  const t = today();

  return (
    <section>
      <div className="vh"><div><h1>settings</h1><p>members, sync, targets, key dates and channels. owners only.</p></div></div>
      <div className="two">
        <div style={{ display: "grid", gap: 16, alignContent: "start" }}>
          <div className="card">
            <h3>members</h3>
            <div style={{ marginBottom: 12 }}>
              {members.map((m) => <MemberRow key={m.email} email={m.email} role={m.role} joined={!!m.last_login_at} me={m.email === me.email} />)}
            </div>
            <AddMember />
            <p className="muted" style={{ fontSize: 13, margin: "10px 0 0" }}>viewer: read only · editor: planner + ai · owner: everything here. you set an initial password; they sign in and should change it.</p>
          </div>
          <div className="card">
            <h3>my password</h3>
            <ChangeMyPassword />
            <p className="muted" style={{ fontSize: 13, margin: "8px 0 0" }}>changing it signs out your other devices.</p>
          </div>
          <div className="card" id="key-dates">
            <h3>key dates</h3>
            <KeyDates dates={dates.map((d) => ({ ...d, past: d.date < t }))} />
            <p className="muted" style={{ fontSize: 13, margin: "8px 0 0" }}>used by &ldquo;timely angles&rdquo; on trends. dates older than 30 days are hidden.</p>
          </div>
          <div className="card">
            <h3>channels</h3>
            <div style={{ marginBottom: 12 }}>
              {channels.map((c) => <ChannelRow key={c.id + c.color + c.label + c.ig_username} c={{ id: c.id, label: c.label, ig_username: c.ig_username, color: c.color }} />)}
            </div>
            <AddChannel />
            <p className="muted" style={{ fontSize: 13, margin: "10px 0 0" }}>instagram channels map to synced accounts by username. leave it empty for manual channels like linkedin.</p>
          </div>
        </div>
        <div style={{ display: "grid", gap: 16, alignContent: "start" }}>
          <div className="dark">
            <h3>instagram sync</h3>
            <p>
              {cron[0] ? (cron[0].active ? "runs every 6 hours." : "schedule is paused.") : "no schedule set up."}{" "}
              {vault[0]?.ok ? "vault key is set." : "vault key missing: the schedule does nothing until it's added (see readme)."}
            </p>
            <SyncNow />
            <div style={{ marginTop: 14 }}>
              {logs.length === 0 ? <p>no syncs yet.</p> : logs.map((l) => (
                <div key={l.id} className="sug" style={{ marginTop: 6 }}>
                  <b style={{ color: l.ok ? "#6fa58b" : "#e47a45" }}>{l.ok ? "● synced" : "▲ failed"} · {showDateTime(l.at)}</b>
                  <em style={{ margin: 0, wordBreak: "break-word" }}>{l.message}</em>
                </div>
              ))}
            </div>
          </div>
          <div className="card">
            <h3>posting target</h3>
            <TargetForm value={settings[0]?.weekly_target ?? 5} />
            <p className="muted" style={{ fontSize: 13, margin: "8px 0 0" }}>drives the consistency ring on overview (target × 4 over 28 days).</p>
          </div>
        </div>
      </div>
    </section>
  );
}
