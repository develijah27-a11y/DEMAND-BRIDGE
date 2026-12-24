import Link from "next/link";
import { requireRole } from "@/modules/auth/session";
import { createClient } from "@/lib/supabase/server";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { buttonVariants } from "@/components/ui/Button";
import { VerificationForm } from "./VerificationForm";
import type { Business } from "@/types/database";

export default async function MerchantVerificationPage({
  searchParams,
}: {
  searchParams: Promise<{ registered?: string }>;
}) {
  const auth = await requireRole(["merchant", "admin", "owner"]);
  const sp = await searchParams;
  const supabase = await createClient();

  const { data: business } = await supabase
    .from("businesses")
    .select("*")
    .eq("owner_profile_id", auth.userId)
    .is("deleted_at", null)
    .maybeSingle<
      Business & { verification_documents?: unknown; verification_notes?: string | null }
    >();

  if (!business) {
    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <PageHeader title="Business Verification" />
        <EmptyState
          title="Register your business profile first"
          description="Complete your business details before uploading your verification documents."
          action={
            <Link href="/app/business/profile" className={buttonVariants({ variant: "primary" })}>
              Go to Business Profile
            </Link>
          }
        />
      </div>
    );
  }

  const existingDocs = Array.isArray(business.verification_documents)
    ? (business.verification_documents as Array<{
        storage_path: string;
        file_name: string;
        mime_type: string;
      }>)
    : [];

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        title="Business Verification"
        description="Submit your business documents so DemandBridge can verify your account and send you matching customer requests."
      />

      <VerificationForm
        businessName={business.name}
        verificationStatus={business.verification_status}
        verificationNotes={business.verification_notes ?? null}
        existingDocs={existingDocs}
        justRegistered={sp.registered === "1"}
      />
    </div>
  );
}
