import Link from "next/link";
import { CheckCircle2, ShieldCheck, FileText, ArrowRight } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";

export default function ForBusinessesPage() {
  return (
    <div className="mx-auto max-w-5xl space-y-12 px-4 py-14 sm:px-6 lg:px-8">
      {/* Value Proposition */}
      <section className="max-w-3xl">
        <Badge tone="gold" className="mb-3">For Ugandan Suppliers &amp; Service Providers</Badge>
        <h1 className="text-3xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-4xl">
          Find customers who are already looking for what you offer.
        </h1>
        <p className="mt-3 text-base leading-relaxed text-[var(--text-secondary)]">
          Instead of spending on broad social media ads with low intent, DemandBridge sends
          structured, verified buyer requests directly to your business—matched to your categories,
          capabilities, and operating districts in Uganda.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            href="/register?role=merchant"
            className="inline-flex h-10 items-center gap-2 rounded-md bg-[#14532D] px-5 text-sm font-medium text-white dark:bg-emerald-600"
          >
            Register Your Business <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            href="/pricing"
            className="inline-flex h-10 items-center rounded-md border border-[var(--border-subtle)] px-5 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
          >
            View Transparent Pricing
          </Link>
        </div>
      </section>

      {/* Realistic Request Examples & Competing Quotations */}
      <section className="space-y-4">
        <h2 className="text-xl font-semibold text-[var(--text-primary)]">
          Example Customer Requests &amp; How Quotations Compete
        </h2>
        <p className="text-sm text-[var(--text-secondary)]">
          Illustrative examples of the structured demand merchants receive (no guaranteed sales—customers
          compare total price, delivery timeline, availability, and warranty before choosing).
        </p>
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <Badge>Construction Materials · Wakiso</Badge>
              <CardTitle className="mt-2 text-base">
                120 Bags Cement + 40 Iron Sheets (Kira Site)
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-xs text-[var(--text-secondary)]">
              <p><strong>Specifications:</strong> Tororo/Hima 32.5N, Gauge 28 pre-painted</p>
              <p><strong>Deadline:</strong> Within 4 days · <strong>Delivery:</strong> Offloading at site</p>
              <p className="pt-1 text-[var(--text-muted)]">
                Matched suppliers submit itemized quotes with transport fees and stock availability.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <Badge>Home &amp; Commercial Services · Kampala</Badge>
              <CardTitle className="mt-2 text-base">
                5kVA Solar Backup Installation for Clinic
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-xs text-[var(--text-secondary)]">
              <p><strong>Scope:</strong> Inverter + Lithium battery + wiring + 12-month warranty</p>
              <p><strong>Timeline:</strong> Site visit this week</p>
              <p className="pt-1 text-[var(--text-muted)]">
                Customers compare warranty terms, installation timeline, and total UGX cost—not just lowest price.
              </p>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Verification, Qualified Leads & Pricing */}
      <section className="grid gap-6 md:grid-cols-3">
        <Card>
          <CardContent className="space-y-2 p-6">
            <ShieldCheck className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />
            <h3 className="text-base font-semibold text-[var(--text-primary)]">Business Verification</h3>
            <p className="text-sm text-[var(--text-secondary)]">
              Submit your business contact, address, and registration/TIN documents. Only verified
              businesses receive live customer opportunities.
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="space-y-2 p-6">
            <FileText className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />
            <h3 className="text-base font-semibold text-[var(--text-primary)]">Qualified Leads Only</h3>
            <p className="text-sm text-[var(--text-secondary)]">
              Every request has verified customer contact and clear specifications. Accept only the
              opportunities that fit your stock and service area.
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="space-y-2 p-6">
            <CheckCircle2 className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />
            <h3 className="text-base font-semibold text-[var(--text-primary)]">Clear Lead Pricing</h3>
            <p className="text-sm text-[var(--text-secondary)]">
              Starter is UGX 0/month + UGX 2,000–5,000 per accepted lead (up to 5/mo). Growth is
              UGX 30,000/month including 25 leads.
            </p>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
