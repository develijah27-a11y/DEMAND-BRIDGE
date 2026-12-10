import Link from "next/link";
import { Check, ShieldCheck } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";

export default function PricingPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:px-8">
      <div className="max-w-2xl">
        <h1 className="text-3xl font-semibold tracking-tight text-[var(--text-primary)]">
          Transparent Pricing in UGX
        </h1>
        <p className="mt-3 text-base text-[var(--text-secondary)]">
          Customers always submit requests for free. Businesses choose between pay-per-qualified-lead
          (Starter) or an all-inclusive monthly allowance (Growth).
        </p>
      </div>

      <div className="mt-10 grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Starter (Free Subscription)</CardTitle>
              <Badge>Pay-Per-Qualified-Lead</Badge>
            </div>
            <p className="mt-2 text-2xl font-semibold tabular-nums text-[var(--text-primary)]">
              UGX 0 <span className="text-sm font-normal text-[var(--text-muted)]">/ month</span>
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-[var(--text-secondary)]">
              <strong>No monthly subscription fee.</strong> You only pay{" "}
              <strong>UGX 2,000–5,000</strong> (set by category) when you <strong>accept</strong>{" "}
              a qualified lead. Declining an opportunity costs UGX 0.
            </p>
            <ul className="space-y-2 text-sm text-[var(--text-secondary)]">
              {[
                "Up to 5 accepted leads per month",
                "UGX 2,000–5,000 per accepted qualified lead (by category)",
                "Standard verified business profile",
                "Structured quotation builder & invoice ledger",
                "Upgrade to Growth anytime when you need > 5 leads/month",
              ].map((f) => (
                <li key={f} className="flex items-center gap-2">
                  <Check className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
                  {f}
                </li>
              ))}
            </ul>
            <Link
              href="/register?role=merchant"
              className="inline-block w-full rounded-md border border-[var(--border-subtle)] py-2.5 text-center text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
            >
              Start on Starter
            </Link>
          </CardContent>
        </Card>

        <Card className="border-emerald-700/40 dark:border-emerald-500/40">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Growth Plan</CardTitle>
              <Badge tone="gold">Best Value</Badge>
            </div>
            <p className="mt-2 text-2xl font-semibold tabular-nums text-[var(--text-primary)]">
              UGX 30,000{" "}
              <span className="text-sm font-normal text-[var(--text-muted)]">/ month</span>
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-[var(--text-secondary)]">
              Includes <strong>25 qualified leads per month at UGX 0 extra lead fee</strong>. If you
              accept more than 25 leads in a billing month, standard category pay-per-lead rates
              (UGX 2,000–5,000) apply per additional accepted lead.
            </p>
            <ul className="space-y-2 text-sm text-[var(--text-secondary)]">
              {[
                "25 qualified leads/month included in UGX 30,000",
                "Standard category fee applies only beyond 25 leads",
                "Enhanced verified business profile",
                "Conversion & response-time analytics",
                "Priority verification & support",
              ].map((f) => (
                <li key={f} className="flex items-center gap-2">
                  <Check className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
                  {f}
                </li>
              ))}
            </ul>
            <Link
              href="/register?role=merchant"
              className="inline-block w-full rounded-md bg-[#14532D] py-2.5 text-center text-sm font-medium text-white hover:bg-[#0F3F22] dark:bg-emerald-600"
            >
              Register &amp; Choose Growth
            </Link>
          </CardContent>
        </Card>
      </div>

      {/* Qualified Lead & Dispute Clarity */}
      <Card className="mt-10">
        <CardContent className="space-y-3 p-6 text-sm text-[var(--text-secondary)]">
          <div className="flex items-center gap-2 font-semibold text-[var(--text-primary)]">
            <ShieldCheck className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
            What Counts as a Qualified Lead &amp; Dispute Protection
          </div>
          <p>
            A lead becomes chargeable only when (1) the customer&apos;s request matches your
            verified category, capabilities, and service district, (2) you choose to{" "}
            <strong>Accept</strong> the opportunity, and (3) it is not covered by your Growth
            monthly allowance.
          </p>
          <p>
            <strong>Zero charge for invalid or duplicate leads:</strong> Duplicate leads for the
            same request are blocked at the database level. If a lead is demonstrably invalid or
            fraudulent, you can submit a dispute directly from your Billing Ledger for Admin review
            and refund.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
