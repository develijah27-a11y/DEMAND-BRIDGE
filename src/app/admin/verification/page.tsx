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
      <h1 className="text-2xl font-semibold text-[var(--text-primary)]">
        Merchant Verification Queue
      </h1>

      {list.length === 0 ? (
        <EmptyState
          title="No businesses awaiting verification"
          description="New merchant registrations will appear here for review."
        />
      ) : (
        <div className="space-y-3">
          {list.map((biz) => (
            <Card key={biz.id}>
              <CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-base font-semibold text-[var(--text-primary)]">{biz.name}</h2>
                    <Badge tone="warning">{biz.verification_status}</Badge>
                  </div>
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">
                    {biz.business_email} · {biz.primary_phone} · {biz.physical_address}
                  </p>
                </div>
                <div className="flex gap-2">
                  <form
                    action={async () => {
                      "use server";
                      await verifyBusinessAction({ businessId: biz.id, decision: "verified" });
                    }}
                  >
                    <button
                      type="submit"
                      className="rounded-md bg-[#14532D] px-3 py-1.5 text-xs font-medium text-white dark:bg-emerald-600"
                    >
                      Approve &amp; Activate
                    </button>
                  </form>
                  <form
                    action={async () => {
                      "use server";
                      await verifyBusinessAction({
                        businessId: biz.id,
                        decision: "rejected",
                        notes: "Incomplete verification details",
                      });
                    }}
                  >
                    <button
                      type="submit"
                      className="rounded-md border border-red-300 px-3 py-1.5 text-xs font-medium text-red-700"
                    >
                      Reject
                    </button>
                  </form>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
