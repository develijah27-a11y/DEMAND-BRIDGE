import Link from "next/link";
import { requireRole } from "@/modules/auth/session";
import { createClient } from "@/lib/supabase/server";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { formatDate, formatUGX } from "@/lib/utils";

export default async function CustomerOrdersPage() {
  const auth = await requireRole(["customer", "admin", "owner"]);
  const supabase = await createClient();

  const { data: orders, error } = await supabase
    .from("orders")
    .select(
      "id, quotation_id, status, fulfillment_method, scheduled_date, accepted_total_ugx, created_at, businesses(name), purchase_requests(title)"
    )
    .eq("customer_id", auth.userId)
    .order("created_at", { ascending: false });

  // Graceful fallback to selected quotations if migration 0015 has not yet run
  const { data: fallbackQuotes } = error
    ? await supabase
        .from("quotations")
        .select(
          "id, title, total_ugx, status, delivery_timeline, created_at, businesses(name), purchase_requests!inner(customer_id, title)"
        )
        .eq("purchase_requests.customer_id", auth.userId)
        .eq("status", "selected")
        .order("created_at", { ascending: false })
    : { data: [] };

  const orderList = orders ?? [];
  const fallbackList = fallbackQuotes ?? [];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-[var(--text-primary)]">My Orders</h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Track accepted quotations, schedule pickup or delivery, confirm receipt, and manage payments.
          </p>
        </div>
        <Link
          href="/app/customer/offers"
          className="inline-flex h-10 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
        >
          Compare Quotations
        </Link>
      </div>

      {orderList.length === 0 && fallbackList.length === 0 ? (
        <EmptyState
          title="No confirmed orders yet"
          description="Accept a quotation from a verified seller to convert it into a confirmed order."
          action={
            <Link
              href="/app/customer/offers"
              className="rounded-lg bg-[#DC2626] px-4 py-2 text-sm font-medium text-white hover:bg-[#B91C1C]"
            >
              View Quotations
            </Link>
          }
        />
      ) : orderList.length > 0 ? (
        <div className="space-y-3">
          {orderList.map((o) => {
            const biz = (Array.isArray(o.businesses) ? o.businesses[0] : o.businesses) as {
              name?: string;
            } | null;
            const req = (
              Array.isArray(o.purchase_requests) ? o.purchase_requests[0] : o.purchase_requests
            ) as { title?: string } | null;
            return (
              <Card key={o.id} className="transition-colors hover:border-[#DC2626]/40">
                <CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        tone={
                          o.status === "completed"
                            ? "success"
                            : o.status === "cancelled" || o.status === "disputed"
                              ? "danger"
                              : "info"
                        }
                      >
                        {o.status.replace(/_/g, " ")}
                      </Badge>
                      <Badge tone="neutral">{o.fulfillment_method}</Badge>
                    </div>
                    <p className="mt-2 text-base font-semibold text-[var(--text-primary)]">
                      {req?.title ?? "Confirmed Order"}
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      Seller: {biz?.name ?? "Verified Seller"} ·{" "}
                      {o.scheduled_date
                        ? `Scheduled: ${formatDate(o.scheduled_date)}`
                        : `Ordered ${formatDate(o.created_at)}`}
                    </p>
                  </div>
                  <div className="flex items-center justify-between gap-4 sm:justify-end">
                    <p className="text-lg font-bold tabular-nums text-[var(--text-primary)]">
                      {formatUGX(o.accepted_total_ugx)}
                    </p>
                    <Link
                      href={`/app/customer/orders/${o.id}`}
                      className="inline-flex h-10 shrink-0 items-center justify-center rounded-lg bg-[#DC2626] px-4 text-sm font-semibold text-white hover:bg-[#B91C1C]"
                    >
                      Manage Order
                    </Link>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <div className="space-y-3">
          {fallbackList.map((q) => {
            const biz = (Array.isArray(q.businesses) ? q.businesses[0] : q.businesses) as {
              name?: string;
            } | null;
            return (
              <Card key={q.id}>
                <CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
                  <div>
                    <Badge tone="success">Confirmed</Badge>
                    <p className="mt-2 text-base font-semibold text-[var(--text-primary)]">
                      {q.title}
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      Seller: {biz?.name ?? "Merchant"} · {q.delivery_timeline}
                    </p>
                  </div>
                  <div className="flex items-center gap-4">
                    <p className="text-lg font-bold tabular-nums text-[var(--text-primary)]">
                      {formatUGX(q.total_ugx)}
                    </p>
                    <Link
                      href={`/app/customer/offers/${q.id}`}
                      className="inline-flex h-10 items-center justify-center rounded-lg bg-[#DC2626] px-4 text-sm font-semibold text-white hover:bg-[#B91C1C]"
                    >
                      View Order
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
