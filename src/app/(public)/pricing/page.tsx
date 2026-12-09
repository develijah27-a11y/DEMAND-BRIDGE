import Link from "next/link";
import { Check } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";

export default function PricingPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:px-8">
      <div className="max-w-2xl">
        <h1 className="text-3xl font-semibold tracking-tight text-[var(--text-primary)]">
          Transparent Pricing
        </h1>
        <p className="mt-3 text-base text-[var(--text-secondary)]">
          Customers always submit requests for free. Businesses pay only for qualified demand or
          choose a monthly Growth plan.
        </p>
      </div>

      <div className="mt-10 grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Starter (Free)</CardTitle>
              <Badge>Pay-Per-Lead</Badge>
            </div>
            <p className="mt-2 text-2xl font-semibold tabular-nums text-[var(--text-primary)]">
              UGX 0 <span className="text-sm font-normal text-[var(--text-muted)]">/ month</span>
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-[var(--text-secondary)]">
              Pay UGX 2,000–5,000 per qualified lead depending on category commercial value.
            </p>
            <ul className="space-y-2 text-sm text-[var(--text-secondary)]">
              {[
                "Up to 5 qualified leads per month",
                "Standard verified business profile",
                "Structured quotation builder",
                "Zero charge for duplicate or invalid leads",
              ].map((f) => (
                <li key={f} className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                  {f}
                </li>
              ))}
            </ul>
            <Link
              href="/register?role=merchant"
              className="inline-block w-full rounded-md border border-[var(--border-subtle)] py-2.5 text-center text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
            >
              Start Free
            </Link>
          </CardContent>
        </Card>

        <Card className="border-emerald-700/40 dark:border-emerald-500/40">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Growth Plan</CardTitle>
              <Badge tone="gold">Recommended</Badge>
            </div>
            <p className="mt-2 text-2xl font-semibold tabular-nums text-[var(--text-primary)]">
              UGX 30,000{" "}
              <span className="text-sm font-normal text-[var(--text-muted)]">/ month</span>
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-[var(--text-secondary)]">
              Designed for active Ugandan businesses scaling customer acquisition and conversion.
            </p>
            <ul className="space-y-2 text-sm text-[var(--text-secondary)]">
              {[
                "Up to 25 qualified leads per month",
                "Enhanced business profile & priority verification",
                "Conversion & response-time analytics",
                "Advanced lead pipeline & reporting",
              ].map((f) => (
                <li key={f} className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                  {f}
                </li>
              ))}
            </ul>
            <Link
              href="/register?role=merchant"
              className="inline-block w-full rounded-md bg-[#14532D] py-2.5 text-center text-sm font-medium text-white hover:bg-[#0F3F22] dark:bg-emerald-600"
            >
              Get Growth Plan
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
