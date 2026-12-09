import { requireRole } from "@/modules/auth/session";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";

export default async function MerchantSettingsPage() {
  const auth = await requireRole(["merchant", "admin", "owner"]);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h1 className="text-2xl font-semibold text-[var(--text-primary)]">Account Settings</h1>
      <Card>
        <CardHeader>
          <CardTitle>Merchant Account</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-[var(--text-secondary)]">
          <p>Email: {auth.email}</p>
          <p>Role: {auth.profile.role}</p>
        </CardContent>
      </Card>
    </div>
  );
}
