import { requireRole } from "@/modules/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getActiveLocations } from "@/modules/locations/queries";
import { PageHeader } from "@/components/ui/PageHeader";
import { BusinessProfileForm } from "./BusinessProfileForm";
import type { Business } from "@/types/database";

export default async function MerchantProfilePage() {
  const auth = await requireRole(["merchant", "admin", "owner"]);
  const supabase = await createClient();

  const [{ data: business }, locations] = await Promise.all([
    supabase
      .from("businesses")
      .select("*")
      .eq("owner_profile_id", auth.userId)
      .is("deleted_at", null)
      .maybeSingle<Business>(),
    getActiveLocations(),
  ]);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        title="Business Profile"
        description="Keep your contact details, headquarters district, and business description accurate for buyers."
      />
      <BusinessProfileForm business={business} locations={locations} />
    </div>
  );
}
