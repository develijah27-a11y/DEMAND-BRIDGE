import Link from "next/link";
import { ArrowRight, CheckCircle2, ShieldCheck, Layers, MapPin, Building2 } from "lucide-react";
import { getPublicCategories } from "@/modules/categories/queries";
import { getActiveLocations } from "@/modules/locations/queries";
import { Card, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";

export default async function HomePage() {
  const [categories, locations] = await Promise.all([
    getPublicCategories(),
    getActiveLocations(),
  ]);

  const activeCoverageCount = locations.filter(
    (l) => l.coverage_status === "active_network" || l.coverage_status === "limited_coverage"
  ).length;

  return (
    <div>
      {/* Hero Section */}
      <section className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
          <div className="max-w-3xl">
            <Badge tone="gold" className="mb-4">
              Uganda Customer Acquisition &amp; Business Matching
            </Badge>
            <h1 className="text-3xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-5xl">
              Tell us what you need. Get relevant offers from businesses that can fulfil it.
            </h1>
            <p className="mt-5 text-base leading-relaxed text-[var(--text-secondary)] sm:text-lg">
              Stop spending hours calling unverified numbers. Submit one structured purchase,
              service, or procurement request—DemandBridge qualifies your need and routes it to
              eligible, verified businesses in Uganda (up to 5 per request).
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Link
                href="/app/customer/requests/new"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-md bg-[#14532D] px-6 text-sm font-medium text-white transition-colors hover:bg-[#0F3F22] dark:bg-emerald-600 dark:hover:bg-emerald-500"
              >
                Submit a Request — Free
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/for-businesses"
                className="inline-flex h-11 items-center justify-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
              >
                Receive Qualified Leads
              </Link>
            </div>
            <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-xs text-[var(--text-muted)]">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                Free for customers
              </span>
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                Consent-gated contact privacy
              </span>
              <span className="flex items-center gap-1.5">
                <Building2 className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                Structured quotation comparison
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="mb-10 max-w-2xl">
          <h2 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
            How DemandBridge works
          </h2>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            Built around verified demand—not endless directory browsing.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {[
            {
              step: "01",
              title: "Describe your requirement",
              body: "Choose Product, Service, or Procurement, enter your specifications, location in Uganda, and timeline, then verify your contact.",
            },
            {
              step: "02",
              title: "Matched to capable businesses",
              body: "Our rules-based matching engine filters by category, capability, and service area—notifying eligible verified merchants (or placing unfulfilled demand into our sourcing queue).",
            },
            {
              step: "03",
              title: "Compare quotations & choose",
              body: "Review itemized prices, delivery timelines, and warranties side by side. Select the best fit and confirm the outcome.",
            },
          ].map((item) => (
            <Card key={item.step}>
              <CardContent>
                <span className="text-xs font-semibold tracking-wider text-emerald-700 dark:text-emerald-400">
                  STEP {item.step}
                </span>
                <h3 className="mt-2 text-base font-semibold text-[var(--text-primary)]">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                  {item.body}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Dynamic Category Discovery */}
      <section className="border-y border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
                Categories we support
              </h2>
              <p className="mt-1 text-sm text-[var(--text-secondary)]">
                Configurable across products, services, and commercial procurement.
              </p>
            </div>
            <Link
              href="/categories"
              className="text-sm font-medium text-[#14532D] hover:underline dark:text-emerald-400"
            >
              View all categories →
            </Link>
          </div>

          {categories.length === 0 ? (
            <Card>
              <CardContent className="py-8 text-center text-sm text-[var(--text-secondary)]">
                Categories will appear here once the database seed migration is applied.{" "}
                <Link href="/app/customer/requests/new" className="font-medium underline">
                  Start a request
                </Link>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {categories.slice(0, 9).map((cat) => (
                <Link key={cat.id} href={`/categories/${cat.slug}`}>
                  <Card className="h-full transition-colors hover:border-emerald-700/50 dark:hover:border-emerald-500/50">
                    <CardContent className="flex items-start gap-3">
                      <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[var(--bg-subtle)] text-[#14532D] dark:text-emerald-400">
                        <Layers className="h-4 w-4" />
                      </div>
                      <div>
                        <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                          {cat.name}
                        </h3>
                        {cat.description ? (
                          <p className="mt-1 line-clamp-2 text-xs text-[var(--text-secondary)]">
                            {cat.description}
                          </p>
                        ) : null}
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Honest Coverage & Trust */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-2">
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
                <MapPin className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                Transparent Uganda Coverage
              </div>
              <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                Customer registration and request submission are open nationwide across Uganda. We
                transparently distinguish districts with active merchant networks from districts
                still onboarding suppliers.
              </p>
              <p className="mt-3 text-xs text-[var(--text-muted)]">
                {locations.length > 0
                  ? `${locations.length} Uganda districts configured (${activeCoverageCount} with active/limited supplier coverage).`
                  : "District coverage status is tracked live in our locations directory."}
              </p>
              <Link
                href="/coverage"
                className="mt-4 inline-block text-sm font-medium text-[#14532D] hover:underline dark:text-emerald-400"
              >
                Inspect district coverage →
              </Link>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
                <ShieldCheck className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                Trust, Verification &amp; Privacy
              </div>
              <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                Merchants undergo document and business verification before receiving matched leads.
                Your phone and email are never broadcast publicly—contact details are shared only
                with your explicit consent.
              </p>
              <Link
                href="/faq"
                className="mt-4 inline-block text-sm font-medium text-[#14532D] hover:underline dark:text-emerald-400"
              >
                Read trust &amp; privacy FAQ →
              </Link>
            </CardContent>
          </Card>
        </div>
      </section>
    </div>
  );
}
