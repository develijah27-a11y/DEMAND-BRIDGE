import Link from "next/link";
import { Star } from "lucide-react";
import { requireRole } from "@/modules/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getBusinessTrustStats } from "@/modules/reviews/queries";
import { Card, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { formatUGX, formatDate } from "@/lib/utils";

export default async function CustomerOffersPage() {
  const auth = await requireRole(["customer", "admin", "owner"]);
  const supabase = await createClient();

  const { data: quotes } = await supabase
    .from("quotations")
    .select(
      "id, request_id, business_id, title, total_ugx, delivery_timeline, status, valid_until, businesses(name, verification_status), purchase_requests!inner(customer_id)"
    )
    .eq("purchase_requests.customer_id", auth.userId)
    .order("created_at", { ascending: false });

  const list = quotes ?? [];
  const trustMap = await getBusinessTrustStats(list.map((q) => q.business_id));

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-[var(--text-primary)]">Quotations Received</h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Compare formal quotations, photos, and verified seller ratings, then accept one to create an order.
          </p>
        </div>
        <Link
          href="/app/customer/orders"
          className="inline-flex h-10 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
        >
          View My Orders →
        </Link>
      </div>

      {list.length === 0 ? (
        <EmptyState
          title="No offers yet"
          description="Submit a request to receive price quotes from matched businesses."
        />
      ) : (
        <div className="space-y-3">
          {list.map((q) => {
            const biz = (Array.isArray(q.businesses) ? q.businesses[0] : q.businesses) as {
              name?: string;
              verification_status?: string;
            } | null;
            const trust = trustMap[q.business_id];
            return (
              <Card key={q.id} className="transition-colors hover:border-[#DC2626]/40">
                <CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        tone={
                          q.status === "selected"
                            ? "success"
                            : q.status === "rejected"
                              ? "neutral"
                              : "gold"
                        }
                      >
                        {q.status === "selected"
                          ? "Purchase Confirmed"
                          : q.status === "rejected"
                            ? "Not Selected"
                            : "New Offer"}
                      </Badge>
                      {biz?.verification_status === "verified" ? (
                        <Badge tone="success">Verified Seller</Badge>
                      ) : null}
                      {trust && trust.reviewCount > 0 && trust.avgRating !== null ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/12 px-2.5 py-0.5 text-xs font-semibold text-amber-700 dark:bg-amber-500/20 dark:text-red-400">
                          <Star className="h-3 w-3 fill-current" />
                          {trust.avgRating} ({trust.reviewCount})
                        </span>
                      ) : trust && trust.confirmedSales > 0 ? (
                        <span className="rounded-full bg-[var(--bg-subtle)] px-2.5 py-0.5 text-xs font-medium text-[var(--text-secondary)]">
                          {trust.confirmedSales} confirmed sale{trust.confirmedSales === 1 ? "" : "s"}
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-2 text-base font-semibold text-[var(--text-primary)]">
                      {q.title}
                    </p>
                    <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                      {biz?.name ?? "Verified Merchant"} · Delivery: {q.delivery_timeline} · Valid until{" "}
                      {formatDate(q.valid_until)}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-4 sm:justify-end">
                    <div className="sm:text-right">
                      <p className="text-xs text-[var(--text-muted)]">Total Price</p>
                      <p className="text-lg font-bold tabular-nums text-[var(--text-primary)]">
                        {formatUGX(q.total_ugx)}
                      </p>
                    </div>
                    <Link
                      href={`/app/customer/offers/${q.id}`}
                      className="inline-flex h-10 shrink-0 items-center justify-center whitespace-nowrap rounded-lg bg-[#DC2626] px-4 text-sm font-semibold text-white hover:bg-[#B91C1C] dark:bg-[#EF4444]"
                    >
                      {q.status === "selected" ? "View Purchase" : "Review & Confirm"}
                    </Link>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
