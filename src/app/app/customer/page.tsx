import Link from "next/link";
import { Plus, FileText, FileCheck2, CheckCircle, ArrowRight } from "lucide-react";
import { requireRole } from "@/modules/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getPublicCategories } from "@/modules/categories/queries";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { StatCard } from "@/components/ui/StatCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { buttonVariants } from "@/components/ui/Button";
import { getRequestStatusMeta, formatStatusLabel } from "@/lib/status";
import { formatDate } from "@/lib/utils";
import type { PurchaseRequest } from "@/types/database";

export default async function CustomerDashboardPage() {
  const auth = await requireRole(["customer", "admin", "owner"]);
  const supabase = await createClient();

  const [{ data: requests }, { count: offersCount }, categories] = await Promise.all([
    supabase
      .from("purchase_requests")
      .select("*")
      .eq("customer_id", auth.userId)
      .is("deleted_at", null)
      .order("created_at", { ascending: false })
      .limit(10),
    supabase
      .from("quotations")
      .select("id, purchase_requests!inner(customer_id)", { count: "exact", head: true })
      .eq("purchase_requests.customer_id", auth.userId)
      .in("status", ["submitted", "viewed", "shortlisted", "selected"]),
    getPublicCategories(),
  ]);

  const list = (requests as PurchaseRequest[]) ?? [];
  const activeCount = list.filter(
    (r) => !["fulfilled", "cancelled", "expired"].includes(r.status)
  ).length;
  const offersTotal = offersCount ?? 0;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="rounded-2xl border border-[#27272A] bg-[#111827] p-6 text-white shadow-sm">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-red-300">
              Customer Portal
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight">
              Welcome{auth.profile.full_name ? `, ${auth.profile.full_name}` : ""}
            </h1>
            <p className="mt-1 max-w-xl text-sm text-gray-300">
              Tell us what you need, compare offers from verified sellers, and confirm your purchase.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2.5">
            {offersTotal > 0 ? (
              <Link
                href="/app/customer/offers"
                className="inline-flex h-10 items-center justify-center rounded-lg border border-white/20 bg-white/8 px-4 text-xs font-semibold text-white transition-colors hover:bg-white/15"
              >
                Review Offers ({offersTotal})
              </Link>
            ) : null}
            <Link
              href="/app/customer/requests/new"
              className="inline-flex h-10 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-[#DC2626] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#B91C1C]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              New Request
            </Link>
          </div>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Active Requests"
          value={activeCount}
          hint="Currently matching or awaiting quotes"
          href="/app/customer/requests"
          tone="brand"
          icon={<FileText className="h-4 w-4" aria-hidden="true" />}
        />
        <StatCard
          label="Offers Received"
          value={offersTotal}
          hint="Ready to compare and review"
          href="/app/customer/offers"
          tone={offersTotal > 0 ? "attention" : "default"}
          icon={<FileCheck2 className="h-4 w-4" aria-hidden="true" />}
        />
        <StatCard
          label="Total Requests"
          value={list.length}
          hint="All recent requests submitted"
          href="/app/customer/requests"
          icon={<CheckCircle className="h-4 w-4" aria-hidden="true" />}
        />
      </div>

      {/* Recent Requests */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-3">
          <CardTitle>Recent Requests</CardTitle>
          <Link
            href="/app/customer/requests"
            className="text-xs font-medium text-[#DC2626] hover:underline dark:text-[#F87171]"
          >
            View all →
          </Link>
        </CardHeader>
        <CardContent>
          {list.length === 0 ? (
            <EmptyState
              title="No requests yet"
              description="Tell us what product, service, or procurement item you need and receive offers from matched Ugandan businesses."
              action={
                <Link href="/app/customer/requests/new" className={buttonVariants({ variant: "primary" })}>
                  Create Your First Request
                </Link>
              }
            />
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {list.map((req) => {
                const statusMeta = getRequestStatusMeta(req.status);
                return (
                  <Link
                    key={req.id}
                    href={`/app/customer/requests/${req.id}`}
                    className="flex flex-col justify-between gap-2 py-3.5 transition-colors hover:bg-[var(--bg-subtle)]/50 sm:flex-row sm:items-center sm:rounded-lg sm:px-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[var(--text-primary)]">
                        {req.title}
                      </p>
                      <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                        {formatStatusLabel(req.request_type)} · Submitted {formatDate(req.created_at)}
                      </p>
                    </div>
                    <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
                  </Link>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Category Shortcuts */}
      {categories.length > 0 ? (
        <div className="space-y-2.5">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Quick Request by Category
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Jump straight into a request with your category pre-selected.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {categories.slice(0, 6).map((cat) => (
              <Link
                key={cat.id}
                href={`/app/customer/requests/new?category=${cat.slug}`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[#DC2626]/45 hover:text-[var(--text-primary)]"
              >
                <span>{cat.name}</span>
                <ArrowRight className="h-3 w-3 text-[var(--text-muted)]" aria-hidden="true" />
              </Link>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
