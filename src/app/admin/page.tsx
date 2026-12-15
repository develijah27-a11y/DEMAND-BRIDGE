import Link from "next/link";
import { requireRole } from "@/modules/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { formatDate, formatUGX } from "@/lib/utils";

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
    { count: unfulfilledCount },
    { count: totalLeads },
    { count: respondedLeads },
    { count: confirmedSales },
    { count: openComplaints },
    { count: openDisputes },
    { data: paidRecords },
    { data: pendingBusinesses },
    { data: recentUnfulfilled },
  ] = await Promise.all([
    admin.from("profiles").select("id", { count: "exact", head: true }).eq("role", "customer"),
    admin.from("businesses").select("id", { count: "exact", head: true }).eq("verification_status", "verified"),
    admin.from("businesses").select("id", { count: "exact", head: true }).eq("status", "active"),
    admin.from("businesses").select("id", { count: "exact", head: true }).in("verification_status", ["pending_review", "unverified"]),
    admin.from("purchase_requests").select("id", { count: "exact", head: true }),
    admin.from("purchase_requests").select("id", { count: "exact", head: true }).in("status", ["matched", "partially_fulfilled", "offers_received", "selected", "fulfilled"]),
    admin.from("purchase_requests").select("id", { count: "exact", head: true }).eq("status", "no_available_suppliers"),
    admin.from("leads").select("id", { count: "exact", head: true }),
    admin.from("leads").select("id", { count: "exact", head: true }).neq("status", "new"),
    admin.from("transaction_outcomes").select("id", { count: "exact", head: true }).eq("status", "confirmed_sale"),
    admin.from("complaints").select("id", { count: "exact", head: true }).eq("status", "open"),
    admin.from("billing_records").select("id", { count: "exact", head: true }).eq("dispute_status", "open"),
    admin.from("billing_records").select("amount_ugx").eq("status", "paid"),
    admin.from("businesses").select("id, name, business_email, created_at").in("verification_status", ["pending_review", "unverified"]).order("created_at", { ascending: true }).limit(5),
    admin.from("purchase_requests").select("id, title, created_at").eq("status", "no_available_suppliers").order("created_at", { ascending: false }).limit(5),
  ]);

  const collectedRevenue = (paidRecords ?? []).reduce((s, r) => s + r.amount_ugx, 0);
  const responseRate =
    totalLeads && totalLeads > 0 ? `${Math.round(((respondedLeads ?? 0) / totalLeads) * 100)}%` : "0%";

  const metrics = [
    { label: "Total Customers", value: customerCount ?? 0 },
    { label: "Verified Businesses", value: verifiedBizCount ?? 0 },
    { label: "Active Businesses", value: activeBizCount ?? 0 },
    { label: "Pending Verification", value: pendingVerifCount ?? 0, warn: (pendingVerifCount ?? 0) > 0 },
    { label: "Requests Submitted", value: totalRequests ?? 0 },
    { label: "Requests Matched", value: matchedRequests ?? 0 },
    { label: "Unfulfilled Demand", value: unfulfilledCount ?? 0, warn: (unfulfilledCount ?? 0) > 0 },
    { label: "Merchant Response", value: responseRate },
    { label: "Confirmed Sales", value: confirmedSales ?? 0 },
    { label: "Collected Revenue", value: formatUGX(collectedRevenue) },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <div className="rounded-2xl bg-gradient-to-r from-[#111827] via-[#1E293B] to-[#356AE6] p-6 text-white shadow-[0_14px_34px_-12px_rgba(37,99,235,0.4)]">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-200">
              Operations Control
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight">
              Administrator Operations Dashboard
            </h1>
            <p className="mt-1 text-sm text-blue-100">
              Verify businesses, resolve unfulfilled demand, and oversee Uganda district coverage.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/admin/verification"
              className="rounded-xl bg-[#F59E0B] px-4 py-2.5 text-xs font-semibold text-[#111827] shadow-md hover:bg-[#FBBF24]"
            >
              Verify Merchants ({pendingVerifCount ?? 0})
            </Link>
            <Link
              href="/admin/revenue"
              className="rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white hover:bg-white/20"
            >
              Disputes ({openDisputes ?? 0}) &amp; Payments
            </Link>
          </div>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {metrics.map((m, idx) => {
          const accents = [
            "border-t-[#356AE6]",
            "border-t-emerald-500",
            "border-t-teal-500",
            "border-t-[#F59E0B]",
            "border-t-indigo-500",
          ];
          return (
            <Card
              key={m.label}
              className={`border-t-2 ${m.warn ? "border-t-[#F59E0B] bg-amber-50/40 dark:bg-amber-950/10" : accents[idx % accents.length]}`}
            >
              <CardContent className="p-4">
                <p className="text-xs font-medium text-[var(--text-muted)]">{m.label}</p>
                <p className="mt-1 text-xl font-bold tabular-nums text-[var(--text-primary)]">
                  {m.value}
                </p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Operational Action Queues */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Pending Verification Queue</CardTitle>
            <Link href="/admin/verification" className="text-xs font-medium text-[#356AE6] hover:underline dark:text-[#8FB0FF]">
              Open queue →
            </Link>
          </CardHeader>
          <CardContent>
            {(pendingBusinesses ?? []).length === 0 ? (
              <p className="text-sm text-[var(--text-muted)]">All businesses have been reviewed.</p>
            ) : (
              <div className="divide-y divide-[var(--border-subtle)]">
                {(pendingBusinesses ?? []).map((b) => (
                  <Link
                    key={b.id}
                    href={`/admin/businesses/${b.id}`}
                    className="flex items-center justify-between py-3 hover:bg-[var(--bg-subtle)]/40"
                  >
                    <div>
                      <p className="text-sm font-medium text-[var(--text-primary)]">{b.name}</p>
                      <p className="text-xs text-[var(--text-muted)]">{b.business_email}</p>
                    </div>
                    <Badge tone="warning">Review</Badge>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Unfulfilled Demand (Sourcing Gaps)</CardTitle>
            <Link href="/admin/matching" className="text-xs font-medium text-[#356AE6] hover:underline dark:text-[#8FB0FF]">
              View all →
            </Link>
          </CardHeader>
          <CardContent>
            {(recentUnfulfilled ?? []).length === 0 ? (
              <p className="text-sm text-[var(--text-muted)]">
                No unfulfilled requests awaiting supplier sourcing.
              </p>
            ) : (
              <div className="divide-y divide-[var(--border-subtle)]">
                {(recentUnfulfilled ?? []).map((r) => (
                  <Link
                    key={r.id}
                    href={`/admin/requests/${r.id}`}
                    className="flex items-center justify-between py-3 hover:bg-[var(--bg-subtle)]/40"
                  >
                    <div>
                      <p className="text-sm font-medium text-[var(--text-primary)]">{r.title}</p>
                      <p className="text-xs text-[var(--text-muted)]">{formatDate(r.created_at)}</p>
                    </div>
                    <Badge tone="warning">Source</Badge>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Complaints & Quick Links */}
      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-4 p-5 text-sm">
          <span className="text-[var(--text-secondary)]">
            Open Complaints: <strong className="text-[var(--text-primary)]">{openComplaints ?? 0}</strong> · Open Lead Disputes:{" "}
            <strong className="text-[var(--text-primary)]">{openDisputes ?? 0}</strong>
          </span>
          <div className="flex flex-wrap gap-3 text-xs font-medium text-[#356AE6] dark:text-[#8FB0FF]">
            <Link href="/admin/categories" className="hover:underline">Manage Categories</Link>
            <Link href="/admin/locations" className="hover:underline">Manage Districts</Link>
            <Link href="/admin/complaints" className="hover:underline">Review Complaints</Link>
            <Link href="/admin/audit" className="hover:underline">Audit Logs</Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
