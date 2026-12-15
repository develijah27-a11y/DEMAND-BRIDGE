import Link from "next/link";
import { Plus, FileText, MessageSquare, CheckCircle } from "lucide-react";
import { requireRole } from "@/modules/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getPublicCategories } from "@/modules/categories/queries";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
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

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="rounded-2xl border border-[#27272A] bg-[#111827] p-6 text-white shadow-sm">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-red-300">
              Customer Portal
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight">
              Welcome{auth.profile.full_name ? `, ${auth.profile.full_name}` : ""}
            </h1>
            <p className="mt-1 text-sm text-gray-300">
              Tell us what you need, compare offers from verified sellers, and confirm your purchase.
            </p>
          </div>
          <Link
            href="/app/customer/requests/new"
            className="inline-flex h-11 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#DC2626] px-5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#B91C1C]"
          >
            <Plus className="h-4 w-4" />
            New Request
          </Link>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="border-t-2 border-t-[#DC2626]">
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-medium text-[var(--text-muted)]">Active Requests</p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-[var(--text-primary)]">
                {activeCount}
              </p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#DC2626]/10 text-[#DC2626] dark:bg-[#EF4444]/20 dark:text-[#F87171]">
              <FileText className="h-5 w-5" />
            </span>
          </CardContent>
        </Card>
        <Card className="border-t-2 border-t-[#F59E0B]">
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-medium text-[var(--text-muted)]">Offers Received</p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-[var(--text-primary)]">
                {offersCount ?? 0}
              </p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/12 text-amber-600 dark:bg-amber-500/20 dark:text-amber-400">
              <MessageSquare className="h-5 w-5" />
            </span>
          </CardContent>
        </Card>
        <Card className="border-t-2 border-t-emerald-500">
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-medium text-[var(--text-muted)]">Total Requests</p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-[var(--text-primary)]">
                {list.length}
              </p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/12 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-400">
              <CheckCircle className="h-5 w-5" />
            </span>
          </CardContent>
        </Card>
      </div>

      {/* Recent Requests */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Recent Requests</CardTitle>
          <Link href="/app/customer/requests" className="text-xs font-medium text-[#DC2626] hover:underline dark:text-[#F87171]">
            View all
          </Link>
        </CardHeader>
        <CardContent>
          {list.length === 0 ? (
            <EmptyState
              title="No requests yet"
              description="Tell us what product, service, or procurement item you need and receive offers from matched Ugandan businesses."
              action={
                <Link
                  href="/app/customer/requests/new"
                  className="rounded-md bg-[#DC2626] px-4 py-2 text-sm font-medium text-white dark:bg-[#EF4444]"
                >
                  Create Your First Request
                </Link>
              }
            />
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {list.map((req) => (
                <Link
                  key={req.id}
                  href={`/app/customer/requests/${req.id}`}
                  className="flex flex-col justify-between gap-2 py-3 transition-colors hover:bg-[var(--bg-subtle)]/50 sm:flex-row sm:items-center sm:px-2"
                >
                  <div>
                    <p className="text-sm font-medium text-[var(--text-primary)]">{req.title}</p>
                    <p className="text-xs text-[var(--text-muted)]">
                      {req.request_type.toUpperCase()} · {formatDate(req.created_at)}
                    </p>
                  </div>
                  <Badge tone={req.status === "offers_received" ? "success" : "neutral"}>
                    {req.status.replace(/_/g, " ")}
                  </Badge>
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Category Shortcuts */}
      {categories.length > 0 ? (
        <div>
          <h2 className="mb-3 text-sm font-semibold text-[var(--text-primary)]">
            Quick Request by Category
          </h2>
          <div className="flex flex-wrap gap-2">
            {categories.slice(0, 6).map((cat) => (
              <Link
                key={cat.id}
                href={`/app/customer/requests/new?category=${cat.slug}`}
                className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:border-[#DC2626]/40 hover:text-[var(--text-primary)]"
              >
                {cat.name}
              </Link>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
