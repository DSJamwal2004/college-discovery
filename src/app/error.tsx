"use client";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="container-page py-24 text-center">
      <p className="eyebrow">Error</p>
      <h1 className="mt-2 text-4xl">Something went wrong</h1>
      <p className="mx-auto mt-3 max-w-md text-ink-3">
        The page could not be loaded. {error.digest ? <span className="num text-xs">Reference {error.digest}</span> : null}
      </p>
      <button onClick={reset} className="mt-6 rounded-md bg-ink px-4 py-2 text-sm text-paper">Try again</button>
    </div>
  );
}
