import Link from "next/link";
import { Star } from "lucide-react";
import { requireRole } from "@/modules/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getBusinessTrustStats } from "@/modules/reviews/queries";
import { Card, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { FilterToolbar } from "@/components/ui/FilterToolbar";
import { buttonVariants } from "@/components/ui/Button";
import { getQuotationStatusMeta } from "@/lib/status";
import { formatUGX, formatDate } from "@/lib/utils";

export default async function CustomerOffersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string }>;
}) {
  const [{ q, status }, auth] = await Promise.all([
    searchParams,
    requireRole(["customer", "admin", "owner"]),
  ]);
  const supabase = await createClient();

  const { data: quotes } = await supabase
    .from("quotations")
    .select(
      "id, request_id, business_id, title, total_ugx, delivery_timeline, status, valid_until, businesses(name, verification_status), purchase_requests!inner(customer_id)"
    )
    .eq("purchase_requests.customer_id", auth.userId)
    .order("created_at", { ascending: false });

  const allQuotes = quotes ?? [];
  const query = (q ?? "").trim().toLowerCase();
  const statusFilter = status ?? "all";

  const filtered = allQuotes.filter((item) => {
    const biz = (Array.isArray(item.businesses) ? item.businesses[0] : item.businesses) as {
      name?: string;
    } | null;
    const matchesQuery =
      !query ||
      item.title.toLowerCase().includes(query) ||
      (biz?.name ?? "").toLowerCase().includes(query);
    if (!matchesQuery) return false;
    if (statusFilter === "open") return !["selected", "rejected", "withdrawn", "expired"].includes(item.status);
    if (statusFilter === "selected") return item.status === "selected";
    if (statusFilter === "rejected") return item.status === "rejected";
    return true;
  });

  const trustMap = await getBusinessTrustStats(filtered.map((item) => item.business_id));

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageHeader
        title="Quotations Received"
        description="Compare formal quotations, photos, and verified seller ratings, then accept one to create an order."
        actions={
          <Link href="/app/customer/orders" className={buttonVariants({ variant: "outline", size: "sm" })}>
            View My Orders →
          </Link>
        }
      />

      {allQuotes.length > 0 ? (
        <FilterToolbar
          basePath="/app/customer/offers"
          initialQuery={q ?? ""}
          initialStatus={statusFilter}
          searchPlaceholder="Search by offer title or seller..."
          resultCount={filtered.length}
          statusOptions={[
            { value: "all", label: "All", count: allQuotes.length },
            {
              value: "open",
              label: "Open Offers",
              count: allQuotes.filter((i) => !["selected", "rejected", "withdrawn", "expired"].includes(i.status)).length,
            },
            {
              value: "selected",
              label: "Confirmed",
              count: allQuotes.filter((i) => i.status === "selected").length,
            },
            {
              value: "rejected",
              label: "Not Selected",
              count: allQuotes.filter((i) => i.status === "rejected").length,
            },
          ]}
        />
      ) : null}

      {filtered.length === 0 ? (
        <EmptyState
          title={allQuotes.length === 0 ? "No offers yet" : "No matching quotations"}
          description={
            allQuotes.length === 0
              ? "Submit a request to receive price quotes from matched businesses."
              : "Try clearing your search or choosing another status filter."
          }
          action={
            allQuotes.length === 0 ? (
              <Link href="/app/customer/requests/new" className={buttonVariants({ variant: "primary" })}>
                Create a Request
              </Link>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((item) => {
            const biz = (Array.isArray(item.businesses) ? item.businesses[0] : item.businesses) as {
              name?: string;
              verification_status?: string;
            } | null;
            const trust = trustMap[item.business_id];
            const meta = getQuotationStatusMeta(item.status);
            return (
              <Card key={item.id} className="transition-colors hover:border-[#DC2626]/40">
                <CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={meta.tone}>
                        {item.status === "selected" ? "Purchase Confirmed" : meta.label}
                      </Badge>
                      {biz?.verification_status === "verified" ? (
                        <Badge tone="success">Verified Seller</Badge>
                      ) : null}
                      {trust && trust.reviewCount > 0 && trust.avgRating !== null ? (
                        <span className="inline-flex items-center gap-1 rounded-md border border-amber-500/25 bg-amber-500/12 px-2 py-0.5 text-xs font-semibold text-amber-800 dark:text-amber-300">
                          <Star className="h-3 w-3 fill-current" aria-hidden="true" />
                          {trust.avgRating} ({trust.reviewCount})
                        </span>
                      ) : trust && trust.confirmedSales > 0 ? (
                        <span className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2 py-0.5 text-xs font-medium text-[var(--text-secondary)]">
                          {trust.confirmedSales} confirmed sale{trust.confirmedSales === 1 ? "" : "s"}
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-2 text-base font-semibold text-[var(--text-primary)]">
                      {item.title}
                    </p>
                    <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                      {biz?.name ?? "Verified Merchant"} · Delivery: {item.delivery_timeline} · Valid until{" "}
                      {formatDate(item.valid_until)}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-4 sm:justify-end">
                    <div className="sm:text-right">
                      <p className="text-xs text-[var(--text-muted)]">Total Price</p>
                      <p className="text-lg font-bold tabular-nums text-[var(--text-primary)]">
                        {formatUGX(item.total_ugx)}
                      </p>
                    </div>
                    <Link
                      href={`/app/customer/offers/${item.id}`}
                      className={buttonVariants({
                        variant: item.status === "selected" ? "secondary" : "primary",
                        size: "md",
                      })}
                    >
                      {item.status === "selected" ? "View Purchase" : "Review & Confirm"}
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
