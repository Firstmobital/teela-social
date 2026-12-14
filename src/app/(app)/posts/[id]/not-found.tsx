import Link from "next/link";

export default function NotFound() {
  return (
    <div className="max-w-lg space-y-2">
      <h1 className="font-serif text-4xl">post not found</h1>
      <p className="text-sm text-ink-3">it may not have synced, or it belongs to an account that isn&apos;t mapped to a channel.</p>
      <Link href="/posts" className="text-sm text-accent">← back to posts</Link>
    </div>
  );
}
