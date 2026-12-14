import { requireMember } from "@/lib/auth";

export default async function Page() {
  await requireMember("viewer");
  return (
    <div className="max-w-lg space-y-2">
      <h1 className="font-serif text-4xl">trends &amp; angles</h1>
      <p className="text-sm text-ink-3">not built yet — coming in a later step.</p>
    </div>
  );
}
