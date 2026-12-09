import { requireRole } from "@/modules/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { Card, CardContent } from "@/components/ui/Card";
import { formatUGX } from "@/lib/utils";

export default async function AdminDashboardPage() {
  await requireRole(["admin", "owner"]);
  const admin = createAdminClient();

  const [
    { count: customerCount },
    { count: verifiedBizCount },
    { count: activeBizCount },
    { count: pendingVerifCount },
    { count: totalRequests },
    { count: matchedRequests },
    { count: totalLeads },
    { count: confirmedSales },
    { count: openComplaints },
    { data: paidRecords },
  ] = await Promise.all([
    admin.from("profiles").select("id", { count: "exact", head: true }).eq("role", "customer"),
    admin.from("businesses").select("id", { count: "exact", head: true }).eq("verification_status", "verified"),
    admin.from("businesses").select("id", { count: "exact", head: true }).eq("status", "active"),
    admin.from("businesses").select("id", { count: "exact", head: true }).eq("verification_status", "pending_review"),
    admin.from("purchase_requests").select("id", { count: "exact", head: true }),
    admin.from("purchase_requests").select("id", { count: "exact", head: true }).in("status", ["matched", "offers_received", "selected", "fulfilled"]),
    admin.from("leads").select("id", { count: "exact", head: true }),
    admin.from("transaction_outcomes").select("id", { count: "exact", head: true }).eq("status", "confirmed_sale"),
    admin.from("complaints").select("id", { count: "exact", head: true }).eq("status", "open"),
    admin.from("billing_records").select("amount_ugx").eq("status", "paid"),
  ]);

  const collectedRevenue = (paidRecords ?? []).reduce((s, r) => s + r.amount_ugx, 0);

  const metrics = [
    { label: "Total Customers", value: customerCount ?? 0 },
    { label: "Verified Businesses", value: verifiedBizCount ?? 0 },
    { label: "Active Businesses", value: activeBizCount ?? 0 },
    { label: "Pending Verification", value: pendingVerifCount ?? 0 },
    { label: "Requests Submitted", value: totalRequests ?? 0 },
    { label: "Requests Matched", value: matchedRequests ?? 0 },
    { label: "Leads Delivered", value: totalLeads ?? 0 },
    { label: "Confirmed Sales", value: confirmedSales ?? 0 },
    { label: "Open Complaints", value: openComplaints ?? 0 },
    { label: "Collected Revenue", value: formatUGX(collectedRevenue) },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <h1 className="text-2xl font-semibold text-[var(--text-primary)]">
        Administrator Operations Dashboard
      </h1>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {metrics.map((m) => (
          <Card key={m.label}>
            <CardContent className="p-4">
              <p className="text-xs font-medium text-[var(--text-muted)]">{m.label}</p>
              <p className="mt-1 text-xl font-semibold tabular-nums text-[var(--text-primary)]">
                {m.value}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
