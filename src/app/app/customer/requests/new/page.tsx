import { getPublicCategories } from "@/modules/categories/queries";
import { getActiveLocations } from "@/modules/locations/queries";
import { getOptionalAuth } from "@/modules/auth/session";
import { RequestWizard } from "./RequestWizard";

export default async function NewCustomerRequestPage() {
  const [categories, locations, auth] = await Promise.all([
    getPublicCategories(),
    getActiveLocations(),
    getOptionalAuth(),
  ]);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-[var(--text-primary)]">
          Tell us what you need
        </h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Provide clear specifications so matched Ugandan businesses can send accurate quotations.
        </p>
      </div>

      <RequestWizard
        categories={categories}
        locations={locations}
        isAuthenticated={Boolean(auth)}
        defaultName={auth?.profile.full_name}
        defaultEmail={auth?.email}
        defaultPhone={auth?.profile.phone}
      />
    </div>
  );
}
