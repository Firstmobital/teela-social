// Everything user-facing is Asia/Kolkata. IST is a fixed +05:30 (no DST), so
// day arithmetic can be done by shifting instants.
export const TZ = "Asia/Kolkata";
const IST_MS = 330 * 60 * 1000;
const DAY = 864e5;

/** 'YYYY-MM-DD' of the IST calendar day containing `d`. */
export function istDay(d: Date | string | number): string {
  return new Date(new Date(d).getTime() + IST_MS).toISOString().slice(0, 10);
}

/** UTC instant at which IST day `ymd` starts. */
export function istDayStart(ymd: string): Date {
  return new Date(Date.parse(ymd + "T00:00:00Z") - IST_MS);
}

export function addDays(ymd: string, n: number): string {
  return new Date(Date.parse(ymd + "T00:00:00Z") + n * DAY).toISOString().slice(0, 10);
}

export function today(): string {
  return istDay(Date.now());
}

/** 0 = monday … 6 = sunday, for an IST day. */
export function weekdayIdx(ymd: string): number {
  return (new Date(ymd + "T00:00:00Z").getUTCDay() + 6) % 7;
}
export const WEEKDAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];

export function istHour(d = new Date()): number {
  return new Date(d.getTime() + IST_MS).getUTCHours();
}

export function greeting(d = new Date()): string {
  const h = istHour(d);
  if (h < 5) return "still up";
  if (h < 12) return "good morning";
  if (h < 17) return "good afternoon";
  if (h < 21) return "good evening";
  return "good night";
}

const fmtDate = new Intl.DateTimeFormat("en-IN", { timeZone: TZ, day: "numeric", month: "short" });
const fmtDateY = new Intl.DateTimeFormat("en-IN", { timeZone: TZ, day: "numeric", month: "short", year: "numeric" });
const fmtDateTime = new Intl.DateTimeFormat("en-IN", { timeZone: TZ, day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

export function showDate(d: Date | string, withYear = false) {
  return (withYear ? fmtDateY : fmtDate).format(new Date(d)).toLowerCase();
}
export function showDateTime(d: Date | string) {
  return fmtDateTime.format(new Date(d)).toLowerCase();
}

export function ago(d: Date | string, now = Date.now()): string {
  const s = Math.max(0, Math.round((now - new Date(d).getTime()) / 1000));
  if (s < 60) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 48) return `${h}h ago`;
  return `${Math.round(h / 24)}d ago`;
}
