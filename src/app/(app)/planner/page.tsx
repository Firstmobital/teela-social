import Link from "next/link";
import { requireMember, can } from "@/lib/auth";
import { getChannelFilter, getChannels } from "@/lib/channels";
import { loadItems, loadLinkSuggestions, loadPostedChips } from "@/lib/queries/planner";
import { addDays, today } from "@/lib/time";
import { Calendar } from "@/components/planner/calendar";
import { Ideas } from "@/components/planner/ideas";
import { Research } from "@/components/planner/research";
import { Develop } from "@/components/planner/develop";
import { Film } from "@/components/planner/film";

export const metadata = { title: "planner · teela social" };

const TABS = ["calendar", "ideas", "research", "develop", "film"] as const;
type Tab = (typeof TABS)[number];

export default async function Planner({ searchParams }: { searchParams: Promise<{ tab?: string; item?: string; m?: string }> }) {
  const viewer = await requireMember("viewer");
  const sp = await searchParams;
  const tab: Tab = TABS.includes(sp.tab as Tab) ? (sp.tab as Tab) : "calendar";
  const t = today();
  const month = /^\d{4}-\d{2}$/.test(sp.m ?? "") ? sp.m! : t.slice(0, 7);
  const item = sp.item && /^[0-9a-f-]{36}$/.test(sp.item) ? sp.item : null;

  const [channels, filter] = await Promise.all([getChannels(), getChannelFilter()]);
  const chs = channels.map(({ id, label, color }) => ({ id, label, color }));
  const canEdit = can(viewer, "editor");

  // the calendar shows items across all channels and filters client-side; other tabs follow the sidebar
  const items = await loadItems(tab === "calendar" ? "all" : filter);
  const counts = Object.fromEntries(TABS.map((x) => [x, 0])) as Record<Tab, number>;
  for (const i of items) {
    if (i.stage === "idea") counts.ideas++;
    if (i.stage === "research") counts.research++;
    if (["research", "develop", "film", "edit"].includes(i.stage)) counts.develop++;
    if (i.stage === "film") counts.film++;
  }

  let body: React.ReactNode;
  if (tab === "calendar") {
    const [posted, suggestions] = await Promise.all([
      loadPostedChips("all", addDays(month + "-01", -7), addDays(month + "-01", 42)),
      loadLinkSuggestions("all"),
    ]);
    body = (
      <Calendar items={items} channels={chs} posted={posted} suggestions={suggestions} month={month} today={t}
        canEdit={canEdit} defaultChannel={filter} openItem={item} />
    );
  } else if (tab === "ideas") body = <Ideas items={items} channels={chs} canEdit={canEdit} defaultChannel={filter} />;
  else if (tab === "research") body = <Research items={items} channels={chs} canEdit={canEdit} />;
  else if (tab === "develop") body = <Develop items={items} channels={chs} canEdit={canEdit} selected={item} />;
  else body = <Film items={items} channels={chs} canEdit={canEdit} />;

  return (
    <div className="max-w-7xl">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-ink-3">{canEdit ? "idea → research → develop → film → edit → scheduled → posted" : "read only · ask the owner for editor access to make changes"}</p>
          <h1 className="font-serif text-5xl leading-tight">planner</h1>
        </div>
        <nav className="inline-flex rounded-lg border border-line p-0.5 text-sm" aria-label="planner sections">
          {TABS.map((x) => (
            <Link key={x} href={`/planner?tab=${x}`} aria-current={tab === x ? "page" : undefined}
              className={`rounded-md px-3 py-1 ${tab === x ? "bg-surface-3 text-ink" : "text-ink-3 hover:text-ink-2"}`}>
              {x}{x !== "calendar" && counts[x] ? <span className="ml-1 text-ink-3 tabular">{counts[x]}</span> : null}
            </Link>
          ))}
        </nav>
      </header>
      {body}
    </div>
  );
}
