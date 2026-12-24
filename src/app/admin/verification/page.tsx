import Link from "next/link";
import { requireRole } from "@/modules/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { Card, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { ActionForm, ActionSubmitButton } from "@/components/ui/ActionForm";
import { Input } from "@/components/ui/Input";
import { getVerificationStatusMeta } from "@/lib/status";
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
      <PageHeader
        title="Merchant Verification Queue"
        description="Review business credentials and approve eligible suppliers to receive customer requests."
        badge={list.length > 0 ? <Badge tone="warning">{list.length} awaiting review</Badge> : undefined}
      />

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
            const verifMeta = getVerificationStatusMeta(biz.verification_status);
            return (
              <Card key={biz.id}>
                <CardContent className="space-y-4 p-5">
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/admin/businesses/${biz.id}`}
                          className="text-base font-semibold text-[var(--text-primary)] hover:text-[#DC2626] dark:hover:text-[#F87171]"
                        >
                          {biz.name}
                        </Link>
                        <Badge tone={verifMeta.tone}>{verifMeta.label}</Badge>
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

                    <ActionForm
                      action={async () => {
                        "use server";
                        return verifyBusinessAction({ businessId: biz.id, decision: "verified" });
                      }}
                      successTitle="Merchant verified & activated"
                      successDescription={`${biz.name} can now receive matched customer requests.`}
                    >
                      <ActionSubmitButton size="sm">Approve &amp; Activate</ActionSubmitButton>
                    </ActionForm>
                  </div>

                  <ActionForm
                    action={async (formData: FormData) => {
                      "use server";
                      return verifyBusinessAction({
                        businessId: biz.id,
                        decision: "rejected",
                        notes: String(formData.get("notes") || "Incomplete verification details"),
                      });
                    }}
                    successTitle="Verification rejected"
                    successDescription="The merchant has been notified with your review note."
                    confirmTitle={`Reject ${biz.name}?`}
                    confirmMessage="The merchant will be notified that their verification requires changes before they can receive matched requests."
                    confirmLabel="Reject Verification"
                    confirmVariant="danger"
                    className="flex flex-col gap-2 border-t border-[var(--border-subtle)] pt-3 sm:flex-row"
                  >
                    <Input
                      name="notes"
                      placeholder="Rejection reason (if rejecting)..."
                      className="h-9 flex-1 text-xs"
                    />
                    <ActionSubmitButton variant="outline" size="sm">
                      Reject with Note
                    </ActionSubmitButton>
                  </ActionForm>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
