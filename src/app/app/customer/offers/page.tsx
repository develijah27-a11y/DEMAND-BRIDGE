import Link from "next/link";
import { requireRole } from "@/modules/auth/session";
import { createClient } from "@/lib/supabase/server";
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
      "id, request_id, title, total_ugx, delivery_timeline, status, valid_until, businesses(name, verification_status), purchase_requests!inner(customer_id)"
    )
    .eq("purchase_requests.customer_id", auth.userId)
    .order("created_at", { ascending: false });

  const list = quotes ?? [];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-[var(--text-primary)]">Offers Received</h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Compare prices from verified businesses and confirm your purchase directly.
        </p>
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
            return (
              <Card key={q.id} className="transition-colors hover:border-[#356AE6]/40">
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
                      className="inline-flex h-10 shrink-0 items-center justify-center whitespace-nowrap rounded-lg bg-[#356AE6] px-4 text-sm font-semibold text-white hover:bg-[#2656C9] dark:bg-[#4B7FF0]"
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
