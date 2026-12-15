import { notFound } from "next/navigation";
import Link from "next/link";
import { Star } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/env";
import { getBusinessTrustStats } from "@/modules/reviews/queries";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent } from "@/components/ui/Card";
import { formatDate, formatUGX } from "@/lib/utils";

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
      "*, business_categories(categories(name)), business_service_areas(locations(name)), business_capabilities(*)"
    )
    .eq("slug", slug)
    .eq("status", "active")
    .is("deleted_at", null)
    .single();

  if (!biz) notFound();

  const admin = createAdminClient();
  const [trustMap, { data: reviews }] = await Promise.all([
    getBusinessTrustStats([biz.id]),
    admin
      .from("reviews")
      .select("id, rating, comment, created_at, profiles(full_name)")
      .eq("business_id", biz.id)
      .eq("is_published", true)
      .order("created_at", { ascending: false })
      .limit(10),
  ]);

  const trust = trustMap[biz.id];
  const catNames = ((biz.business_categories as Array<{ categories: { name: string } | null }>) ?? [])
    .map((c) => c.categories?.name)
    .filter(Boolean);
  const locNames = ((biz.business_service_areas as Array<{ locations: { name: string } | null }>) ?? [])
    .map((a) => a.locations?.name)
    .filter(Boolean);
  const capabilities = (biz.business_capabilities as Array<{
    title: string;
    capability_type: string;
    description?: string | null;
    is_available?: boolean;
    indicative_price_ugx?: number | null;
    photo_storage_path?: string | null;
  }>) ?? [];

  const capPhotoPaths = capabilities
    .map((c) => c.photo_storage_path)
    .filter((p): p is string => Boolean(p));
  const capPhotoUrlMap: Record<string, string> = {};
  if (capPhotoPaths.length > 0) {
    const { data: signed } = await admin.storage
      .from("demandbridge-uploads")
      .createSignedUrls(capPhotoPaths, 3600);
    (signed ?? []).forEach((s, i) => {
      if (s.signedUrl && capPhotoPaths[i]) {
        capPhotoUrlMap[capPhotoPaths[i]] = s.signedUrl;
      }
    });
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-14 sm:px-6 lg:px-8">
      <Card>
        <CardContent className="space-y-5 p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-2xl font-semibold text-[var(--text-primary)]">{biz.name}</h1>
            <div className="flex flex-wrap items-center gap-2">
              {trust && trust.reviewCount > 0 && trust.avgRating !== null ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/12 px-3 py-1 text-xs font-semibold text-amber-700 dark:bg-amber-500/20 dark:text-amber-300">
                  <Star className="h-3.5 w-3.5 fill-current" />
                  {trust.avgRating} ({trust.reviewCount} verified review{trust.reviewCount === 1 ? "" : "s"})
                </span>
              ) : null}
              {trust && trust.confirmedSales > 0 ? (
                <Badge tone="neutral">
                  {trust.confirmedSales} confirmed sale{trust.confirmedSales === 1 ? "" : "s"}
                </Badge>
              ) : null}
              <Badge tone={biz.verification_status === "verified" ? "success" : "neutral"}>
                {biz.verification_status === "verified" ? "Verified Business" : "Pending Verification"}
              </Badge>
            </div>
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
                Catalogue Showcase (Products &amp; Services)
              </h2>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {capabilities.map((cap, idx) => {
                  const photoUrl = cap.photo_storage_path
                    ? capPhotoUrlMap[cap.photo_storage_path]
                    : null;
                  return (
                    <div
                      key={idx}
                      className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/30"
                    >
                      {photoUrl ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={photoUrl}
                          alt={cap.title}
                          className="h-36 w-full object-cover"
                        />
                      ) : null}
                      <div className="p-3.5 text-sm">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold text-[var(--text-primary)]">{cap.title}</span>
                          <Badge tone={cap.is_available === false ? "neutral" : "success"}>
                            {cap.is_available === false ? "Unavailable" : "Available"}
                          </Badge>
                        </div>
                        {cap.description ? (
                          <p className="mt-1 text-xs text-[var(--text-secondary)]">{cap.description}</p>
                        ) : null}
                        {cap.indicative_price_ugx ? (
                          <p className="mt-1.5 text-xs font-semibold text-[#DC2626] dark:text-[#EF4444]">
                            Indicative price: {formatUGX(cap.indicative_price_ugx)}
                          </p>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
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
              className="inline-flex h-10 items-center rounded-lg bg-[#DC2626] px-5 text-sm font-medium text-white hover:bg-[#B91C1C] dark:bg-[#EF4444]"
            >
              Submit a Request to Get Offers
            </Link>
          </div>
        </CardContent>
      </Card>

      {(reviews ?? []).length > 0 ? (
        <Card>
          <CardContent className="space-y-4 p-6 sm:p-8">
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">
              Verified Customer Reviews ({trust?.reviewCount ?? reviews?.length})
            </h2>
            <div className="space-y-3">
              {(reviews ?? []).map((r) => {
                const prof = (Array.isArray(r.profiles) ? r.profiles[0] : r.profiles) as {
                  full_name?: string | null;
                } | null;
                const firstName = prof?.full_name?.trim().split(/\s+/)[0] || "Verified Buyer";
                return (
                  <div
                    key={r.id}
                    className="rounded-lg border border-[var(--border-subtle)] p-4 text-sm"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[var(--text-primary)]">{firstName}</span>
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600 dark:text-amber-400">
                        <Star className="h-3.5 w-3.5 fill-current" /> {r.rating} / 5
                      </span>
                    </div>
                    {r.comment ? (
                      <p className="mt-1.5 text-[var(--text-secondary)]">{r.comment}</p>
                    ) : null}
                    <p className="mt-1 text-xs text-[var(--text-muted)]">{formatDate(r.created_at)}</p>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
