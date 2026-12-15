import Link from "next/link";
import { BrandLogo } from "@/components/ui/BrandLogo";

export function PublicFooter() {
  return (
    <footer className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <BrandLogo />
            <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">
              Post · Connect · Grow — Uganda&apos;s B2B demand-generation and verified business matching network.
            </p>
          </div>

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              For Customers
            </h4>
            <ul className="mt-3 space-y-2 text-sm text-[var(--text-secondary)]">
              <li><Link href="/app/customer/requests/new" className="hover:text-[#DC2626]">Submit a Request</Link></li>
              <li><Link href="/how-it-works" className="hover:text-[#DC2626]">How It Works</Link></li>
              <li><Link href="/categories" className="hover:text-[#DC2626]">Categories</Link></li>
              <li><Link href="/coverage" className="hover:text-[#DC2626]">Uganda Coverage</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              For Businesses
            </h4>
            <ul className="mt-3 space-y-2 text-sm text-[var(--text-secondary)]">
              <li><Link href="/for-businesses" className="hover:text-[#DC2626]">Partner With Us</Link></li>
              <li><Link href="/register?role=merchant" className="hover:text-[#DC2626]">Register a Business</Link></li>
              <li><Link href="/pricing" className="hover:text-[#DC2626]">Pricing &amp; Plans</Link></li>
              <li><Link href="/businesses" className="hover:text-[#DC2626]">Verified Businesses</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Company &amp; Trust
            </h4>
            <ul className="mt-3 space-y-2 text-sm text-[var(--text-secondary)]">
              <li><Link href="/about" className="hover:text-[#DC2626]">About</Link></li>
              <li><Link href="/faq" className="hover:text-[#DC2626]">FAQ</Link></li>
              <li><Link href="/contact" className="hover:text-[#DC2626]">Contact</Link></li>
              <li><Link href="/privacy" className="hover:text-[#DC2626]">Privacy Policy</Link></li>
              <li><Link href="/terms" className="hover:text-[#DC2626]">Terms of Service</Link></li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-4 border-t border-[var(--border-subtle)] pt-6 text-xs text-[var(--text-muted)] sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} DemandBridge Uganda. All rights reserved.</p>
          <p>Midnight Commerce · Built for verified commercial demand matching.</p>
        </div>
      </div>
    </footer>
  );
}
