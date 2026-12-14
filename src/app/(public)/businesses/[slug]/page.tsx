import { notFound } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent } from "@/components/ui/Card";

export default async function BusinessPublicDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  if (!isSupabaseConfigured()) notFound();

  const supabase = await createClient();
  const { data: biz } = await supabase
    .from("businesses")
    .select(
      "*, business_categories(categories(name)), business_service_areas(locations(name)), business_capabilities(title, capability_type)"
    )
    .eq("slug", slug)
    .eq("status", "active")
    .is("deleted_at", null)
    .single();

  if (!biz) notFound();

  const catNames = ((biz.business_categories as Array<{ categories: { name: string } | null }>) ?? [])
    .map((c) => c.categories?.name)
    .filter(Boolean);
  const locNames = ((biz.business_service_areas as Array<{ locations: { name: string } | null }>) ?? [])
    .map((a) => a.locations?.name)
    .filter(Boolean);
  const capabilities = (biz.business_capabilities as Array<{ title: string; capability_type: string }>) ?? [];

  return (
    <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8">
      <Card>
        <CardContent className="space-y-5 p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-2xl font-semibold text-[var(--text-primary)]">{biz.name}</h1>
            <Badge tone={biz.verification_status === "verified" ? "success" : "neutral"}>
              {biz.verification_status === "verified" ? "Verified Business" : "Pending Verification"}
            </Badge>
          </div>
          {biz.description ? (
            <p className="text-sm leading-relaxed text-[var(--text-secondary)]">{biz.description}</p>
          ) : null}

          {catNames.length > 0 ? (
            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Categories
              </h2>
              <div className="mt-2 flex flex-wrap gap-2">
                {catNames.map((n) => (
                  <Badge key={n}>{n}</Badge>
                ))}
              </div>
            </div>
          ) : null}

          {capabilities.length > 0 ? (
            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Products &amp; Services
              </h2>
              <ul className="mt-2 list-inside list-disc space-y-1 text-sm text-[var(--text-secondary)]">
                {capabilities.map((cap, idx) => (
                  <li key={idx}>{cap.title} ({cap.capability_type})</li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="text-xs text-[var(--text-muted)]">
            <p>
              <strong>Service Areas:</strong>{" "}
              {biz.covers_all_uganda ? "All Uganda" : locNames.join(", ") || "Not specified"}
            </p>
            {biz.physical_address ? <p className="mt-1"><strong>Address:</strong> {biz.physical_address}</p> : null}
          </div>

          <div className="pt-2">
            <Link
              href="/app/customer/requests/new"
              className="inline-flex h-10 items-center rounded-lg bg-[#356AE6] px-5 text-sm font-medium text-white hover:bg-[#2656C9] dark:bg-[#4B7FF0]"
            >
              Submit a Request to Get Offers
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
