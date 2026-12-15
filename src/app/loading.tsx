/** Shown instantly while a page loads, so a tap never feels ignored. */
export default function Loading() {
  return (
    <div className="mx-auto w-full max-w-6xl px-5 py-12 md:px-8" role="status" aria-label="Loading">
      <div className="h-1 w-full overflow-hidden rounded-full bg-ink/5">
        <div className="h-full w-1/3 animate-[loadbar_1.1s_ease-in-out_infinite] rounded-full bg-forest/60" />
      </div>
      <div className="mt-10 animate-pulse space-y-4">
        <div className="h-4 w-32 rounded bg-ink/10" />
        <div className="h-10 w-2/3 max-w-md rounded bg-ink/10" />
        <div className="h-4 w-1/2 max-w-sm rounded bg-ink/10" />
        <div className="grid gap-5 pt-6 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-64 rounded-2xl bg-ink/5" />
          ))}
        </div>
      </div>
    </div>
  );
}
