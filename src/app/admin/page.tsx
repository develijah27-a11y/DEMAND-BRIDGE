import Link from "next/link";
import { ShieldAlert, AlertTriangle, Inbox, Scale } from "lucide-react";
import { requireRole } from "@/modules/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { StatCard } from "@/components/ui/StatCard";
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

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <div className="rounded-2xl border border-[#27272A] bg-[#111827] p-6 text-white shadow-sm">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-red-300">
              Operations Control
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight">
              Administrator Operations Dashboard
            </h1>
            <p className="mt-1 text-sm text-gray-300">
              Verify businesses, resolve unfulfilled demand, and oversee Uganda district coverage.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <Link
              href="/admin/verification"
              className="rounded-lg bg-[#DC2626] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#B91C1C]"
            >
              Verify Merchants ({pendingVerifCount ?? 0})
            </Link>
            <Link
              href="/admin/revenue"
              className="rounded-lg border border-white/20 bg-white/10 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/20"
            >
              Disputes ({openDisputes ?? 0}) &amp; Payments
            </Link>
          </div>
        </div>
      </div>

      {/* Attention Required Queues */}
      <section className="space-y-3" aria-labelledby="attention-heading">
        <h2
          id="attention-heading"
          className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]"
        >
          Attention Required
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="Pending Verification"
            value={pendingVerifCount ?? 0}
            hint="Merchants awaiting review"
            href="/admin/verification"
            tone={(pendingVerifCount ?? 0) > 0 ? "attention" : "default"}
            icon={<ShieldAlert className="h-4 w-4" aria-hidden="true" />}
          />
          <StatCard
            label="Unfulfilled Demand"
            value={unfulfilledCount ?? 0}
            hint="Requests needing sourcing"
            href="/admin/matching"
            tone={(unfulfilledCount ?? 0) > 0 ? "attention" : "default"}
            icon={<Inbox className="h-4 w-4" aria-hidden="true" />}
          />
          <StatCard
            label="Open Complaints"
            value={openComplaints ?? 0}
            hint="Reports awaiting resolution"
            href="/admin/complaints"
            tone={(openComplaints ?? 0) > 0 ? "attention" : "default"}
            icon={<AlertTriangle className="h-4 w-4" aria-hidden="true" />}
          />
          <StatCard
            label="Open Lead Disputes"
            value={openDisputes ?? 0}
            hint="Billing claims to review"
            href="/admin/revenue"
            tone={(openDisputes ?? 0) > 0 ? "attention" : "default"}
            icon={<Scale className="h-4 w-4" aria-hidden="true" />}
          />
        </div>
      </section>

      {/* Marketplace Metrics */}
      <section className="space-y-3" aria-labelledby="marketplace-metrics-heading">
        <h2
          id="marketplace-metrics-heading"
          className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]"
        >
          Marketplace Metrics
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Total Customers" value={customerCount ?? 0} href="/admin/customers" />
          <StatCard label="Verified Businesses" value={verifiedBizCount ?? 0} href="/admin/businesses" />
          <StatCard label="Active Businesses" value={activeBizCount ?? 0} href="/admin/businesses" />
          <StatCard label="Requests Submitted" value={totalRequests ?? 0} href="/admin/requests" />
          <StatCard label="Requests Matched" value={matchedRequests ?? 0} href="/admin/matching" />
          <StatCard label="Merchant Response Rate" value={responseRate} href="/admin/leads" />
          <StatCard label="Confirmed Sales" value={confirmedSales ?? 0} />
          <StatCard label="Collected Revenue" value={formatUGX(collectedRevenue)} href="/admin/wallet" tone="brand" />
        </div>
      </section>

      {/* Operational Action Queues */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <CardTitle>Pending Verification Queue</CardTitle>
            <Link
              href="/admin/verification"
              className="text-xs font-medium text-[#DC2626] hover:underline dark:text-[#F87171]"
            >
              Open queue →
            </Link>
          </CardHeader>
          <CardContent>
            {(pendingBusinesses ?? []).length === 0 ? (
              <p className="py-4 text-sm text-[var(--text-muted)]">All businesses have been reviewed.</p>
            ) : (
              <div className="divide-y divide-[var(--border-subtle)]">
                {(pendingBusinesses ?? []).map((b) => (
                  <Link
                    key={b.id}
                    href={`/admin/businesses/${b.id}`}
                    className="flex items-center justify-between gap-3 py-3 transition-colors hover:bg-[var(--bg-subtle)]/40 sm:rounded-lg sm:px-2"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[var(--text-primary)]">{b.name}</p>
                      <p className="truncate text-xs text-[var(--text-muted)]">{b.business_email}</p>
                    </div>
                    <Badge tone="warning">Review</Badge>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <CardTitle>Unfulfilled Demand (Sourcing Gaps)</CardTitle>
            <Link
              href="/admin/matching"
              className="text-xs font-medium text-[#DC2626] hover:underline dark:text-[#F87171]"
            >
              View all →
            </Link>
          </CardHeader>
          <CardContent>
            {(recentUnfulfilled ?? []).length === 0 ? (
              <p className="py-4 text-sm text-[var(--text-muted)]">
                No unfulfilled requests awaiting supplier sourcing.
              </p>
            ) : (
              <div className="divide-y divide-[var(--border-subtle)]">
                {(recentUnfulfilled ?? []).map((r) => (
                  <Link
                    key={r.id}
                    href={`/admin/requests/${r.id}`}
                    className="flex items-center justify-between gap-3 py-3 transition-colors hover:bg-[var(--bg-subtle)]/40 sm:rounded-lg sm:px-2"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[var(--text-primary)]">{r.title}</p>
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

      {/* Quick Admin Shortcuts */}
      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-4 p-4 sm:p-5">
          <span className="text-xs font-medium text-[var(--text-muted)]">Quick Operational Tools</span>
          <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs font-medium text-[#DC2626] dark:text-[#F87171]">
            <Link href="/admin/categories" className="hover:underline">Manage Categories</Link>
            <Link href="/admin/locations" className="hover:underline">Manage Districts</Link>
            <Link href="/admin/wallet" className="hover:underline">Platform Wallet</Link>
            <Link href="/admin/complaints" className="hover:underline">Review Complaints</Link>
            <Link href="/admin/audit" className="hover:underline">Audit Logs</Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
