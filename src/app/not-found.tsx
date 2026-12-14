import Link from "next/link";

export default function NotFound() {
  return (
    <div className="container-page py-24 text-center">
      <p className="eyebrow">404</p>
      <h1 className="mt-2 text-5xl">Not in the records</h1>
      <p className="mx-auto mt-3 max-w-md text-ink-3">We could not find that page. The college or course may have been renamed.</p>
      <div className="mt-6 flex justify-center gap-4 text-sm">
        <Link className="link" href="/discover">Search colleges</Link>
        <Link className="link" href="/">Home</Link>
      </div>
    </div>
  );
}
