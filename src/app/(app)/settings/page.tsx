import { requireMember } from "@/lib/auth";
import { db } from "@/lib/db/sql";
import { getChannels } from "@/lib/channels";
import { showDateTime, ago, today } from "@/lib/time";
import { Card } from "@/components/overview/bits";
import { TargetEditor } from "@/components/overview/target-editor";
import { AddChannel, AddMember, ChangeMyPassword, ChannelRow, KeyDates, MemberRow, SyncNow } from "@/components/settings/forms";

export const metadata = { title: "settings · teela social" };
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
    sql<{ schedule: string; active: boolean }[]>`select schedule, active from cron.job where jobname = 'ig-sync-every-6h'`,
    sql<{ ok: boolean }[]>`select exists(select 1 from vault.secrets where name = 'social_ig_sync_key') as ok`,
  ]);
  const t = today();

  return (
    <div className="max-w-4xl space-y-4">
      <header className="mb-4">
        <p className="text-sm text-ink-3">owner only</p>
        <h1 className="font-serif text-5xl leading-tight">settings</h1>
      </header>

      <Card title="members">
        <ul className="mb-4 divide-y divide-line">
          {members.map((m) => <MemberRow key={m.email} email={m.email} role={m.role} joined={!!m.last_login_at} me={m.email === me.email} />)}
        </ul>
        <AddMember />
        <p className="mt-3 text-xs text-ink-3">viewer: read only · editor: planner + ai · owner: everything here. you set an initial password; they sign in at /login and should change it.</p>
      </Card>

      <Card title="my password">
        <ChangeMyPassword />
        <p className="mt-2 text-xs text-ink-3">changing it signs out your other devices.</p>
      </Card>

      <Card title="instagram sync">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 text-sm">
          <div className="space-y-0.5 text-ink-2">
            <p>schedule: {cron[0] ? `${cron[0].active ? "every 6h at :07 utc" : "paused"}` : <span className="text-bad">no cron job</span>}</p>
            <p>vault key: {vault[0]?.ok ? <span className="text-good">set</span> : <span className="text-bad">missing: the schedule does nothing until it&apos;s added (see readme)</span>}</p>
          </div>
          <SyncNow />
        </div>
        {logs.length === 0 ? (
          <p className="text-sm text-ink-3">no syncs yet.</p>
        ) : (
          <ul className="divide-y divide-line text-sm">
            {logs.map((l) => (
              <li key={l.id} className="flex gap-3 py-1.5">
                <span className={l.ok ? "text-good" : "text-bad"} aria-label={l.ok ? "ok" : "failed"}>{l.ok ? "●" : "▲"}</span>
                <span className="w-36 shrink-0 tabular text-ink-2" title={ago(l.at)}>{showDateTime(l.at)}</span>
                <span className="min-w-0 break-words text-ink-3">{l.message}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="posting target">
        <TargetEditor value={settings[0]?.weekly_target ?? 5} />
        <p className="mt-2 text-xs text-ink-3">drives the consistency ring on overview (target × 4 over 28 days).</p>
      </Card>

      <section id="key-dates">
        <Card title="key dates">
          <KeyDates dates={dates.map((d) => ({ ...d, past: d.date < t }))} />
          <p className="mt-3 text-xs text-ink-3">used by &ldquo;timely angles&rdquo; on trends. past dates older than 30 days are hidden.</p>
        </Card>
      </section>

      <Card title="channels">
        <ul className="mb-4 divide-y divide-line">
          {channels.map((c) => <ChannelRow key={c.id + c.color + c.label + c.ig_username} c={{ id: c.id, label: c.label, ig_username: c.ig_username, color: c.color }} />)}
        </ul>
        <AddChannel />
        <p className="mt-3 text-xs text-ink-3">instagram channels map to synced accounts by username. leave it empty for manual channels like linkedin.</p>
      </Card>
    </div>
  );
}
