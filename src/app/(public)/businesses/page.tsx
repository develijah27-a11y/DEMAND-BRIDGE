import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import { getPublicCategories } from "@/modules/categories/queries";
import { getActiveLocations } from "@/modules/locations/queries";
import { Card, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";

export default async function BusinessesPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; location?: string; q?: string }>;
}) {
  const { category, location, q } = await searchParams;
  const [categories, locations] = await Promise.all([
    getPublicCategories(),
    getActiveLocations(),
  ]);

  interface DirectoryBusiness {
    id: string;
    name: string;
    slug: string;
    description: string | null;
    physical_address: string | null;
    covers_all_uganda: boolean;
    business_categories: Array<{ category_id: string; categories: { name: string; slug: string } | null }>;
    business_service_areas: Array<{ location_id: string; locations: { name: string; slug: string } | null }>;
  }

  let businesses: DirectoryBusiness[] = [];

  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    const { data } = await supabase
      .from("businesses")
      .select(
        "id, name, slug, description, physical_address, covers_all_uganda, business_categories(category_id, categories(name, slug)), business_service_areas(location_id, locations(name, slug))"
      )
      .eq("status", "active")
      .eq("verification_status", "verified")
      .is("deleted_at", null)
      .order("created_at", { ascending: false })
      .limit(50);

    businesses = ((data as unknown as DirectoryBusiness[]) ?? []).filter((biz) => {
      if (q && !`${biz.name} ${biz.description ?? ""}`.toLowerCase().includes(q.toLowerCase())) {
        return false;
      }
      if (category) {
        const hasCat = biz.business_categories?.some((c) => c.categories?.slug === category);
        if (!hasCat) return false;
      }
      if (location && !biz.covers_all_uganda) {
        const hasLoc = biz.business_service_areas?.some((a) => a.locations?.slug === location);
        if (!hasLoc) return false;
      }
      return true;
    });
  }

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-14 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-[var(--text-primary)]">
            Verified Businesses
          </h1>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            Want multiple competitive offers? Submit one request and DemandBridge will match you
            automatically.
          </p>
        </div>
        <Link
          href="/app/customer/requests/new"
          className="inline-flex h-10 items-center rounded-lg bg-[#DC2626] px-4 text-sm font-medium text-white hover:bg-[#B91C1C] dark:bg-[#EF4444]"
        >
          Submit a Request
        </Link>
      </div>

      {/* Filters */}
      <form method="get" className="grid gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:grid-cols-4">
        <input
          name="q"
          defaultValue={q ?? ""}
          placeholder="Search business or capability..."
          className="h-10 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm"
        />
        <select
          name="category"
          defaultValue={category ?? ""}
          className="h-10 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm"
        >
          <option value="">All Categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.slug}>{c.name}</option>
          ))}
        </select>
        <select
          name="location"
          defaultValue={location ?? ""}
          className="h-10 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm"
        >
          <option value="">All Uganda Districts</option>
          {locations.map((l) => (
            <option key={l.id} value={l.slug}>{l.name}</option>
          ))}
        </select>
        <button
          type="submit"
          className="h-10 rounded-lg bg-[#DC2626] px-4 text-sm font-medium text-white hover:bg-[#B91C1C] dark:bg-[#EF4444]"
        >
          Filter Directory
        </button>
      </form>

      {businesses.length === 0 ? (
        <EmptyState
          title="No verified businesses match this filter yet"
          description="You can still submit a request—DemandBridge will notify you and our sourcing team as verified businesses in your category and district join."
          action={
            <div className="flex flex-wrap justify-center gap-3">
              <Link
                href="/app/customer/requests/new"
                className="rounded-lg bg-[#DC2626] px-4 py-2 text-sm font-medium text-white hover:bg-[#B91C1C] dark:bg-[#EF4444]"
              >
                Submit a Request
              </Link>
              <Link
                href="/register?role=merchant"
                className="rounded-md border border-[var(--border-subtle)] px-4 py-2 text-sm font-medium text-[var(--text-primary)]"
              >
                Register Your Business
              </Link>
            </div>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {businesses.map((biz) => {
            const catNames = (biz.business_categories ?? [])
              .map((c) => c.categories?.name)
              .filter(Boolean);
            const locNames = (biz.business_service_areas ?? [])
              .map((a) => a.locations?.name)
              .filter(Boolean);

            return (
              <Link key={biz.id} href={`/businesses/${biz.slug}`}>
                <Card className="h-full transition-colors hover:border-[#DC2626]/50">
                  <CardContent className="space-y-3 p-5">
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="text-base font-semibold text-[var(--text-primary)]">{biz.name}</h2>
                      <Badge tone="success">Verified</Badge>
                    </div>
                    {biz.description ? (
                      <p className="line-clamp-3 text-sm text-[var(--text-secondary)]">
                        {biz.description}
                      </p>
                    ) : null}
                    {catNames.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {catNames.slice(0, 3).map((name) => (
                          <Badge key={name}>{name}</Badge>
                        ))}
                      </div>
                    ) : null}
                    <p className="text-xs text-[var(--text-muted)]">
                      {biz.covers_all_uganda
                        ? "Coverage: All Uganda"
                        : locNames.length > 0
                          ? `Serves: ${locNames.slice(0, 3).join(", ")}`
                          : "Service areas pending"}
                    </p>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
