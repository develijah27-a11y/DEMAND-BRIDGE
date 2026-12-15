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

  const accents = [
    "border-t-emerald-500",
    "border-t-[#356AE6]",
    "border-t-indigo-500",
    "border-t-[#F59E0B]",
    "border-t-rose-500",
    "border-t-teal-500",
    "border-t-sky-500",
    "border-t-emerald-600",
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="rounded-2xl bg-gradient-to-r from-[#0B1120] via-[#1E3A8A] to-[#2563EB] p-6 text-white shadow-[0_14px_34px_-12px_rgba(37,99,235,0.45)]">
        <p className="text-xs font-semibold uppercase tracking-wider text-amber-300">
          Executive Suite
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight">
          Platform Owner Control Centre
        </h1>
        <p className="mt-1 text-sm text-blue-100">
          Live commercial revenue, subscriptions, qualified leads, and conversion metrics from PostgreSQL.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((k, idx) => (
          <Card key={k.label} className={`border-t-2 ${accents[idx % accents.length]}`}>
            <CardContent className="p-5">
              <p className="text-xs font-medium text-[var(--text-muted)]">{k.label}</p>
              <p className="mt-1 text-xl font-bold tabular-nums text-[var(--text-primary)]">
                {k.value}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
