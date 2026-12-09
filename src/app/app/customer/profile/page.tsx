import { requireRole } from "@/modules/auth/session";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";

export default async function CustomerProfilePage() {
  const auth = await requireRole(["customer", "admin", "owner"]);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h1 className="text-2xl font-semibold text-[var(--text-primary)]">My Profile</h1>
      <Card>
        <CardHeader>
          <CardTitle>Account Details</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div>
            <span className="text-[var(--text-muted)]">Full Name: </span>
            <span className="font-medium text-[var(--text-primary)]">
              {auth.profile.full_name || "Not set"}
            </span>
          </div>
          <div>
            <span className="text-[var(--text-muted)]">Email: </span>
            <span className="font-medium text-[var(--text-primary)]">{auth.email}</span>
          </div>
          <div>
            <span className="text-[var(--text-muted)]">Phone: </span>
            <span className="font-medium text-[var(--text-primary)]">
              {auth.profile.phone || "Not set"}
            </span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
