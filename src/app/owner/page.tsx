import { requireRole } from "@/modules/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { Card, CardContent } from "@/components/ui/Card";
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

  const kpis = [
    { label: "Total Collected Revenue", value: formatUGX(collected) },
    { label: "Pay-Per-Lead Revenue", value: formatUGX(pplRevenue) },
    { label: "Subscription Revenue", value: formatUGX(mrr) },
    { label: "Outstanding Payments", value: formatUGX(outstanding) },
    { label: "Processed Refunds", value: formatUGX(totalRefunds) },
    { label: "Active Subscriptions", value: paidMerchants ?? 0 },
    { label: "Qualified Leads", value: qualifiedLeads ?? 0 },
    { label: "Lead Conversion Rate", value: conversion },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-[var(--text-primary)]">
          Platform Owner Control Centre
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Real commercial metrics derived directly from database records.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((k) => (
          <Card key={k.label}>
            <CardContent className="p-5">
              <p className="text-xs font-medium text-[var(--text-muted)]">{k.label}</p>
              <p className="mt-1 text-xl font-semibold tabular-nums text-[var(--text-primary)]">
                {k.value}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
