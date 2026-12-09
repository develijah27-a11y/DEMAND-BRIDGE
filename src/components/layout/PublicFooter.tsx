import Link from "next/link";

export function PublicFooter() {
  return (
    <footer className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-md bg-[#14532D] text-xs font-bold text-white dark:bg-emerald-600">
                DB
              </span>
              <span className="font-semibold text-[var(--text-primary)]">DemandBridge</span>
            </div>
            <p className="mt-3 text-sm text-[var(--text-secondary)]">
              Uganda&apos;s customer demand acquisition and verified business matching network.
            </p>
          </div>

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              For Customers
            </h4>
            <ul className="mt-3 space-y-2 text-sm text-[var(--text-secondary)]">
              <li><Link href="/app/customer/requests/new" className="hover:text-[var(--text-primary)]">Submit a Request</Link></li>
              <li><Link href="/how-it-works" className="hover:text-[var(--text-primary)]">How It Works</Link></li>
              <li><Link href="/categories" className="hover:text-[var(--text-primary)]">Categories</Link></li>
              <li><Link href="/coverage" className="hover:text-[var(--text-primary)]">Uganda Coverage</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              For Businesses
            </h4>
            <ul className="mt-3 space-y-2 text-sm text-[var(--text-secondary)]">
              <li><Link href="/for-businesses" className="hover:text-[var(--text-primary)]">Partner With Us</Link></li>
              <li><Link href="/register?role=merchant" className="hover:text-[var(--text-primary)]">Register a Business</Link></li>
              <li><Link href="/pricing" className="hover:text-[var(--text-primary)]">Pricing & Plans</Link></li>
              <li><Link href="/businesses" className="hover:text-[var(--text-primary)]">Verified Businesses</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Company & Trust
            </h4>
            <ul className="mt-3 space-y-2 text-sm text-[var(--text-secondary)]">
              <li><Link href="/about" className="hover:text-[var(--text-primary)]">About</Link></li>
              <li><Link href="/faq" className="hover:text-[var(--text-primary)]">FAQ</Link></li>
              <li><Link href="/contact" className="hover:text-[var(--text-primary)]">Contact</Link></li>
              <li><Link href="/privacy" className="hover:text-[var(--text-primary)]">Privacy Policy</Link></li>
              <li><Link href="/terms" className="hover:text-[var(--text-primary)]">Terms of Service</Link></li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-4 border-t border-[var(--border-subtle)] pt-6 text-xs text-[var(--text-muted)] sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} DemandBridge Uganda. All rights reserved.</p>
          <p>Built for verified commercial demand matching.</p>
        </div>
      </div>
    </footer>
  );
}
