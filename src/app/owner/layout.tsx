import React from "react";
import { AppShell, type NavItem } from "@/components/layout/AppShell";
import { requireRole } from "@/modules/auth/session";

const OWNER_NAV: NavItem[] = [
  { href: "/owner", label: "Executive Overview", shortLabel: "Overview", icon: "dashboard", mobilePrimary: true },
  { href: "/owner/revenue", label: "Revenue", icon: "billing", mobilePrimary: true },
  { href: "/owner/conversion", label: "Platform Analytics", shortLabel: "Analytics", icon: "analytics", mobilePrimary: true },
  { href: "/owner/merchants", label: "Merchant Performance", shortLabel: "Merchants", icon: "building", mobilePrimary: true },
  { href: "/owner/customers", label: "Customer Activity", icon: "users" },
  { href: "/owner/categories", label: "Category Performance", icon: "categories" },
  { href: "/owner/coverage", label: "Geographic Coverage", icon: "locations" },
  { href: "/owner/subscriptions", label: "Subscriptions & Plans", icon: "subscription" },
  { href: "/owner/billing", label: "Financial Reports", icon: "quotes" },
  { href: "/owner/team", label: "Admin Team", icon: "verification" },
  { href: "/owner/system", label: "System Administration", icon: "activity" },
  { href: "/owner/audit", label: "Sensitive Audit", icon: "audit" },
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
