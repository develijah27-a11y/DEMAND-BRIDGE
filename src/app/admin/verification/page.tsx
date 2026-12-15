import Link from "next/link";
import { requireRole } from "@/modules/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { Card, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { verifyBusinessAction } from "@/modules/admin/actions";

export default async function AdminVerificationPage() {
  await requireRole(["admin", "owner"]);
  const admin = createAdminClient();

  const { data: pending } = await admin
    .from("businesses")
    .select("*")
    .in("verification_status", ["pending_review", "unverified"])
    .order("created_at", { ascending: true });

  const list = pending ?? [];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
          Merchant Verification Queue
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Review business credentials and approve eligible suppliers to receive customer opportunities.
        </p>
      </div>

      {list.length === 0 ? (
        <EmptyState
          title="No businesses awaiting verification"
          description="New merchant registrations will appear here for review."
        />
      ) : (
        <div className="space-y-4">
          {list.map((biz) => {
            const docCount = Array.isArray(biz.verification_documents)
              ? biz.verification_documents.length
              : 0;
            return (
              <Card key={biz.id}>
                <CardContent className="space-y-4 p-5">
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/admin/businesses/${biz.id}`}
                          className="text-base font-semibold text-[var(--text-primary)] hover:text-[#DC2626]"
                        >
                          {biz.name}
                        </Link>
                        <Badge tone="warning">{biz.verification_status.replace(/_/g, " ")}</Badge>
                        <Badge tone="info">{docCount} doc(s)</Badge>
                      </div>
                      <p className="mt-1 text-xs text-[var(--text-secondary)]">
                        {biz.business_email} · {biz.primary_phone} · {biz.physical_address}
                      </p>
                      {(biz.registration_number || biz.tin_number) ? (
                        <p className="mt-1 text-xs text-[var(--text-muted)]">
                          Reg: {biz.registration_number || "—"} · TIN: {biz.tin_number || "—"}
                        </p>
                      ) : null}
                    </div>

                    <form
                      action={async () => {
                        "use server";
                        await verifyBusinessAction({ businessId: biz.id, decision: "verified" });
                      }}
                    >
                      <button
                        type="submit"
                        className="whitespace-nowrap rounded-lg bg-[#DC2626] px-4 py-2 text-xs font-medium text-white hover:bg-[#B91C1C] dark:bg-[#EF4444]"
                      >
                        Approve &amp; Activate
                      </button>
                    </form>
                  </div>

                  <form
                    action={async (formData: FormData) => {
                      "use server";
                      await verifyBusinessAction({
                        businessId: biz.id,
                        decision: "rejected",
                        notes: String(formData.get("notes") || "Incomplete verification details"),
                      });
                    }}
                    className="flex flex-col gap-2 border-t border-[var(--border-subtle)] pt-3 sm:flex-row"
                  >
                    <input
                      name="notes"
                      placeholder="Rejection reason (if rejecting)..."
                      className="h-9 flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs"
                    />
                    <button
                      type="submit"
                      className="h-9 whitespace-nowrap rounded-lg border border-red-300 px-3 text-xs font-medium text-red-700 hover:bg-red-50 dark:border-red-800 dark:text-red-300 dark:hover:bg-red-950/30"
                    >
                      Reject with Note
                    </button>
                  </form>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
