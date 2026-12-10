import { notFound } from "next/navigation";
import { requireRole } from "@/modules/auth/session";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { formatDate, formatUGX } from "@/lib/utils";
import { selectQuotationAction, confirmTransactionOutcomeAction, cancelPurchaseRequestAction } from "@/modules/requests/actions";

export default async function CustomerRequestDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const auth = await requireRole(["customer", "admin", "owner"]);
  const supabase = await createClient();

  const { data: req } = await supabase
    .from("purchase_requests")
    .select("*")
    .eq("id", id)
    .eq("customer_id", auth.userId)
    .single();

  if (!req) notFound();

  const [{ data: quotations }, { data: outcome }] = await Promise.all([
    supabase
      .from("quotations")
      .select("*, businesses(name, verification_status, response_rate)")
      .eq("request_id", id)
      .order("created_at", { ascending: false }),
    supabase.from("transaction_outcomes").select("*").eq("request_id", id).maybeSingle(),
  ]);

  const quotes = quotations ?? [];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-4">
          <div>
            <Badge>{req.request_type.toUpperCase()}</Badge>
            <CardTitle className="mt-2 text-xl">{req.title}</CardTitle>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Submitted {formatDate(req.created_at)} · Status: {req.status.replace(/_/g, " ")}
            </p>
          </div>
          {!["selected", "fulfilled", "cancelled"].includes(req.status) ? (
            <form
              action={async () => {
                "use server";
                await cancelPurchaseRequestAction(req.id);
              }}
            >
              <button
                type="submit"
                className="rounded-md border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
              >
                Cancel Request
              </button>
            </form>
          ) : null}
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-[var(--text-secondary)]">{req.description}</p>
          <div className="flex flex-wrap gap-4 text-xs text-[var(--text-muted)]">
            <span>Max Budget: {formatUGX(req.budget_max_ugx)}</span>
            {req.quantity ? <span>Quantity: {req.quantity} {req.quantity_unit}</span> : null}
            {req.deadline_date ? <span>Needed by: {formatDate(req.deadline_date)}</span> : null}
          </div>
        </CardContent>
      </Card>

      {/* Outcome Confirmation Banner */}
      {outcome && outcome.status === "pending" ? (
        <Card className="border-emerald-700/40">
          <CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Did you complete the purchase with your selected business?
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Confirming the outcome helps us maintain merchant reliability scores.
              </p>
            </div>
            <div className="flex gap-2">
              <form
                action={async () => {
                  "use server";
                  await confirmTransactionOutcomeAction(req.id, true);
                }}
              >
                <button
                  type="submit"
                  className="rounded-md bg-[#14532D] px-3 py-1.5 text-xs font-medium text-white dark:bg-emerald-600"
                >
                  Confirm Purchase Completed
                </button>
              </form>
              <form
                action={async () => {
                  "use server";
                  await confirmTransactionOutcomeAction(req.id, false);
                }}
              >
                <button
                  type="submit"
                  className="rounded-md border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)]"
                >
                  Not Completed
                </button>
              </form>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {/* Quotations Comparison */}
      <div className="space-y-3">
        <h2 className="text-lg font-semibold text-[var(--text-primary)]">
          Quotations Received ({quotes.length})
        </h2>
        {quotes.length === 0 ? (
          <EmptyState
            title="Waiting for merchant quotations"
            description="Matched businesses review your request and submit itemized quotations here."
          />
        ) : (
          <div className="space-y-5">
            {/* Side-by-Side Offer Comparison Table */}
            {quotes.length >= 2 ? (
              <Card>
                <CardHeader>
                  <CardTitle>Compare Offers Side by Side</CardTitle>
                </CardHeader>
                <CardContent className="overflow-x-auto p-0">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-muted)]">
                      <tr>
                        <th className="px-4 py-3 font-medium">Business</th>
                        <th className="px-4 py-3 font-medium">Total Price</th>
                        <th className="px-4 py-3 font-medium">Availability</th>
                        <th className="px-4 py-3 font-medium">Delivery</th>
                        <th className="px-4 py-3 font-medium">Warranty</th>
                        <th className="px-4 py-3 font-medium">Valid Until</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)]">
                      {quotes.map((q) => {
                        const biz = Array.isArray(q.businesses) ? q.businesses[0] : q.businesses;
                        return (
                          <tr key={`cmp-${q.id}`} className={q.status === "selected" ? "bg-emerald-50/40 dark:bg-emerald-950/20" : ""}>
                            <td className="px-4 py-3 font-medium text-[var(--text-primary)]">
                              {(biz as { name?: string } | null)?.name ?? "Merchant"}
                            </td>
                            <td className="px-4 py-3 font-semibold tabular-nums text-[var(--text-primary)]">
                              {formatUGX(q.total_ugx)}
                            </td>
                            <td className="px-4 py-3 text-[var(--text-secondary)]">{q.availability_summary}</td>
                            <td className="px-4 py-3 text-[var(--text-secondary)]">{q.delivery_timeline}</td>
                            <td className="px-4 py-3 text-[var(--text-secondary)]">{q.warranty_terms || "—"}</td>
                            <td className="px-4 py-3 text-[var(--text-muted)]">{formatDate(q.valid_until)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </CardContent>
              </Card>
            ) : null}

            <div className="grid gap-4 md:grid-cols-2">
            {quotes.map((q) => {
              const biz = q.businesses as { name?: string; verification_status?: string } | null;
              return (
                <Card key={q.id} className={q.status === "selected" ? "border-emerald-700" : ""}>
                  <CardHeader className="flex flex-row items-start justify-between">
                    <div>
                      <p className="text-xs font-medium text-[var(--text-muted)]">
                        {biz?.name ?? "Verified Merchant"}
                      </p>
                      <CardTitle className="mt-0.5">{q.title}</CardTitle>
                    </div>
                    <Badge tone={q.status === "selected" ? "success" : "neutral"}>
                      {q.status}
                    </Badge>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <p className="text-2xl font-semibold tabular-nums text-[var(--text-primary)]">
                      {formatUGX(q.total_ugx)}
                    </p>
                    <p className="text-sm text-[var(--text-secondary)]">{q.description}</p>
                    <div className="space-y-1 text-xs text-[var(--text-muted)]">
                      <p>Availability: {q.availability_summary}</p>
                      <p>Delivery timeline: {q.delivery_timeline}</p>
                      {q.warranty_terms ? <p>Warranty: {q.warranty_terms}</p> : null}
                      <p>Valid until: {formatDate(q.valid_until)}</p>
                    </div>
                    {q.status !== "selected" && req.status !== "selected" && req.status !== "fulfilled" ? (
                      <form
                        action={async () => {
                          "use server";
                          await selectQuotationAction(q.id);
                        }}
                      >
                        <button
                          type="submit"
                          className="mt-2 w-full rounded-md bg-[#14532D] py-2 text-xs font-medium text-white hover:bg-[#0F3F22] dark:bg-emerald-600"
                        >
                          Select This Business
                        </button>
                      </form>
                    ) : null}
                  </CardContent>
                </Card>
              );
            })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
