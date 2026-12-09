import React from "react";
import { AppShell, type NavItem } from "@/components/layout/AppShell";
import { requireRole } from "@/modules/auth/session";

const OWNER_NAV: NavItem[] = [
  { href: "/owner", label: "Executive Dashboard" },
  { href: "/owner/revenue", label: "Revenue" },
  { href: "/owner/merchants", label: "Merchant Growth" },
  { href: "/owner/customers", label: "Customer Growth" },
  { href: "/owner/categories", label: "Category Performance" },
  { href: "/owner/coverage", label: "Geographic Coverage" },
  { href: "/owner/conversion", label: "Conversion Funnel" },
  { href: "/owner/subscriptions", label: "Subscriptions & Plans" },
  { href: "/owner/billing", label: "Billing Controls" },
  { href: "/owner/team", label: "Admin Team" },
  { href: "/owner/system", label: "System Health" },
  { href: "/owner/audit", label: "Sensitive Audit" },
];

export default async function OwnerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const auth = await requireRole(["owner"]);

  return (
    <AppShell
      portalLabel="Owner"
      userEmail={auth.email}
      navItems={OWNER_NAV}
    >
      {children}
    </AppShell>
  );
}
