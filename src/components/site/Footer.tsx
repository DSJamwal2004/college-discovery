import Link from "next/link";

export function Footer() {
  return (
    <footer className="mt-24 border-t border-line">
      <div className="container-page grid gap-8 py-10 text-sm sm:grid-cols-[2fr_1fr_1fr]">
        <div className="max-w-md space-y-2">
          <p className="font-display text-lg">AdmitIQ</p>
          <p className="text-ink-3">
            Every figure on AdmitIQ carries its source and verification status. Unverified values are labelled, and missing data is shown as missing. Always confirm
            fees, dates and eligibility on the institution&apos;s official website before you apply.
          </p>
        </div>
        <div className="space-y-2">
          <p className="eyebrow">Explore</p>
          <ul className="space-y-1 text-ink-2">
            <li><Link className="link" href="/discover">Discover colleges</Link></li>
            <li><Link className="link" href="/courses">Courses</Link></li>
            <li><Link className="link" href="/exams">Entrance exams</Link></li>
            <li><Link className="link" href="/recommend">Personal matches</Link></li>
          </ul>
        </div>
        <div className="space-y-2">
          <p className="eyebrow">Trust</p>
          <ul className="space-y-1 text-ink-2">
            <li><Link className="link" href="/methodology">Data &amp; methodology</Link></li>
            <li><Link className="link" href="/methodology#report">Report an error</Link></li>
            <li><a className="link" href="https://www.nirfindia.org/" target="_blank" rel="noopener noreferrer">NIRF (official)</a></li>
          </ul>
        </div>
      </div>
    </footer>
  );
}
