import Link from "next/link";
import { requireRole } from "@/modules/auth/session";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { buttonVariants } from "@/components/ui/Button";
import { formatDate, formatUGX } from "@/lib/utils";
import { QuotationBuilder } from "./QuotationBuilder";

export default async function NewQuotationPage({
  searchParams,
}: {
  searchParams: Promise<{ leadId?: string }>;
}) {
  await requireRole(["merchant", "admin", "owner"]);
  const { leadId } = await searchParams;

  if (!leadId) {
    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <PageHeader
          backHref="/app/business/quotations"
          backLabel="Back to Price Quotes"
          title="Send Price Quote"
        />
        <EmptyState
          title="No request selected yet"
          description="First accept an incoming request, then click Send Price Quote."
          action={
            <Link href="/app/business/opportunities" className={buttonVariants({ variant: "primary" })}>
              View Incoming Requests
            </Link>
          }
        />
      </div>
    );
  }

  const supabase = await createClient();
  const { data: lead } = await supabase
    .from("leads")
    .select(
      "id, purchase_requests(title, deadline_date, request_type, budget_min_ugx, budget_max_ugx, quantity, quantity_unit)"
    )
    .eq("id", leadId)
    .single();

  const req = (Array.isArray(lead?.purchase_requests)
    ? lead?.purchase_requests[0]
    : lead?.purchase_requests) as {
    title?: string;
    deadline_date?: string | null;
    request_type?: string | null;
    budget_min_ugx?: number | null;
    budget_max_ugx?: number | null;
    quantity?: number | null;
    quantity_unit?: string | null;
  } | null;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        backHref="/app/business/quotations"
        backLabel="Back to Price Quotes"
        title="Send Price Quote"
        description="Enter your itemized prices, delivery time, and fulfillment terms for the customer to review."
      />

      {req ? (
        <Card className="bg-[var(--bg-subtle)]/40">
          <CardContent className="p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Customer Request Brief
            </p>
            <p className="mt-1 text-sm font-semibold text-[var(--text-primary)]">{req.title}</p>
            <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-[var(--text-secondary)]">
              <span>
                Budget:{" "}
                <strong className="tabular-nums text-[var(--text-primary)]">
                  {req.budget_min_ugx ? `${formatUGX(req.budget_min_ugx)} – ` : ""}
                  {formatUGX(req.budget_max_ugx)}
                </strong>
              </span>
              {req.quantity ? (
                <span>
                  Quantity:{" "}
                  <strong className="text-[var(--text-primary)]">
                    {req.quantity} {req.quantity_unit ?? "units"}
                  </strong>
                </span>
              ) : null}
              <span>
                Needed by:{" "}
                <strong className="text-[var(--text-primary)]">
                  {req.deadline_date ? formatDate(req.deadline_date) : "Flexible"}
                </strong>
              </span>
            </div>
          </CardContent>
        </Card>
      ) : null}

      <QuotationBuilder
        leadId={leadId}
        defaultTitle={req?.title}
        customerDeadlineDate={req?.deadline_date ?? null}
        requestType={req?.request_type ?? null}
      />
    </div>
  );
}
