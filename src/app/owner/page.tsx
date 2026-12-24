import Link from "next/link";
import { ArrowRight, BarChart3, Lock, Receipt, ShieldCheck } from "lucide-react";
import { requireRole } from "@/modules/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { Card, CardContent } from "@/components/ui/Card";
import { StatCard } from "@/components/ui/StatCard";
import { formatUGX } from "@/lib/utils";

export default async function OwnerDashboardPage() {
  await requireRole(["owner"]);
  const admin = createAdminClient();

  const [
    { data: billing },
    { data: refunds },
    { count: paidMerchants },
    { count: qualifiedLeads },
    { count: confirmedSales },
  ] = await Promise.all([
    admin.from("billing_records").select("charge_type, amount_ugx, status"),
    admin.from("refunds").select("amount_ugx, status"),
    admin.from("subscriptions").select("id", { count: "exact", head: true }).eq("status", "active"),
    admin.from("leads").select("id", { count: "exact", head: true }).neq("status", "declined"),
    admin.from("transaction_outcomes").select("id", { count: "exact", head: true }).eq("status", "confirmed_sale"),
  ]);

  const records = billing ?? [];
  const collected = records.filter((r) => r.status === "paid").reduce((s, r) => s + r.amount_ugx, 0);
  const outstanding = records.filter((r) => r.status === "pending" || r.status === "invoiced").reduce((s, r) => s + r.amount_ugx, 0);
  const pplRevenue = records.filter((r) => r.charge_type === "lead_charge" && r.status === "paid").reduce((s, r) => s + r.amount_ugx, 0);
  const mrr = records.filter((r) => r.charge_type === "subscription_fee" && r.status === "paid").reduce((s, r) => s + r.amount_ugx, 0);
  const totalRefunds = (refunds ?? []).filter((r) => r.status === "processed").reduce((s, r) => s + r.amount_ugx, 0);

  const conversion =
    qualifiedLeads && qualifiedLeads > 0
      ? `${Math.round(((confirmedSales ?? 0) / qualifiedLeads) * 100)}%`
      : "0%";

  const quickLinks = [
    { href: "/owner/revenue", title: "Revenue Ledger", desc: "Inspect all lead and subscription charges.", icon: Receipt },
    { href: "/owner/conversion", title: "Demand Intelligence", desc: "Funnel performance by category and district.", icon: BarChart3 },
    { href: "/owner/team", title: "Admin Team", desc: "Review privileged operator accounts.", icon: ShieldCheck },
    { href: "/owner/audit", title: "Sensitive Audit", desc: "Monitor security and financial audit trail.", icon: Lock },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <div className="rounded-2xl border border-[#27272A] bg-[#111827] p-6 text-white shadow-sm">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-red-400">
              Executive Suite
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight">
              Platform Owner Control Centre
            </h1>
            <p className="mt-1 text-sm text-gray-300">
              Live commercial revenue, subscriptions, qualified leads, and conversion metrics from PostgreSQL.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <Link
              href="/owner/conversion"
              className="rounded-lg bg-[#DC2626] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#B91C1C]"
            >
              Platform Analytics
            </Link>
            <Link
              href="/owner/billing"
              className="rounded-lg border border-white/20 bg-white/10 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/20"
            >
              Financial Reports
            </Link>
          </div>
        </div>
      </div>

      {/* Financial Performance */}
      <section className="space-y-3" aria-labelledby="finance-heading">
        <h2
          id="finance-heading"
          className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]"
        >
          Financial Performance
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <StatCard label="Total Collected Revenue" value={formatUGX(collected)} href="/owner/revenue" tone="brand" />
          <StatCard label="Pay-Per-Lead Revenue" value={formatUGX(pplRevenue)} href="/owner/revenue" />
          <StatCard label="Subscription Revenue" value={formatUGX(mrr)} href="/owner/subscriptions" />
          <StatCard
            label="Outstanding Payments"
            value={formatUGX(outstanding)}
            href="/owner/billing"
            tone={outstanding > 0 ? "attention" : "default"}
          />
          <StatCard label="Processed Refunds" value={formatUGX(totalRefunds)} />
        </div>
      </section>

      {/* Commercial Traction */}
      <section className="space-y-3" aria-labelledby="traction-heading">
        <h2
          id="traction-heading"
          className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]"
        >
          Commercial Traction
        </h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard
            label="Active Subscriptions"
            value={paidMerchants ?? 0}
            hint="Paying merchant plans"
            href="/owner/subscriptions"
          />
          <StatCard
            label="Qualified Leads"
            value={qualifiedLeads ?? 0}
            hint="Non-declined leads delivered"
            href="/owner/conversion"
          />
          <StatCard
            label="Lead Conversion Rate"
            value={conversion}
            hint={`${confirmedSales ?? 0} confirmed sales`}
            href="/owner/conversion"
            tone="brand"
          />
        </div>
      </section>

      {/* Executive Navigation */}
      <section className="space-y-3" aria-labelledby="exec-nav-heading">
        <h2
          id="exec-nav-heading"
          className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]"
        >
          Executive Controls
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {quickLinks.map((item) => {
            const Icon = item.icon;
            return (
              <Link key={item.href} href={item.href} className="group block">
                <Card className="h-full transition-colors group-hover:border-[#DC2626]/45">
                  <CardContent className="flex h-full flex-col justify-between gap-3 p-4">
                    <div className="space-y-2">
                      <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div>
                        <p className="text-sm font-semibold text-[var(--text-primary)]">{item.title}</p>
                        <p className="mt-0.5 text-xs text-[var(--text-muted)]">{item.desc}</p>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-[#DC2626] dark:text-[#F87171]">
                      Open
                      <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                    </span>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
