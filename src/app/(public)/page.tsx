import Link from "next/link";
import { ArrowRight, CheckCircle2, ShieldCheck, Layers, MapPin, Building2 } from "lucide-react";
import { getPublicCategories } from "@/modules/categories/queries";
import { getActiveLocations } from "@/modules/locations/queries";
import { Card, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Reveal } from "@/components/ui/Reveal";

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
      {/* Commercial Hero — Crisp Light Mode, Deep Midnight Dark Mode */}
      <section className="relative overflow-hidden border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] dark:bg-[#090E18]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 right-0 h-72 w-72 rounded-full bg-[#356AE6]/10 blur-3xl dark:bg-[#356AE6]/15"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 left-1/3 h-64 w-64 rounded-full bg-[#F59E0B]/10 blur-3xl dark:bg-[#F59E0B]/10"
        />

        <div className="relative mx-auto max-w-7xl px-4 pt-12 pb-16 sm:px-6 sm:pt-20 sm:pb-24 lg:px-8">
          <div className="max-w-3xl">
            <span className="mb-4 inline-flex items-center gap-2 rounded-full border border-[#F59E0B]/35 bg-[#F59E0B]/10 px-3 py-1 text-xs font-semibold text-[#B45309] dark:text-[#FBBF24]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#F59E0B]" />
              Uganda B2B Demand &amp; Supplier Matching Network
            </span>

            <h1 className="text-3xl font-bold tracking-tight text-[var(--text-primary)] sm:text-5xl">
              Tell us what you need.{" "}
              <span className="bg-gradient-to-r from-[#356AE6] to-[#F59E0B] bg-clip-text text-transparent">
                Get relevant offers
              </span>{" "}
              from businesses that can fulfil it.
            </h1>

            <p className="mt-5 text-base leading-relaxed text-[var(--text-secondary)] sm:text-lg">
              Stop spending hours calling unverified numbers. Create your free account, submit one
              structured purchase, service, or procurement request, and let DemandBridge route it
              to eligible, verified businesses in Uganda.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Link
                href="/register"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[#356AE6] px-6 text-sm font-semibold text-white shadow-sm transition-all duration-200 hover:bg-[#2656C9] active:scale-[0.98] dark:bg-[#4B7FF0] dark:hover:bg-[#356AE6]"
              >
                Create Free Account
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/register?role=merchant"
                className="inline-flex h-11 items-center justify-center rounded-lg border border-[#F59E0B]/50 bg-[#F59E0B]/10 px-6 text-sm font-semibold text-[#92400E] transition-colors hover:bg-[#F59E0B]/20 dark:text-[#FBBF24]"
              >
                Register Your Business
              </Link>
              <Link
                href="/login"
                className="inline-flex h-11 items-center justify-center px-3 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:text-[#356AE6] dark:hover:text-[#8FB0FF]"
              >
                Sign in →
              </Link>
            </div>

            <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-xs text-[var(--text-muted)]">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-[#356AE6] dark:text-[#4B7FF0]" />
                Free for customers
              </span>
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-[#F59E0B]" />
                Consent-gated contact privacy
              </span>
              <span className="flex items-center gap-1.5">
                <Building2 className="h-4 w-4 text-[#356AE6] dark:text-[#4B7FF0]" />
                Structured quotation comparison
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <Reveal>
          <div className="mb-10 max-w-2xl">
            <h2 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
              How DemandBridge works
            </h2>
            <p className="mt-2 text-sm text-[var(--text-secondary)]">
              Post · Connect · Grow — built around verified commercial demand.
            </p>
          </div>
        </Reveal>

        <div className="grid gap-6 md:grid-cols-3">
          {[
            {
              step: "01",
              title: "Create an account & describe your need",
              body: "Choose Product, Service, or Procurement, enter your specifications, Uganda district, and timeline.",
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
          ].map((item, idx) => (
            <Reveal key={item.step} delayMs={idx * 60}>
              <Card className="h-full">
                <CardContent className="p-6">
                  <span className="text-xs font-bold tracking-wider text-[#F59E0B]">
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
            </Reveal>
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
              className="text-sm font-medium text-[#356AE6] hover:underline dark:text-[#8FB0FF]"
            >
              View all categories →
            </Link>
          </div>

          {categories.length === 0 ? (
            <Card>
              <CardContent className="py-8 text-center text-sm text-[var(--text-secondary)]">
                Categories will appear here once configured.{" "}
                <Link href="/register" className="font-medium text-[#356AE6] underline">
                  Create an account
                </Link>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {categories.slice(0, 9).map((cat) => (
                <Link key={cat.id} href={`/categories/${cat.slug}`}>
                  <Card className="h-full transition-all duration-150 hover:border-[#356AE6]/50">
                    <CardContent className="flex items-start gap-3">
                      <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#356AE6]/10 text-[#356AE6] dark:bg-[#4B7FF0]/15 dark:text-[#8FB0FF]">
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
        <Reveal>
          <div className="grid gap-8 lg:grid-cols-2">
            <Card>
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
                    <MapPin className="h-4 w-4 text-[#356AE6] dark:text-[#8FB0FF]" />
                    Transparent Uganda Coverage
                  </div>
                  <Badge tone="info">{locations.length} Districts</Badge>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">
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
                  className="mt-4 inline-block text-sm font-medium text-[#356AE6] hover:underline dark:text-[#8FB0FF]"
                >
                  Inspect district coverage →
                </Link>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
                    <ShieldCheck className="h-4 w-4 text-[#F59E0B]" />
                    Trust, Verification &amp; Privacy
                  </div>
                  <Badge tone="gold">Verified Supply</Badge>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">
                  Merchants undergo document and business verification before receiving matched
                  leads. Your phone and email are never broadcast publicly—contact details are
                  shared only with your explicit consent.
                </p>
                <Link
                  href="/faq"
                  className="mt-4 inline-block text-sm font-medium text-[#356AE6] hover:underline dark:text-[#8FB0FF]"
                >
                  Read trust &amp; privacy FAQ →
                </Link>
              </CardContent>
            </Card>
          </div>
        </Reveal>
      </section>
    </div>
  );
}
