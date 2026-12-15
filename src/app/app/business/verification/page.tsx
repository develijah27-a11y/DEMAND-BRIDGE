import Link from "next/link";
import { requireRole } from "@/modules/auth/session";
import { createClient } from "@/lib/supabase/server";
import { EmptyState } from "@/components/ui/EmptyState";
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
        <h1 className="text-2xl font-semibold text-[var(--text-primary)]">
          Business Verification
        </h1>
        <EmptyState
          title="Register your business profile first"
          description="Complete your business details before uploading your verification documents."
          action={
            <Link
              href="/app/business/profile"
              className="inline-flex h-10 items-center justify-center rounded-lg bg-[#356AE6] px-4 text-sm font-medium text-white hover:bg-[#2656C9]"
            >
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
      <div>
        <h1 className="text-2xl font-semibold text-[var(--text-primary)]">
          Business Verification
        </h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Submit your business documents so DemandBridge can verify your account and send you matching customer orders.
        </p>
      </div>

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
