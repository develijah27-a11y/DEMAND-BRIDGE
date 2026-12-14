import Link from "next/link";

export function PublicFooter() {
  return (
    <footer className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#111827] text-xs font-bold text-white dark:bg-[#356AE6]">
                DB
              </span>
              <span className="font-semibold text-[var(--text-primary)]">DemandBridge</span>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">
              Uganda&apos;s B2B demand-generation and verified business matching network.
            </p>
          </div>

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              For Customers
            </h4>
            <ul className="mt-3 space-y-2 text-sm text-[var(--text-secondary)]">
              <li><Link href="/app/customer/requests/new" className="hover:text-[#356AE6]">Submit a Request</Link></li>
              <li><Link href="/how-it-works" className="hover:text-[#356AE6]">How It Works</Link></li>
              <li><Link href="/categories" className="hover:text-[#356AE6]">Categories</Link></li>
              <li><Link href="/coverage" className="hover:text-[#356AE6]">Uganda Coverage</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              For Businesses
            </h4>
            <ul className="mt-3 space-y-2 text-sm text-[var(--text-secondary)]">
              <li><Link href="/for-businesses" className="hover:text-[#356AE6]">Partner With Us</Link></li>
              <li><Link href="/register?role=merchant" className="hover:text-[#356AE6]">Register a Business</Link></li>
              <li><Link href="/pricing" className="hover:text-[#356AE6]">Pricing &amp; Plans</Link></li>
              <li><Link href="/businesses" className="hover:text-[#356AE6]">Verified Businesses</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Company &amp; Trust
            </h4>
            <ul className="mt-3 space-y-2 text-sm text-[var(--text-secondary)]">
              <li><Link href="/about" className="hover:text-[#356AE6]">About</Link></li>
              <li><Link href="/faq" className="hover:text-[#356AE6]">FAQ</Link></li>
              <li><Link href="/contact" className="hover:text-[#356AE6]">Contact</Link></li>
              <li><Link href="/privacy" className="hover:text-[#356AE6]">Privacy Policy</Link></li>
              <li><Link href="/terms" className="hover:text-[#356AE6]">Terms of Service</Link></li>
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
