import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/modules/auth/session";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { PageHeader } from "@/components/ui/PageHeader";
import { ActionForm, ActionSubmitButton } from "@/components/ui/ActionForm";
import { Input, Select } from "@/components/ui/Input";
import { buttonVariants } from "@/components/ui/Button";
import { formatStatusLabel, getLeadStatusMeta } from "@/lib/status";
import { updateLeadStatusAction } from "@/modules/leads/actions";
import { formatDate, formatUGX } from "@/lib/utils";
import type { LostReasonCode } from "@/types/database";

const STAGE_OPTIONS = [
  { value: "reviewing", label: "Reviewing Requirements" },
  { value: "preparing_quote", label: "Preparing Quotation" },
  { value: "contacted", label: "Customer Contacted" },
  { value: "customer_reviewing", label: "Customer Reviewing Offer" },
  { value: "follow_up_required", label: "Follow-Up Required" },
  { value: "won", label: "Won (Sale Completed)" },
] as const;

export default async function MerchantLeadDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  await requireRole(["merchant", "admin", "owner"]);
  const supabase = await createClient();

  const [{ data: lead }, { data: events }] = await Promise.all([
    supabase
      .from("leads")
      .select(
        "*, purchase_requests(title, description, deadline_date, budget_max_ugx, contact_name, contact_phone, contact_email, consent_to_share_contact)"
      )
      .eq("id", id)
      .single(),
    supabase
      .from("lead_events")
      .select("*")
      .eq("lead_id", id)
      .order("created_at", { ascending: false }),
  ]);

  if (!lead) notFound();

  const rawReq = Array.isArray(lead.purchase_requests)
    ? lead.purchase_requests[0]
    : lead.purchase_requests;
  const req = rawReq as {
    title: string;
    description: string;
    deadline_date: string | null;
    budget_max_ugx: number | null;
    contact_name: string;
    contact_phone: string | null;
    contact_email: string | null;
    consent_to_share_contact: boolean;
  } | null;

  const statusMeta = getLeadStatusMeta(lead.status);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        backHref="/app/business/leads"
        backLabel="Back to Sales Pipeline"
        title={req?.title ?? "Lead Details"}
        description={`Deadline: ${req?.deadline_date ? formatDate(req.deadline_date) : "Flexible"} · Budget: ${formatUGX(req?.budget_max_ugx)}`}
        badge={<Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>}
        actions={
          <Link
            href={`/app/business/quotations/new?leadId=${lead.id}`}
            className={buttonVariants({ variant: "primary", size: "md" })}
          >
            Build / Submit Quotation
          </Link>
        }
      />

      <Card>
        <CardHeader>
          <CardTitle>Requirements &amp; Customer Access</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm leading-relaxed text-[var(--text-secondary)]">{req?.description}</p>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/60 p-4 text-xs">
            <p className="font-semibold text-[var(--text-primary)]">Customer Contact Access</p>
            {lead.contact_unlocked && req?.consent_to_share_contact ? (
              <dl className="mt-2 grid gap-2 text-[var(--text-secondary)] sm:grid-cols-3">
                <div>
                  <dt className="text-[var(--text-muted)]">Name</dt>
                  <dd className="font-medium text-[var(--text-primary)]">{req.contact_name}</dd>
                </div>
                <div>
                  <dt className="text-[var(--text-muted)]">Phone</dt>
                  <dd className="font-medium text-[var(--text-primary)]">{req.contact_phone || "—"}</dd>
                </div>
                <div>
                  <dt className="text-[var(--text-muted)]">Email</dt>
                  <dd className="font-medium text-[var(--text-primary)]">{req.contact_email || "—"}</dd>
                </div>
              </dl>
            ) : (
              <p className="mt-1 text-[var(--text-muted)]">
                Contact details remain masked until the customer selects your offer or grants direct
                contact access.
              </p>
            )}
          </div>

          <div className="space-y-3 border-t border-[var(--border-subtle)] pt-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Update Pipeline Stage
            </p>
            <ActionForm
              action={async (formData: FormData) => {
                "use server";
                const toStatus = formData.get("to_status") as (typeof STAGE_OPTIONS)[number]["value"];
                return updateLeadStatusAction({ leadId: lead.id, toStatus });
              }}
              successTitle="Pipeline stage updated"
              className="flex flex-col gap-2 sm:flex-row sm:items-center"
            >
              <Select name="to_status" defaultValue="reviewing" className="sm:max-w-xs">
                {STAGE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </Select>
              <ActionSubmitButton variant="secondary" size="md">
                Update Stage
              </ActionSubmitButton>
            </ActionForm>
          </div>

          <div className="space-y-2 border-t border-[var(--border-subtle)] pt-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Close as Lost Lead
            </p>
            <ActionForm
              action={async (formData: FormData) => {
                "use server";
                const reason = formData.get("lost_reason") as LostReasonCode;
                const notes = String(formData.get("lost_notes") || "");
                return updateLeadStatusAction({
                  leadId: lead.id,
                  toStatus: "lost",
                  lostReason: reason,
                  lostNotes: notes,
                });
              }}
              successTitle="Lead marked as lost"
              confirmTitle="Mark this lead as lost?"
              confirmMessage="This records the outcome and closes the active pipeline stage."
              confirmLabel="Mark Lost"
              confirmVariant="danger"
              className="flex flex-col gap-2 sm:flex-row sm:items-center"
            >
              <Select name="lost_reason" required className="sm:max-w-52">
                <option value="price_too_high">Price too high</option>
                <option value="out_of_stock">Out of stock</option>
                <option value="location_mismatch">Location mismatch</option>
                <option value="customer_unresponsive">Customer unresponsive</option>
                <option value="competitor_chosen">Competitor chosen</option>
                <option value="timeline_mismatch">Timeline mismatch</option>
                <option value="invalid_request">Invalid / Duplicate request</option>
                <option value="other">Other</option>
              </Select>
              <Input name="lost_notes" placeholder="Optional notes..." className="flex-1" />
              <ActionSubmitButton variant="outline" size="md">
                Mark Lost
              </ActionSubmitButton>
            </ActionForm>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Pipeline History</CardTitle>
        </CardHeader>
        <CardContent>
          {(events ?? []).length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">No stage transitions logged yet.</p>
          ) : (
            <ol className="relative space-y-3 border-l border-[var(--border-subtle)] pl-4 text-xs">
              {(events ?? []).map((ev) => (
                <li key={ev.id} className="relative flex flex-col justify-between gap-1 sm:flex-row sm:items-center">
                  <span
                    aria-hidden="true"
                    className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full border-2 border-[var(--bg-surface)] bg-[#DC2626] dark:bg-[#EF4444]"
                  />
                  <span className="text-[var(--text-secondary)]">
                    {ev.from_status ? `${formatStatusLabel(ev.from_status)} → ` : ""}
                    <strong className="text-[var(--text-primary)]">{formatStatusLabel(ev.to_status)}</strong>
                    {ev.note ? ` — ${ev.note}` : ""}
                  </span>
                  <span className="shrink-0 text-[var(--text-muted)]">{formatDate(ev.created_at)}</span>
                </li>
              ))}
            </ol>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
