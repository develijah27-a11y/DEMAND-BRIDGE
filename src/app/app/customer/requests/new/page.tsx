import { getPublicCategories } from "@/modules/categories/queries";
import { getActiveLocations } from "@/modules/locations/queries";
import { getOptionalAuth } from "@/modules/auth/session";
import { PageHeader } from "@/components/ui/PageHeader";
import { RequestWizard } from "./RequestWizard";

export default async function NewCustomerRequestPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string }>;
}) {
  const [{ category }, categories, locations, auth] = await Promise.all([
    searchParams,
    getPublicCategories(),
    getActiveLocations(),
    getOptionalAuth(),
  ]);

  const initialCategory = category
    ? categories.find((c) => c.slug === category)?.id
    : undefined;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        backHref="/app/customer/requests"
        backLabel="Back to My Requests"
        title="Tell us what you need"
        description="Provide clear specifications so matched Ugandan businesses can send accurate, comparable quotations."
      />

      <RequestWizard
        categories={categories}
        locations={locations}
        isAuthenticated={Boolean(auth)}
        initialCategoryId={initialCategory}
        defaultName={auth?.profile.full_name}
        defaultEmail={auth?.email}
        defaultPhone={auth?.profile.phone}
      />
    </div>
  );
}
