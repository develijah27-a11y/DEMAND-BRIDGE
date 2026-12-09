import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/modules/auth/session";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { updateLeadStatusAction } from "@/modules/leads/actions";
import { formatDate } from "@/lib/utils";
import type { LostReasonCode } from "@/types/database";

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
      .select("*, purchase_requests(title, description, contact_name, contact_phone, contact_email, consent_to_share_contact)")
      .eq("id", id)
      .single(),
    supabase
      .from("lead_events")
      .select("*")
      .eq("lead_id", id)
      .order("created_at", { ascending: false }),
  ]);

  if (!lead) notFound();

  const req = lead.purchase_requests as {
    title: string;
    description: string;
    contact_name: string;
    contact_phone: string | null;
    contact_email: string | null;
    consent_to_share_contact: boolean;
  } | null;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>{req?.title}</CardTitle>
            <p className="mt-1 text-xs text-[var(--text-muted)]">Lead ID: {lead.id}</p>
          </div>
          <Badge>{lead.status}</Badge>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-[var(--text-secondary)]">{req?.description}</p>

          <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4 text-xs">
            <p className="font-semibold text-[var(--text-primary)]">Customer Contact Access</p>
            {lead.contact_unlocked && req?.consent_to_share_contact ? (
              <div className="mt-1 space-y-1 text-[var(--text-secondary)]">
                <p>Name: {req.contact_name}</p>
                <p>Phone: {req.contact_phone || "—"}</p>
                <p>Email: {req.contact_email || "—"}</p>
              </div>
            ) : (
              <p className="mt-1 text-[var(--text-muted)]">
                Contact details remain masked until the customer selects your offer or grants direct contact access.
              </p>
            )}
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              href={`/app/business/quotations/new?leadId=${lead.id}`}
              className="rounded-md bg-[#14532D] px-4 py-2 text-sm font-medium text-white dark:bg-emerald-600"
            >
              Build Quotation
            </Link>
            <form
              action={async () => {
                "use server";
                await updateLeadStatusAction({ leadId: lead.id, toStatus: "won" });
              }}
            >
              <button
                type="submit"
                className="rounded-md border border-emerald-700 px-4 py-2 text-sm font-medium text-emerald-800 dark:text-emerald-300"
              >
                Mark Won
              </button>
            </form>
          </div>

          {/* Structured Mark Lost Form */}
          <form
            action={async (formData: FormData) => {
              "use server";
              const reason = formData.get("lost_reason") as LostReasonCode;
              const notes = String(formData.get("lost_notes") || "");
              await updateLeadStatusAction({
                leadId: lead.id,
                toStatus: "lost",
                lostReason: reason,
                lostNotes: notes,
              });
            }}
            className="mt-4 flex flex-col gap-2 rounded-md border border-[var(--border-subtle)] p-4 sm:flex-row sm:items-center"
          >
            <select
              name="lost_reason"
              required
              className="h-9 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-xs"
            >
              <option value="price_too_high">Price too high</option>
              <option value="out_of_stock">Out of stock</option>
              <option value="location_mismatch">Location mismatch</option>
              <option value="customer_unresponsive">Customer unresponsive</option>
              <option value="competitor_chosen">Competitor chosen</option>
              <option value="timeline_mismatch">Timeline mismatch</option>
              <option value="other">Other</option>
            </select>
            <input
              name="lost_notes"
              placeholder="Optional notes..."
              className="h-9 flex-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs"
            />
            <button
              type="submit"
              className="h-9 rounded-md border border-red-300 px-3 text-xs font-medium text-red-700 dark:border-red-800 dark:text-red-300"
            >
              Mark Lost
            </button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Pipeline History</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2 text-xs">
            {(events ?? []).map((ev) => (
              <div key={ev.id} className="flex justify-between border-b border-[var(--border-subtle)] py-2">
                <span>
                  {ev.from_status ? `${ev.from_status} → ` : ""}
                  <strong>{ev.to_status}</strong>
                  {ev.note ? ` — ${ev.note}` : ""}
                </span>
                <span className="text-[var(--text-muted)]">{formatDate(ev.created_at)}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
