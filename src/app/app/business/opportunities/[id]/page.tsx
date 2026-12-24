import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/modules/auth/session";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { PageHeader } from "@/components/ui/PageHeader";
import { buttonVariants } from "@/components/ui/Button";
import { formatStatusLabel, getLeadStatusMeta, getUrgencyMeta } from "@/lib/status";
import { formatDate, formatUGX } from "@/lib/utils";
import { OpportunityRespondButtons } from "./OpportunityRespondButtons";

export default async function MerchantOpportunityDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  await requireRole(["merchant", "admin", "owner"]);
  const supabase = await createClient();

  const { data: lead } = await supabase
    .from("leads")
    .select(
      "id, status, lead_fee_ugx, contact_unlocked, matches(score, match_reasons), purchase_requests(title, description, request_type, budget_min_ugx, budget_max_ugx, quantity, quantity_unit, deadline_date, urgency, consent_to_share_contact, contact_name)"
    )
    .eq("id", id)
    .single();

  if (!lead) notFound();

  const rawReq = Array.isArray(lead.purchase_requests)
    ? lead.purchase_requests[0]
    : lead.purchase_requests;
  const req = rawReq as {
    title: string;
    description: string;
    request_type: string;
    budget_min_ugx: number | null;
    budget_max_ugx: number | null;
    quantity: number | null;
    quantity_unit: string | null;
    deadline_date: string | null;
    urgency: string;
    contact_name: string;
  } | null;

  const rawMatch = Array.isArray(lead.matches) ? lead.matches[0] : lead.matches;
  const match = rawMatch as { score?: number; match_reasons?: string[] } | null;
  const leadMeta = getLeadStatusMeta(lead.status);
  const urgMeta = getUrgencyMeta(req?.urgency);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        backHref="/app/business/opportunities"
        backLabel="Back to Incoming Requests"
        title={req?.title ?? "Customer Request"}
        description={`Match Score: ${match?.score ?? "—"} · Lead Fee: ${formatUGX(lead.lead_fee_ugx)}`}
        badge={
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge tone="neutral">{formatStatusLabel(req?.request_type)}</Badge>
            <Badge tone={urgMeta.tone}>{urgMeta.label}</Badge>
            <Badge tone={leadMeta.tone}>{leadMeta.label}</Badge>
          </div>
        }
      />

      <Card>
        <CardHeader>
          <CardTitle>Request Brief</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <p className="text-sm leading-relaxed text-[var(--text-secondary)]">{req?.description}</p>
          <div className="grid gap-4 rounded-xl bg-[var(--bg-subtle)]/65 p-4 text-xs sm:grid-cols-3">
            <div>
              <span className="text-[var(--text-muted)]">Budget Range</span>
              <p className="mt-1 text-sm font-semibold tabular-nums text-[var(--text-primary)]">
                {formatUGX(req?.budget_min_ugx)} – {formatUGX(req?.budget_max_ugx)}
              </p>
            </div>
            <div>
              <span className="text-[var(--text-muted)]">Quantity</span>
              <p className="mt-1 text-sm font-semibold text-[var(--text-primary)]">
                {req?.quantity ? `${req.quantity} ${req.quantity_unit ?? ""}` : "Not specified"}
              </p>
            </div>
            <div>
              <span className="text-[var(--text-muted)]">Deadline</span>
              <p className="mt-1 text-sm font-semibold text-[var(--text-primary)]">
                {req?.deadline_date ? formatDate(req.deadline_date) : "Flexible"}
              </p>
            </div>
          </div>

          {match?.match_reasons?.length ? (
            <div className="space-y-2">
              <p className="text-xs font-medium text-[var(--text-muted)]">Why you were matched</p>
              <div className="flex flex-wrap gap-1.5">
                {match.match_reasons.map((r) => (
                  <Badge key={r} tone="info">
                    {r}
                  </Badge>
                ))}
              </div>
            </div>
          ) : null}

          <div className="border-t border-[var(--border-subtle)] pt-4">
            {lead.status === "new" ? (
              <OpportunityRespondButtons leadId={lead.id} leadFeeUgx={lead.lead_fee_ugx} />
            ) : (
              <div className="flex flex-wrap gap-3">
                <Link
                  href={`/app/business/quotations/new?leadId=${lead.id}`}
                  className={buttonVariants({ variant: "primary", size: "lg" })}
                >
                  Send Price Quote
                </Link>
                <Link
                  href={`/app/business/leads/${lead.id}`}
                  className={buttonVariants({ variant: "outline", size: "lg" })}
                >
                  Open in Sales Pipeline
                </Link>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
