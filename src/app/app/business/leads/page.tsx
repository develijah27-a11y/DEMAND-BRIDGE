import Link from "next/link";
import { requireRole } from "@/modules/auth/session";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { formatDate } from "@/lib/utils";

export default async function MerchantLeadsPage() {
  const auth = await requireRole(["merchant", "admin", "owner"]);
  const supabase = await createClient();

  const { data: biz } = await supabase
    .from("businesses")
    .select("id")
    .eq("owner_profile_id", auth.userId)
    .maybeSingle();

  const { data: leads } = biz
    ? await supabase
        .from("leads")
        .select("id, status, created_at, purchase_requests(title, urgency)")
        .eq("business_id", biz.id)
        .order("created_at", { ascending: false })
    : { data: [] };

  const list = leads ?? [];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <h1 className="text-2xl font-semibold text-[var(--text-primary)]">Lead Pipeline</h1>
      {list.length === 0 ? (
        <EmptyState
          title="No leads in pipeline"
          description="Accepted opportunities move here so you can quote, contact, and track won/lost outcomes."
        />
      ) : (
        <div className="space-y-3">
          {list.map((l) => {
            const req = l.purchase_requests as { title?: string; urgency?: string } | null;
            return (
              <Link key={l.id} href={`/app/business/leads/${l.id}`} className="block">
                <Card className="hover:border-emerald-700/40">
                  <CardContent className="flex items-center justify-between p-4">
                    <div>
                      <p className="text-sm font-semibold text-[var(--text-primary)]">
                        {req?.title ?? "Lead"}
                      </p>
                      <p className="text-xs text-[var(--text-muted)]">
                        Created {formatDate(l.created_at)} · Urgency: {req?.urgency ?? "normal"}
                      </p>
                    </div>
                    <Badge tone={l.status === "won" ? "success" : l.status === "lost" ? "danger" : "neutral"}>
                      {l.status}
                    </Badge>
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
