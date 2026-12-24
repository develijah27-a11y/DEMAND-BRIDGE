import { requireRole } from "@/modules/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { Card, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { ActionForm, ActionSubmitButton } from "@/components/ui/ActionForm";
import { Input, Select } from "@/components/ui/Input";
import { formatStatusLabel } from "@/lib/status";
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
      <PageHeader
        title="Complaints & Fraud Reports"
        description="Investigate suspicious activity, resolve user reports, and record moderation decisions."
      />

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
                    <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                      Category: {formatStatusLabel(c.category)} · {formatDate(c.created_at)}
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
                    {formatStatusLabel(c.status)}
                  </Badge>
                </div>
                <p className="text-sm text-[var(--text-secondary)]">{c.description}</p>
                {c.resolution_notes ? (
                  <p className="rounded-lg bg-[var(--bg-subtle)]/60 p-2.5 text-xs text-[var(--text-secondary)]">
                    <strong>Resolution:</strong> {c.resolution_notes}
                  </p>
                ) : null}

                {c.status === "open" || c.status === "under_review" ? (
                  <ActionForm
                    action={async (formData: FormData) => {
                      "use server";
                      return resolveComplaintAction({
                        complaintId: c.id,
                        status: String(formData.get("status")) as "under_review" | "resolved" | "dismissed",
                        resolutionNotes: String(formData.get("resolution_notes") || ""),
                      });
                    }}
                    successTitle="Complaint decision saved"
                    resetOnSuccess
                    className="flex flex-col gap-2 border-t border-[var(--border-subtle)] pt-3 sm:flex-row"
                  >
                    <Select
                      name="status"
                      defaultValue="resolved"
                      className="h-9 sm:w-44 text-xs"
                    >
                      <option value="under_review">Mark Under Review</option>
                      <option value="resolved">Mark Resolved</option>
                      <option value="dismissed">Dismiss</option>
                    </Select>
                    <Input
                      name="resolution_notes"
                      placeholder="Resolution notes..."
                      className="h-9 flex-1 text-xs"
                    />
                    <ActionSubmitButton size="sm">Save Decision</ActionSubmitButton>
                  </ActionForm>
                ) : null}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
