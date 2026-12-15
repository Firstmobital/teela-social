import { redirect } from "next/navigation";

// the planner is split into ideas / research / develop / film / calendar, like the prototype
export default async function Page({ searchParams }: { searchParams: Promise<{ tab?: string; item?: string }> }) {
  const { tab, item } = await searchParams;
  const to = ["ideas", "research", "develop", "film"].includes(tab ?? "") ? tab! : "calendar";
  redirect(`/${to}${item ? `?item=${encodeURIComponent(item)}` : ""}`);
}
