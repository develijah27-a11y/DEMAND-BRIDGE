import Link from "next/link";
import { notFound } from "next/navigation";
import { Check, Eye } from "lucide-react";
import { requireRole } from "@/modules/auth/session";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { ActionForm, ActionSubmitButton } from "@/components/ui/ActionForm";
import { FieldLabel, Input, Textarea } from "@/components/ui/Input";
import { buttonVariants } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";
import {
  formatStatusLabel,
  getQuotationStatusMeta,
  getRequestStatusMeta,
} from "@/lib/status";
import { cn, formatDate, formatUGX } from "@/lib/utils";
import {
  selectQuotationAction,
  confirmTransactionOutcomeAction,
  cancelPurchaseRequestAction,
  updatePurchaseRequestAction,
} from "@/modules/requests/actions";

const LIFECYCLE_STEPS = [
  { key: "submitted", label: "Submitted" },
  { key: "matching", label: "Matching" },
  { key: "offers", label: "Offers Received" },
  { key: "selected", label: "Selected" },
  { key: "completed", label: "Completed" },
];

function getLifecycleIndex(status: string): number {
  if (["draft", "pending_verification", "verified"].includes(status)) return 0;
  if (["matching", "matched", "partially_fulfilled", "no_available_suppliers"].includes(status)) return 1;
  if (status === "offers_received") return 2;
  if (status === "selected") return 3;
  if (status === "fulfilled") return 4;
  return -1;
}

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
  const statusMeta = getRequestStatusMeta(req.status);
  const canEdit = ["draft", "pending_verification", "verified", "no_available_suppliers"].includes(
    req.status
  );
  const lifecycleIdx = getLifecycleIndex(req.status);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageHeader
        backHref="/app/customer/requests"
        backLabel="Back to My Requests"
        title={req.title}
        description={`Submitted ${formatDate(req.created_at)} · Eligible businesses notified: ${leadsNotified ?? 0}`}
        badge={
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge tone="neutral">{formatStatusLabel(req.request_type)}</Badge>
            <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
          </div>
        }
        actions={
          !["selected", "fulfilled", "cancelled"].includes(req.status) ? (
            <ActionForm
              action={async () => {
                "use server";
                return cancelPurchaseRequestAction(req.id);
              }}
              successTitle="Request cancelled"
              confirmTitle="Cancel this request?"
              confirmMessage="Matched businesses will no longer send new quotations for this request."
              confirmLabel="Cancel Request"
              confirmVariant="danger"
            >
              <ActionSubmitButton variant="outline" size="sm">
                Cancel Request
              </ActionSubmitButton>
            </ActionForm>
          ) : undefined
        }
      />

      {/* Lifecycle Stepper */}
      {lifecycleIdx >= 0 ? (
        <Card>
          <CardContent className="p-4 sm:p-5">
            <ol aria-label="Request lifecycle" className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              {LIFECYCLE_STEPS.map((s, idx) => {
                const done = idx < lifecycleIdx || (idx === 4 && lifecycleIdx === 4);
                const current = idx === lifecycleIdx && !done;
                return (
                  <li key={s.key} className="flex items-center gap-2">
                    <span
                      className={cn(
                        "flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold",
                        done
                          ? "bg-emerald-600 text-white"
                          : current
                            ? "bg-[#DC2626] text-white dark:bg-[#EF4444]"
                            : "border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-muted)]"
                      )}
                    >
                      {done ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : idx + 1}
                    </span>
                    <span
                      className={cn(
                        "text-xs font-medium",
                        done || current ? "text-[var(--text-primary)]" : "text-[var(--text-muted)]"
                      )}
                    >
                      {s.label}
                    </span>
                  </li>
                );
              })}
            </ol>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Request Specifications</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm leading-relaxed text-[var(--text-secondary)]">{req.description}</p>
          <div className="grid gap-3 rounded-lg bg-[var(--bg-subtle)]/60 p-4 text-xs sm:grid-cols-3">
            <div>
              <span className="text-[var(--text-muted)]">Max Budget</span>
              <p className="mt-0.5 font-semibold tabular-nums text-[var(--text-primary)]">
                {formatUGX(req.budget_max_ugx)}
              </p>
            </div>
            <div>
              <span className="text-[var(--text-muted)]">Quantity</span>
              <p className="mt-0.5 font-semibold text-[var(--text-primary)]">
                {req.quantity ? `${req.quantity} ${req.quantity_unit ?? "units"}` : "Not specified"}
              </p>
            </div>
            <div>
              <span className="text-[var(--text-muted)]">Needed By</span>
              <p className="mt-0.5 font-semibold text-[var(--text-primary)]">
                {req.deadline_date ? formatDate(req.deadline_date) : "Flexible"}
              </p>
            </div>
          </div>

          {req.status === "no_available_suppliers" ? (
            <Alert variant="info" title="Placed in Active Sourcing Queue">
              No verified businesses currently match this exact category and district. Our team has
              been notified and is actively sourcing suppliers for your request.
            </Alert>
          ) : null}

          {req.status === "cancelled" ? (
            <Alert variant="error" title="Request Cancelled">
              This request is closed and no longer accepting merchant quotations.
            </Alert>
          ) : null}

          {canEdit ? (
            <details className="rounded-lg border border-[var(--border-subtle)] p-4 text-xs">
              <summary className="cursor-pointer font-semibold text-[var(--text-primary)]">
                Edit Request Details
              </summary>
              <ActionForm
                action={async (formData: FormData) => {
                  "use server";
                  return updatePurchaseRequestAction({
                    requestId: req.id,
                    title: String(formData.get("title") || req.title),
                    description: String(formData.get("description") || req.description),
                    budget_max_ugx: formData.get("budget_max_ugx")
                      ? Number(formData.get("budget_max_ugx"))
                      : null,
                  });
                }}
                successTitle="Request updated"
                successDescription="Your changes have been saved."
                className="mt-4 space-y-3"
              >
                <div>
                  <FieldLabel htmlFor="edit-title" required>Title</FieldLabel>
                  <Input id="edit-title" name="title" defaultValue={req.title} required />
                </div>
                <div>
                  <FieldLabel htmlFor="edit-desc" required>Description</FieldLabel>
                  <Textarea id="edit-desc" name="description" defaultValue={req.description} required />
                </div>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                  <div className="sm:w-60">
                    <FieldLabel htmlFor="edit-budget">Max Budget (UGX)</FieldLabel>
                    <Input
                      id="edit-budget"
                      name="budget_max_ugx"
                      type="number"
                      defaultValue={req.budget_max_ugx ?? ""}
                      placeholder="Max budget (UGX)"
                    />
                  </div>
                  <ActionSubmitButton size="md">Save Changes</ActionSubmitButton>
                </div>
              </ActionForm>
            </details>
          ) : null}
        </CardContent>
      </Card>

      {/* Outcome Confirmation Banner */}
      {outcome && outcome.status === "pending" ? (
        <Card className="border-[#DC2626]/40">
          <CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Did you complete the purchase with your selected business?
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                Confirming the outcome helps us maintain merchant reliability scores.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <ActionForm
                action={async () => {
                  "use server";
                  return confirmTransactionOutcomeAction(req.id, true);
                }}
                successTitle="Purchase confirmed complete"
              >
                <ActionSubmitButton size="sm">Confirm Purchase Completed</ActionSubmitButton>
              </ActionForm>
              <ActionForm
                action={async () => {
                  "use server";
                  return confirmTransactionOutcomeAction(req.id, false);
                }}
                successTitle="Outcome recorded"
              >
                <ActionSubmitButton variant="outline" size="sm">
                  Not Completed
                </ActionSubmitButton>
              </ActionForm>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {/* Quotations Comparison */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold text-[var(--text-primary)]">
            Quotations Received ({quotes.length})
          </h2>
          {quotes.length > 0 ? (
            <Link
              href="/app/customer/offers"
              className="text-xs font-medium text-[#DC2626] hover:underline dark:text-[#F87171]"
            >
              Open full quotations list →
            </Link>
          ) : null}
        </div>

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
                <div className="db-table-wrapper">
                  <table className="db-responsive-table w-full text-left text-xs">
                    <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)]/70 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      <tr>
                        <th className="px-4 py-3">Business</th>
                        <th className="px-4 py-3">Total Price</th>
                        <th className="px-4 py-3">Availability</th>
                        <th className="px-4 py-3">Delivery</th>
                        <th className="px-4 py-3">Warranty</th>
                        <th className="px-4 py-3">Valid Until</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)]">
                      {quotes.map((q) => {
                        const biz = Array.isArray(q.businesses) ? q.businesses[0] : q.businesses;
                        return (
                          <tr
                            key={`cmp-${q.id}`}
                            className={q.status === "selected" ? "bg-[#DC2626]/5 dark:bg-[#EF4444]/10" : ""}
                          >
                            <td data-label="Business" className="px-4 py-3 font-medium text-[var(--text-primary)]">
                              {(biz as { name?: string } | null)?.name ?? "Merchant"}
                            </td>
                            <td data-label="Total Price" className="px-4 py-3 font-semibold tabular-nums text-[var(--text-primary)]">
                              {formatUGX(q.total_ugx)}
                            </td>
                            <td data-label="Availability" className="px-4 py-3 text-[var(--text-secondary)]">
                              {q.availability_summary}
                            </td>
                            <td data-label="Delivery" className="px-4 py-3 text-[var(--text-secondary)]">
                              {q.delivery_timeline}
                            </td>
                            <td data-label="Warranty" className="px-4 py-3 text-[var(--text-secondary)]">
                              {q.warranty_terms || "—"}
                            </td>
                            <td data-label="Valid Until" className="px-4 py-3 text-[var(--text-muted)]">
                              {formatDate(q.valid_until)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </Card>
            ) : null}

            <div className="grid gap-4 md:grid-cols-2">
              {quotes.map((q) => {
                const biz = Array.isArray(q.businesses) ? q.businesses[0] : q.businesses;
                const bizObj = biz as { name?: string; verification_status?: string } | null;
                const qMeta = getQuotationStatusMeta(q.status);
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
                  <Card key={q.id} className={q.status === "selected" ? "border-[#DC2626]" : ""}>
                    <CardHeader className="flex flex-row items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-xs font-medium text-[var(--text-muted)]">
                            {bizObj?.name ?? "Merchant"}
                          </p>
                          {bizObj?.verification_status === "verified" ? (
                            <Badge tone="success">Verified</Badge>
                          ) : null}
                        </div>
                        <CardTitle className="mt-1">{q.title}</CardTitle>
                      </div>
                      <Badge tone={qMeta.tone}>{qMeta.label}</Badge>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <p className="text-2xl font-bold tabular-nums text-[var(--text-primary)]">
                        {formatUGX(q.total_ugx)}
                      </p>
                      <p className="text-sm text-[var(--text-secondary)]">{q.description}</p>

                      {items.length > 0 ? (
                        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/40 p-3 text-xs">
                          <p className="mb-1.5 font-semibold text-[var(--text-primary)]">Itemized Breakdown</p>
                          {items.map((it) => (
                            <div key={it.id} className="flex justify-between gap-2 py-0.5">
                              <span className="text-[var(--text-secondary)]">
                                {it.item_name} ({it.quantity} {it.unit ?? "unit"})
                              </span>
                              <span className="shrink-0 tabular-nums font-medium text-[var(--text-primary)]">
                                {formatUGX(it.total_price_ugx)}
                              </span>
                            </div>
                          ))}
                          {q.delivery_fee_ugx > 0 ? (
                            <div className="flex justify-between gap-2 py-0.5 text-[var(--text-muted)]">
                              <span>Delivery Fee</span>
                              <span className="tabular-nums">{formatUGX(q.delivery_fee_ugx)}</span>
                            </div>
                          ) : null}
                          {q.labour_fee_ugx > 0 ? (
                            <div className="flex justify-between gap-2 py-0.5 text-[var(--text-muted)]">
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

                      <div className="flex flex-wrap gap-2 pt-2">
                        <Link
                          href={`/app/customer/offers/${q.id}`}
                          className={buttonVariants({ variant: "outline", size: "sm", className: "flex-1" })}
                        >
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          View Offer &amp; Photos
                        </Link>
                        {q.status !== "selected" && req.status !== "selected" && req.status !== "fulfilled" ? (
                          <ActionForm
                            action={async () => {
                              "use server";
                              return selectQuotationAction(q.id);
                            }}
                            successTitle="Business selected"
                            successDescription="You can now schedule fulfillment and pay securely."
                            confirmTitle="Select this business?"
                            confirmMessage={`Confirm selecting ${bizObj?.name ?? "this seller"} at ${formatUGX(q.total_ugx)}.`}
                            confirmLabel="Select Business"
                            confirmVariant="primary"
                            className="flex-1"
                          >
                            <ActionSubmitButton size="sm" className="w-full">
                              Select This Business
                            </ActionSubmitButton>
                          </ActionForm>
                        ) : null}
                      </div>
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
