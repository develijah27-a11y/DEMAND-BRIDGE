import { notFound } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent } from "@/components/ui/Card";
import type { Business } from "@/types/database";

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
    .select("*")
    .eq("slug", slug)
    .eq("status", "active")
    .is("deleted_at", null)
    .single<Business>();

  if (!biz) notFound();

  return (
    <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8">
      <Card>
        <CardContent className="p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-2xl font-semibold text-[var(--text-primary)]">{biz.name}</h1>
            <Badge tone={biz.verification_status === "verified" ? "success" : "neutral"}>
              {biz.verification_status === "verified" ? "Verified Business" : "Pending Verification"}
            </Badge>
          </div>
          {biz.description ? (
            <p className="mt-4 text-sm leading-relaxed text-[var(--text-secondary)]">
              {biz.description}
            </p>
          ) : null}
          {biz.physical_address ? (
            <p className="mt-4 text-xs text-[var(--text-muted)]">
              Address: {biz.physical_address}
            </p>
          ) : null}
          <div className="mt-6">
            <Link
              href="/app/customer/requests/new"
              className="inline-flex h-10 items-center rounded-md bg-[#14532D] px-5 text-sm font-medium text-white dark:bg-emerald-600"
            >
              Submit a Request to Get Offers
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
