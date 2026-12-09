import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import { Card, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import type { Business } from "@/types/database";

export default async function BusinessesPage() {
  let businesses: Business[] = [];

  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    const { data } = await supabase
      .from("businesses")
      .select("*")
      .eq("status", "active")
      .eq("verification_status", "verified")
      .is("deleted_at", null)
      .order("created_at", { ascending: false })
      .limit(30);
    businesses = (data as Business[]) ?? [];
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-[var(--text-primary)]">
            Verified Businesses
          </h1>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            Need a quote fast? Submit a request and DemandBridge will match you automatically.
          </p>
        </div>
        <Link
          href="/app/customer/requests/new"
          className="inline-flex h-10 items-center rounded-md bg-[#14532D] px-4 text-sm font-medium text-white dark:bg-emerald-600"
        >
          Submit a Request
        </Link>
      </div>

      <div className="mt-8">
        {businesses.length === 0 ? (
          <EmptyState
            title="Verified merchant profiles will appear here"
            description="As Ugandan businesses complete verification, their profiles become discoverable here. You can still submit a request today."
            action={
              <Link
                href="/register?role=merchant"
                className="rounded-md border border-[var(--border-subtle)] px-4 py-2 text-sm font-medium text-[var(--text-primary)]"
              >
                Register Your Business
              </Link>
            }
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {businesses.map((biz) => (
              <Link key={biz.id} href={`/businesses/${biz.slug}`}>
                <Card className="h-full transition-colors hover:border-emerald-700/50">
                  <CardContent className="p-5">
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="text-base font-semibold text-[var(--text-primary)]">
                        {biz.name}
                      </h2>
                      <Badge tone="success">Verified</Badge>
                    </div>
                    {biz.description ? (
                      <p className="mt-2 line-clamp-3 text-sm text-[var(--text-secondary)]">
                        {biz.description}
                      </p>
                    ) : null}
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
