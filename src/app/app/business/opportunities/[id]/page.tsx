import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/modules/auth/session";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { formatDate, formatUGX } from "@/lib/utils";
import { respondToLeadAction } from "@/modules/leads/actions";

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

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Card>
        <CardHeader className="flex flex-row items-start justify-between">
          <div>
            <Badge>{req?.request_type?.toUpperCase()}</Badge>
            <CardTitle className="mt-2 text-xl">{req?.title}</CardTitle>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Match Score: {match?.score ?? "—"} · Lead Fee: {formatUGX(lead.lead_fee_ugx)}
            </p>
          </div>
          <Badge tone={lead.status === "new" ? "gold" : "success"}>{lead.status}</Badge>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-[var(--text-secondary)]">{req?.description}</p>
          <div className="grid gap-3 rounded-md bg-[var(--bg-subtle)] p-4 text-xs sm:grid-cols-3">
            <div>
              <span className="text-[var(--text-muted)]">Budget Range:</span>
              <p className="font-medium text-[var(--text-primary)]">
                {formatUGX(req?.budget_min_ugx)} – {formatUGX(req?.budget_max_ugx)}
              </p>
            </div>
            <div>
              <span className="text-[var(--text-muted)]">Quantity:</span>
              <p className="font-medium text-[var(--text-primary)]">
                {req?.quantity ? `${req.quantity} ${req.quantity_unit ?? ""}` : "Not specified"}
              </p>
            </div>
            <div>
              <span className="text-[var(--text-muted)]">Deadline / Urgency:</span>
              <p className="font-medium text-[var(--text-primary)]">
                {formatDate(req?.deadline_date)} ({req?.urgency})
              </p>
            </div>
          </div>

          {match?.match_reasons?.length ? (
            <div className="flex flex-wrap gap-2">
              {match.match_reasons.map((r) => (
                <Badge key={r} tone="info">{r}</Badge>
              ))}
            </div>
          ) : null}

          <div className="flex flex-wrap gap-3 pt-2">
            {lead.status === "new" ? (
              <>
                <form
                  action={async () => {
                    "use server";
                    await respondToLeadAction(lead.id, "accept");
                  }}
                >
                  <button
                    type="submit"
                    className="rounded-md bg-[#14532D] px-4 py-2 text-sm font-medium text-white dark:bg-emerald-600"
                  >
                    Accept Opportunity
                  </button>
                </form>
                <form
                  action={async () => {
                    "use server";
                    await respondToLeadAction(lead.id, "decline");
                  }}
                >
                  <button
                    type="submit"
                    className="rounded-md border border-[var(--border-subtle)] px-4 py-2 text-sm font-medium text-[var(--text-secondary)]"
                  >
                    Decline
                  </button>
                </form>
              </>
            ) : (
              <Link
                href={`/app/business/quotations/new?leadId=${lead.id}`}
                className="rounded-md bg-[#14532D] px-4 py-2 text-sm font-medium text-white dark:bg-emerald-600"
              >
                Submit Quotation
              </Link>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
