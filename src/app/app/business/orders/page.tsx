import Link from "next/link";
import { requireRole } from "@/modules/auth/session";
import { createClient } from "@/lib/supabase/server";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { formatDate, formatUGX } from "@/lib/utils";

export default async function MerchantOrdersPage() {
  const auth = await requireRole(["merchant", "admin", "owner"]);
  const supabase = await createClient();

  const { data: biz } = await supabase
    .from("businesses")
    .select("id")
    .eq("owner_profile_id", auth.userId)
    .is("deleted_at", null)
    .maybeSingle();

  if (!biz) {
    return (
      <EmptyState
        title="Register your business first"
        description="Complete your business profile before managing confirmed orders."
        action={
          <Link
            href="/app/business/profile"
            className="rounded-lg bg-[#DC2626] px-4 py-2 text-sm font-medium text-white hover:bg-[#B91C1C]"
          >
            Business Profile
          </Link>
        }
      />
    );
  }

  const { data: orders, error } = await supabase
    .from("orders")
    .select(
      "id, status, fulfillment_method, scheduled_date, accepted_total_ugx, merchant_schedule_confirmed, created_at, purchase_requests(title)"
    )
    .eq("business_id", biz.id)
    .order("created_at", { ascending: false });

  const list = orders ?? [];

  // Fallback before migration 0015
  const { data: wonLeads } = error
    ? await supabase
        .from("leads")
        .select("id, status, created_at, purchase_requests(title)")
        .eq("business_id", biz.id)
        .eq("status", "won")
        .order("created_at", { ascending: false })
    : { data: [] };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-[var(--text-primary)]">Confirmed Orders</h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Accepted customer quotations awaiting pickup or delivery coordination and fulfillment.
        </p>
      </div>

      {list.length === 0 && (wonLeads ?? []).length === 0 ? (
        <EmptyState
          title="No confirmed orders yet"
          description="When a customer accepts one of your price quotes, the confirmed order appears here for delivery or pickup scheduling."
          action={
            <Link
              href="/app/business/opportunities"
              className="rounded-lg bg-[#DC2626] px-4 py-2 text-sm font-medium text-white hover:bg-[#B91C1C]"
            >
              View Customer Orders
            </Link>
          }
        />
      ) : list.length > 0 ? (
        <div className="space-y-3">
          {list.map((o) => {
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
                      {!o.merchant_schedule_confirmed ? (
                        <Badge tone="warning">Confirm Schedule</Badge>
                      ) : null}
                    </div>
                    <p className="mt-2 text-base font-semibold text-[var(--text-primary)]">
                      {req?.title ?? "Confirmed Order"}
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      {o.scheduled_date
                        ? `Scheduled: ${formatDate(o.scheduled_date)}`
                        : `Confirmed ${formatDate(o.created_at)}`}
                    </p>
                  </div>
                  <div className="flex items-center justify-between gap-4 sm:justify-end">
                    <p className="text-lg font-bold tabular-nums text-[var(--text-primary)]">
                      {formatUGX(o.accepted_total_ugx)}
                    </p>
                    <Link
                      href={`/app/business/orders/${o.id}`}
                      className="inline-flex h-10 shrink-0 items-center justify-center rounded-lg bg-[#DC2626] px-4 text-sm font-semibold text-white hover:bg-[#B91C1C]"
                    >
                      Manage Fulfillment
                    </Link>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <div className="space-y-3">
          {(wonLeads ?? []).map((l) => {
            const req = (
              Array.isArray(l.purchase_requests) ? l.purchase_requests[0] : l.purchase_requests
            ) as { title?: string } | null;
            return (
              <Card key={l.id}>
                <CardContent className="flex items-center justify-between p-5">
                  <div>
                    <Badge tone="success">Won</Badge>
                    <p className="mt-1 font-semibold text-[var(--text-primary)]">
                      {req?.title ?? "Order"}
                    </p>
                  </div>
                  <Link
                    href={`/app/business/leads/${l.id}`}
                    className="rounded-lg bg-[#DC2626] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B91C1C]"
                  >
                    View Lead
                  </Link>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
