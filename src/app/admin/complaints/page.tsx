import { requireRole } from "@/modules/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { Card, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { resolveComplaintAction } from "@/modules/admin/actions";
import { formatDate } from "@/lib/utils";

export default async function AdminComplaintsPage() {
  await requireRole(["admin", "owner"]);
  const admin = createAdminClient();
  const { data } = await admin
    .from("complaints")
    .select("*")
    .order("created_at", { ascending: false });

  const list = data ?? [];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
          Complaints &amp; Fraud Reports
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Investigate suspicious activity, resolve user reports, and record moderation decisions.
        </p>
      </div>

      {list.length === 0 ? (
        <EmptyState
          title="No complaints"
          description="Reported issues or suspicious activity appear here."
        />
      ) : (
        <div className="space-y-4">
          {list.map((c) => (
            <Card key={c.id}>
              <CardContent className="space-y-3 p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-[var(--text-primary)]">{c.subject}</p>
                    <p className="text-xs text-[var(--text-muted)]">
                      Category: {c.category} · {formatDate(c.created_at)}
                    </p>
                  </div>
                  <Badge
                    tone={
                      c.status === "resolved"
                        ? "success"
                        : c.status === "open"
                          ? "warning"
                          : "neutral"
                    }
                  >
                    {c.status.replace(/_/g, " ")}
                  </Badge>
                </div>
                <p className="text-sm text-[var(--text-secondary)]">{c.description}</p>
                {c.resolution_notes ? (
                  <p className="text-xs text-[var(--text-muted)]">
                    Resolution: {c.resolution_notes}
                  </p>
                ) : null}

                {c.status === "open" || c.status === "under_review" ? (
                  <form
                    action={async (formData: FormData) => {
                      "use server";
                      await resolveComplaintAction({
                        complaintId: c.id,
                        status: String(formData.get("status")) as "under_review" | "resolved" | "dismissed",
                        resolutionNotes: String(formData.get("resolution_notes") || ""),
                      });
                    }}
                    className="flex flex-col gap-2 border-t border-[var(--border-subtle)] pt-3 sm:flex-row"
                  >
                    <select
                      name="status"
                      defaultValue="resolved"
                      className="h-9 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs"
                    >
                      <option value="under_review">Mark Under Review</option>
                      <option value="resolved">Mark Resolved</option>
                      <option value="dismissed">Dismiss</option>
                    </select>
                    <input
                      name="resolution_notes"
                      placeholder="Resolution notes..."
                      className="h-9 flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs"
                    />
                    <button
                      type="submit"
                      className="h-9 rounded-lg bg-[#DC2626] px-3 text-xs font-medium text-white hover:bg-[#B91C1C]"
                    >
                      Save Decision
                    </button>
                  </form>
                ) : null}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
