export default function Loading() {
  return (
    <div className="max-w-6xl animate-pulse" aria-busy="true" aria-label="loading">
      <div className="mb-8 h-14 w-64 rounded bg-surface-2" />
      <div className="mb-6 h-14 rounded-xl bg-surface-2" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => <div key={i} className="h-32 rounded-xl bg-surface-2" />)}
      </div>
      <div className="mt-4 h-72 rounded-xl bg-surface-2" />
    </div>
  );
}
