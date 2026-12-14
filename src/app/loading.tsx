export default function Loading() {
  return (
    <div className="container-page py-12" aria-busy="true" aria-label="Loading">
      <div className="h-8 w-48 animate-pulse rounded bg-paper-3/70" />
      <div className="mt-4 h-4 w-96 max-w-full animate-pulse rounded bg-paper-3/60" />
      <div className="mt-10 grid gap-4">
        {[0, 1, 2].map((i) => <div key={i} className="h-24 animate-pulse rounded-lg bg-paper-3/50" />)}
      </div>
    </div>
  );
}
