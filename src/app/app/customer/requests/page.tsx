import Link from "next/link";
import { requireRole } from "@/modules/auth/session";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { formatDate, formatUGX } from "@/lib/utils";
import type { PurchaseRequest } from "@/types/database";

export default async function CustomerRequestsPage() {
  const auth = await requireRole(["customer", "admin", "owner"]);
  const supabase = await createClient();

  const { data } = await supabase
    .from("purchase_requests")
    .select("*")
    .eq("customer_id", auth.userId)
    .is("deleted_at", null)
    .order("created_at", { ascending: false });

  const requests = (data as PurchaseRequest[]) ?? [];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-[var(--text-primary)]">My Requests</h1>
        <Link
          href="/app/customer/requests/new"
          className="rounded-md bg-[#14532D] px-4 py-2 text-sm font-medium text-white dark:bg-emerald-600"
        >
          New Request
        </Link>
      </div>

      {requests.length === 0 ? (
        <EmptyState
          title="No requests submitted"
          description="Create your first request to get matched with verified businesses."
        />
      ) : (
        <div className="space-y-3">
          {requests.map((req) => (
            <Link key={req.id} href={`/app/customer/requests/${req.id}`} className="block">
              <Card className="transition-colors hover:border-emerald-700/40">
                <CardContent className="flex flex-col justify-between gap-3 p-5 sm:flex-row sm:items-center">
                  <div>
                    <h2 className="text-base font-semibold text-[var(--text-primary)]">{req.title}</h2>
                    <p className="mt-1 line-clamp-1 text-sm text-[var(--text-secondary)]">
                      {req.description}
                    </p>
                    <p className="mt-1 text-xs text-[var(--text-muted)]">
                      {req.request_type.toUpperCase()} · Budget: {formatUGX(req.budget_max_ugx)} ·{" "}
                      {formatDate(req.created_at)}
                    </p>
                  </div>
                  <Badge tone={req.status === "offers_received" ? "success" : "neutral"}>
                    {req.status.replace(/_/g, " ")}
                  </Badge>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
