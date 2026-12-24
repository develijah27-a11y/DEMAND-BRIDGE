import Link from "next/link";
import { requireRole } from "@/modules/auth/session";
import { Card, CardContent } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { buttonVariants } from "@/components/ui/Button";

export default async function AdminContentPage() {
  await requireRole(["admin", "owner"]);
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        title="Public Content"
        description="Manage the data driving public marketplace pages."
      />
      <Card>
        <CardContent className="space-y-4 p-6 text-sm text-[var(--text-secondary)]">
          <p className="leading-relaxed">
            Public categories, coverage status, and verified business listings are dynamically driven
            from the database. Use the management links below to update what appears publicly.
          </p>
          <div className="flex flex-wrap gap-2.5 pt-1">
            <Link href="/admin/categories" className={buttonVariants({ variant: "primary", size: "sm" })}>
              Manage Categories
            </Link>
            <Link href="/admin/locations" className={buttonVariants({ variant: "outline", size: "sm" })}>
              Manage Districts &amp; Coverage
            </Link>
            <Link href="/admin/businesses" className={buttonVariants({ variant: "outline", size: "sm" })}>
              View Verified Businesses
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
