import Link from "next/link";
import { requireRole } from "@/modules/auth/session";
import { createClient } from "@/lib/supabase/server";
import { QuotationBuilder } from "./QuotationBuilder";
import { EmptyState } from "@/components/ui/EmptyState";

export default async function NewQuotationPage({
  searchParams,
}: {
  searchParams: Promise<{ leadId?: string }>;
}) {
  await requireRole(["merchant", "admin", "owner"]);
  const { leadId } = await searchParams;

  if (!leadId) {
    return (
      <div className="mx-auto max-w-3xl">
        <EmptyState
          title="No order selected yet"
          description="First accept a customer order in Customer Orders or Sales Pipeline, then click Send Price Quote."
          action={
            <Link
              href="/app/business/opportunities"
              className="rounded-md bg-[#356AE6] px-4 py-2 text-sm font-medium text-white dark:bg-[#4B7FF0]"
            >
              View Customer Orders
            </Link>
          }
        />
      </div>
    );
  }

  const supabase = await createClient();
  const { data: lead } = await supabase
    .from("leads")
    .select("id, purchase_requests(title, deadline_date, request_type)")
    .eq("id", leadId)
    .single();

  const req = (Array.isArray(lead?.purchase_requests)
    ? lead?.purchase_requests[0]
    : lead?.purchase_requests) as {
    title?: string;
    deadline_date?: string | null;
    request_type?: string | null;
  } | null;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-[var(--text-primary)]">Send Price Quote</h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Enter your prices, delivery time, and terms for the customer to review.
        </p>
      </div>
      <QuotationBuilder
        leadId={leadId}
        defaultTitle={req?.title}
        customerDeadlineDate={req?.deadline_date ?? null}
        requestType={req?.request_type ?? null}
      />
    </div>
  );
}
