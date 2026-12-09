import Link from "next/link";
import { requireRole } from "@/modules/auth/session";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";

export default async function CustomerFavouritesPage() {
  const auth = await requireRole(["customer"]);
  const supabase = await createClient();

  const { data } = await supabase
    .from("saved_businesses")
    .select("id, businesses(name, slug, description)")
    .eq("customer_id", auth.userId);

  const list = data ?? [];

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <h1 className="text-2xl font-semibold text-[var(--text-primary)]">Saved Businesses</h1>
      {list.length === 0 ? (
        <EmptyState
          title="No saved businesses"
          description="Save verified businesses you want to work with again."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {list.map((item) => {
            const biz = item.businesses as { name?: string; slug?: string; description?: string } | null;
            return (
              <Link key={item.id} href={`/businesses/${biz?.slug ?? ""}`}>
                <Card className="h-full hover:border-emerald-700/40">
                  <CardContent className="p-5">
                    <h2 className="text-sm font-semibold text-[var(--text-primary)]">{biz?.name}</h2>
                    {biz?.description ? (
                      <p className="mt-1 line-clamp-2 text-xs text-[var(--text-secondary)]">
                        {biz.description}
                      </p>
                    ) : null}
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
