import { redirect } from "next/navigation";

// old /planner links: ideas or the calendar
export default async function Page({ searchParams }: { searchParams: Promise<{ tab?: string; item?: string }> }) {
  const { tab, item } = await searchParams;
  const to = tab === "ideas" ? "ideas" : "calendar";
  redirect(`/${to}${item ? `?item=${encodeURIComponent(item)}` : ""}`);
}
