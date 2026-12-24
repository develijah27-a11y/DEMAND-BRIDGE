import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/modules/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { toggleUserActiveAction } from "@/modules/admin/actions";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { ActionForm, ActionSubmitButton } from "@/components/ui/ActionForm";
import {
  formatStatusLabel,
  getBusinessStatusMeta,
  getRequestStatusMeta,
  getVerificationStatusMeta,
} from "@/lib/status";
import { formatDate, formatUGX } from "@/lib/utils";

export default async function AdminUserDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireRole(["admin", "owner"]);
  const { id } = await params;
  const admin = createAdminClient();

  const [{ data: profile }, { data: requests }, { data: businesses }, { data: notifications }] =
    await Promise.all([
      admin.from("profiles").select("*").eq("id", id).maybeSingle(),
      admin
        .from("purchase_requests")
        .select("id, title, status, request_type, budget_max_ugx, created_at")
        .eq("customer_id", id)
        .order("created_at", { ascending: false })
        .limit(20),
      admin
        .from("businesses")
        .select("id, name, status, verification_status, primary_phone, created_at")
        .eq("owner_profile_id", id)
        .is("deleted_at", null),
      admin
        .from("notifications")
        .select("id, title, body, read_at, created_at")
        .eq("user_id", id)
        .order("created_at", { ascending: false })
        .limit(10),
    ]);

  if (!profile) notFound();

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageHeader
        backHref="/admin/customers"
        backLabel="Back to Users & Customers"
        title={profile.full_name || "Unnamed User"}
        description={profile.email}
        badge={
          <div className="flex flex-wrap gap-1.5">
            <Badge tone={profile.role === "merchant" ? "gold" : "neutral"}>
              {formatStatusLabel(profile.role)}
            </Badge>
            <Badge tone={profile.is_active ? "success" : "danger"}>
              {profile.is_active ? "Active" : "Deactivated"}
            </Badge>
          </div>
        }
        actions={
          <ActionForm
            action={async () => {
              "use server";
              return toggleUserActiveAction({
                profileId: profile.id,
                isActive: !profile.is_active,
              });
            }}
            successTitle={profile.is_active ? "Account deactivated" : "Account activated"}
            confirmTitle={profile.is_active ? "Deactivate this account?" : undefined}
            confirmMessage={
              profile.is_active
                ? "This user will be prevented from accessing DemandBridge until reactivated."
                : undefined
            }
            confirmLabel="Deactivate Account"
            confirmVariant="danger"
          >
            <ActionSubmitButton variant="outline" size="sm">
              {profile.is_active ? "Deactivate Account" : "Activate Account"}
            </ActionSubmitButton>
          </ActionForm>
        }
      />

      <Card>
        <CardHeader>
          <CardTitle>Account Profile &amp; Verification</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <p className="text-xs text-[var(--text-muted)]">User ID</p>
            <p className="mt-0.5 font-mono text-xs text-[var(--text-primary)]">{profile.id}</p>
          </div>
          <div>
            <p className="text-xs text-[var(--text-muted)]">Phone Number</p>
            <p className="mt-0.5 text-[var(--text-primary)]">{profile.phone || "Not provided"}</p>
          </div>
          <div>
            <p className="text-xs text-[var(--text-muted)]">Joined Date</p>
            <p className="mt-0.5 text-[var(--text-primary)]">{formatDate(profile.created_at)}</p>
          </div>
          <div>
            <p className="text-xs text-[var(--text-muted)]">Email Verified</p>
            <p className="mt-0.5 text-[var(--text-primary)]">
              {profile.email_verified_at ? formatDate(profile.email_verified_at) : "Unverified"}
            </p>
          </div>
          <div>
            <p className="text-xs text-[var(--text-muted)]">Phone Verified</p>
            <p className="mt-0.5 text-[var(--text-primary)]">
              {profile.phone_verified_at ? formatDate(profile.phone_verified_at) : "Not verified"}
            </p>
          </div>
          <div>
            <p className="text-xs text-[var(--text-muted)]">Last Updated</p>
            <p className="mt-0.5 text-[var(--text-primary)]">{formatDate(profile.updated_at)}</p>
          </div>
        </CardContent>
      </Card>

      {(businesses ?? []).length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>Owned Businesses ({businesses?.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {(businesses ?? []).map((b) => (
              <div
                key={b.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--border-subtle)] p-3 text-sm"
              >
                <div>
                  <Link
                    href={`/admin/businesses/${b.id}`}
                    className="font-semibold text-[#DC2626] hover:underline dark:text-[#F87171]"
                  >
                    {b.name}
                  </Link>
                  <p className="text-xs text-[var(--text-muted)]">
                    Phone: {b.primary_phone} · Created {formatDate(b.created_at)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone={getVerificationStatusMeta(b.verification_status).tone}>
                    {getVerificationStatusMeta(b.verification_status).label}
                  </Badge>
                  <Badge tone={getBusinessStatusMeta(b.status).tone}>
                    {getBusinessStatusMeta(b.status).label}
                  </Badge>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Submitted Requests ({(requests ?? []).length})</CardTitle>
        </CardHeader>
        <CardContent>
          {(requests ?? []).length === 0 ? (
            <p className="text-sm text-[var(--text-muted)]">No purchase requests submitted.</p>
          ) : (
            <div className="space-y-2">
              {(requests ?? []).map((r) => (
                <div
                  key={r.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] p-3 text-sm"
                >
                  <div>
                    <Link
                      href={`/admin/requests/${r.id}`}
                      className="font-medium text-[#DC2626] hover:underline dark:text-[#F87171]"
                    >
                      {r.title}
                    </Link>
                    <p className="text-xs text-[var(--text-muted)]">
                      {formatStatusLabel(r.request_type)} · Budget: {formatUGX(r.budget_max_ugx)} · {formatDate(r.created_at)}
                    </p>
                  </div>
                  <Badge tone={getRequestStatusMeta(r.status).tone}>
                    {getRequestStatusMeta(r.status).label}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Recent Notifications ({(notifications ?? []).length})</CardTitle>
        </CardHeader>
        <CardContent>
          {(notifications ?? []).length === 0 ? (
            <p className="text-sm text-[var(--text-muted)]">No notifications recorded for this user.</p>
          ) : (
            <div className="space-y-2">
              {(notifications ?? []).map((n) => (
                <div
                  key={n.id}
                  className="flex items-start justify-between gap-3 rounded-lg border border-[var(--border-subtle)] p-3 text-xs"
                >
                  <div>
                    <p className="font-semibold text-[var(--text-primary)]">{n.title}</p>
                    <p className="mt-0.5 text-[var(--text-secondary)]">{n.body}</p>
                  </div>
                  <span className="shrink-0 text-[var(--text-muted)]">{formatDate(n.created_at)}</span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
