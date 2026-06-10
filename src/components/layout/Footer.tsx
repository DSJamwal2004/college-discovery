// src/components/layout/Footer.tsx
import Link from "next/link";
import { GraduationCap } from "lucide-react";

export function Footer() {
  return (
    <footer className="bg-slate-950 text-slate-400 mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="col-span-1">
            <div className="flex items-center gap-2 mb-3">
              <div className="w-7 h-7 bg-navy-800 rounded-md flex items-center justify-center">
                <GraduationCap className="w-4 h-4 text-amber-400" />
              </div>
              <span className="font-bold text-white text-base">
                Admit<span className="text-amber-500">IQ</span>
              </span>
            </div>
            <p className="text-sm text-slate-500 leading-relaxed">
              India's smartest college discovery platform. Find, compare, and save colleges that match your goals.
            </p>
          </div>

          <div>
            <h4 className="text-white text-sm font-semibold mb-3">Explore</h4>
            <ul className="space-y-2 text-sm">
              <li><Link href="/colleges" className="hover:text-white transition-colors">All Colleges</Link></li>
              <li><Link href="/colleges?category=ENGINEERING" className="hover:text-white transition-colors">Engineering</Link></li>
              <li><Link href="/colleges?category=MANAGEMENT" className="hover:text-white transition-colors">Management</Link></li>
              <li><Link href="/compare" className="hover:text-white transition-colors">Compare Colleges</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-white text-sm font-semibold mb-3">Account</h4>
            <ul className="space-y-2 text-sm">
              <li><Link href="/login" className="hover:text-white transition-colors">Sign In</Link></li>
              <li><Link href="/register" className="hover:text-white transition-colors">Create Account</Link></li>
              <li><Link href="/saved" className="hover:text-white transition-colors">Saved Colleges</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-white text-sm font-semibold mb-3">Top Colleges</h4>
            <ul className="space-y-2 text-sm">
              <li><Link href="/colleges/iit-bombay" className="hover:text-white transition-colors">IIT Bombay</Link></li>
              <li><Link href="/colleges/iim-ahmedabad" className="hover:text-white transition-colors">IIM Ahmedabad</Link></li>
              <li><Link href="/colleges/bits-pilani" className="hover:text-white transition-colors">BITS Pilani</Link></li>
              <li><Link href="/colleges/nit-trichy" className="hover:text-white transition-colors">NIT Trichy</Link></li>
            </ul>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-slate-800 text-xs text-slate-600 flex flex-col sm:flex-row justify-between gap-2">
          <p>© 2025 AdmitIQ. Built as an internship assignment demo.</p>
          <p>Data is illustrative and not official placement/admission data.</p>
        </div>
      </div>
    </footer>
  );
}
