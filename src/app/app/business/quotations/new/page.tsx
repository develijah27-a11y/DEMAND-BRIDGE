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
          title="Select a lead first"
          description="Open an accepted lead from your pipeline to create a quotation."
          action={
            <Link
              href="/app/business/leads"
              className="rounded-md bg-[#14532D] px-4 py-2 text-sm font-medium text-white dark:bg-emerald-600"
            >
              Go to Lead Pipeline
            </Link>
          }
        />
      </div>
    );
  }

  const supabase = await createClient();
  const { data: lead } = await supabase
    .from("leads")
    .select("id, purchase_requests(title)")
    .eq("id", leadId)
    .single();

  const req = lead?.purchase_requests as { title?: string } | null;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h1 className="text-2xl font-semibold text-[var(--text-primary)]">New Quotation</h1>
      <QuotationBuilder leadId={leadId} defaultTitle={req?.title} />
    </div>
  );
}
