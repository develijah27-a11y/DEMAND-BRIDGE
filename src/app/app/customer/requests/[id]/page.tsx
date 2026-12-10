import { notFound } from "next/navigation";
import { requireRole } from "@/modules/auth/session";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge, type BadgeTone } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { formatDate, formatUGX } from "@/lib/utils";
import {
  selectQuotationAction,
  confirmTransactionOutcomeAction,
  cancelPurchaseRequestAction,
  updatePurchaseRequestAction,
} from "@/modules/requests/actions";

const STATUS_LABELS: Record<string, { label: string; tone: BadgeTone }> = {
  draft: { label: "Awaiting submission", tone: "neutral" },
  pending_verification: { label: "Awaiting matching", tone: "neutral" },
  verified: { label: "Awaiting matching", tone: "info" },
  matching: { label: "Matching in progress", tone: "info" },
  matched: { label: "Businesses notified", tone: "success" },
  partially_fulfilled: { label: "Partially matched (limited coverage)", tone: "warning" },
  no_available_suppliers: { label: "No available suppliers (in sourcing queue)", tone: "warning" },
  offers_received: { label: "Offers received", tone: "success" },
  selected: { label: "Supplier selected", tone: "success" },
  fulfilled: { label: "Completed", tone: "success" },
  cancelled: { label: "Cancelled", tone: "danger" },
  expired: { label: "Expired", tone: "neutral" },
};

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

  const [{ data: quotations }, { data: outcome }, { count: leadsNotified }] = await Promise.all([
    supabase
      .from("quotations")
      .select(
        "*, businesses(name, verification_status, response_rate), quotation_items(id, item_name, quantity, unit, unit_price_ugx, total_price_ugx)"
      )
      .eq("request_id", id)
      .order("created_at", { ascending: false }),
    supabase.from("transaction_outcomes").select("*").eq("request_id", id).maybeSingle(),
    supabase.from("leads").select("id", { count: "exact", head: true }).eq("request_id", id),
  ]);

  const quotes = quotations ?? [];
  const statusMeta = STATUS_LABELS[req.status] ?? {
    label: req.status.replace(/_/g, " "),
    tone: "neutral" as BadgeTone,
  };
  const canEdit = ["draft", "pending_verification", "verified", "no_available_suppliers"].includes(
    req.status
  );

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge>{req.request_type.toUpperCase()}</Badge>
              <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
            </div>
            <CardTitle className="mt-2 text-xl">{req.title}</CardTitle>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Submitted {formatDate(req.created_at)} · Eligible businesses notified:{" "}
              <strong>{leadsNotified ?? 0}</strong>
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
        <CardContent className="space-y-4">
          <p className="text-sm text-[var(--text-secondary)]">{req.description}</p>
          <div className="flex flex-wrap gap-4 text-xs text-[var(--text-muted)]">
            <span>Max Budget: {formatUGX(req.budget_max_ugx)}</span>
            {req.quantity ? (
              <span>
                Quantity: {req.quantity} {req.quantity_unit}
              </span>
            ) : null}
            {req.deadline_date ? <span>Needed by: {formatDate(req.deadline_date)}</span> : null}
          </div>

          {req.status === "no_available_suppliers" ? (
            <div className="rounded-md border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
              No verified businesses currently match this exact category and district. Our team has
              been notified and placed your request into the active sourcing queue.
            </div>
          ) : null}

          {canEdit ? (
            <details className="rounded-md border border-[var(--border-subtle)] p-3 text-xs">
              <summary className="cursor-pointer font-medium text-[var(--text-primary)]">
                Edit Request Details
              </summary>
              <form
                action={async (formData: FormData) => {
                  "use server";
                  await updatePurchaseRequestAction({
                    requestId: req.id,
                    title: String(formData.get("title") || req.title),
                    description: String(formData.get("description") || req.description),
                    budget_max_ugx: formData.get("budget_max_ugx")
                      ? Number(formData.get("budget_max_ugx"))
                      : null,
                  });
                }}
                className="mt-3 space-y-2.5"
              >
                <input
                  name="title"
                  defaultValue={req.title}
                  required
                  className="h-9 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs"
                />
                <textarea
                  name="description"
                  defaultValue={req.description}
                  required
                  className="min-h-20 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5 text-xs"
                />
                <input
                  name="budget_max_ugx"
                  type="number"
                  defaultValue={req.budget_max_ugx ?? ""}
                  placeholder="Max budget (UGX)"
                  className="h-9 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs sm:w-56"
                />
                <button
                  type="submit"
                  className="ml-0 rounded bg-[#14532D] px-3 py-1.5 text-xs font-medium text-white sm:ml-2 dark:bg-emerald-600"
                >
                  Save Changes
                </button>
              </form>
            </details>
          ) : null}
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
                          <tr
                            key={`cmp-${q.id}`}
                            className={q.status === "selected" ? "bg-emerald-50/40 dark:bg-emerald-950/20" : ""}
                          >
                            <td className="px-4 py-3 font-medium text-[var(--text-primary)]">
                              {(biz as { name?: string } | null)?.name ?? "Merchant"}
                            </td>
                            <td className="px-4 py-3 font-semibold tabular-nums text-[var(--text-primary)]">
                              {formatUGX(q.total_ugx)}
                            </td>
                            <td className="px-4 py-3 text-[var(--text-secondary)]">
                              {q.availability_summary}
                            </td>
                            <td className="px-4 py-3 text-[var(--text-secondary)]">
                              {q.delivery_timeline}
                            </td>
                            <td className="px-4 py-3 text-[var(--text-secondary)]">
                              {q.warranty_terms || "—"}
                            </td>
                            <td className="px-4 py-3 text-[var(--text-muted)]">
                              {formatDate(q.valid_until)}
                            </td>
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
                const biz = Array.isArray(q.businesses) ? q.businesses[0] : q.businesses;
                const bizObj = biz as { name?: string; verification_status?: string } | null;
                const items =
                  (q.quotation_items as Array<{
                    id: string;
                    item_name: string;
                    quantity: number;
                    unit: string | null;
                    unit_price_ugx: number;
                    total_price_ugx: number;
                  }>) ?? [];

                return (
                  <Card key={q.id} className={q.status === "selected" ? "border-emerald-700" : ""}>
                    <CardHeader className="flex flex-row items-start justify-between">
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="text-xs font-medium text-[var(--text-muted)]">
                            {bizObj?.name ?? "Merchant"}
                          </p>
                          {bizObj?.verification_status === "verified" ? (
                            <Badge tone="success">Verified</Badge>
                          ) : null}
                        </div>
                        <CardTitle className="mt-0.5">{q.title}</CardTitle>
                      </div>
                      <Badge tone={q.status === "selected" ? "success" : "neutral"}>{q.status}</Badge>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <p className="text-2xl font-semibold tabular-nums text-[var(--text-primary)]">
                        {formatUGX(q.total_ugx)}
                      </p>
                      <p className="text-sm text-[var(--text-secondary)]">{q.description}</p>

                      {items.length > 0 ? (
                        <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/40 p-2.5 text-xs">
                          <p className="mb-1 font-semibold text-[var(--text-primary)]">Itemized Breakdown</p>
                          {items.map((it) => (
                            <div key={it.id} className="flex justify-between py-0.5">
                              <span>
                                {it.item_name} ({it.quantity} {it.unit ?? "unit"})
                              </span>
                              <span className="tabular-nums font-medium">
                                {formatUGX(it.total_price_ugx)}
                              </span>
                            </div>
                          ))}
                          {q.delivery_fee_ugx > 0 ? (
                            <div className="flex justify-between py-0.5 text-[var(--text-muted)]">
                              <span>Delivery Fee</span>
                              <span className="tabular-nums">{formatUGX(q.delivery_fee_ugx)}</span>
                            </div>
                          ) : null}
                          {q.labour_fee_ugx > 0 ? (
                            <div className="flex justify-between py-0.5 text-[var(--text-muted)]">
                              <span>Labour / Installation</span>
                              <span className="tabular-nums">{formatUGX(q.labour_fee_ugx)}</span>
                            </div>
                          ) : null}
                        </div>
                      ) : null}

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
