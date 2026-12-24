import React from "react";
import { AppShell, type NavItem } from "@/components/layout/AppShell";
import { requireRole } from "@/modules/auth/session";

const OWNER_NAV: NavItem[] = [
  { href: "/owner", label: "Executive Overview", shortLabel: "Overview", icon: "dashboard", group: "Executive" },
  { href: "/owner/revenue", label: "Revenue", icon: "billing", group: "Executive" },
  { href: "/owner/conversion", label: "Platform Analytics", shortLabel: "Analytics", icon: "analytics", group: "Executive" },
  { href: "/owner/billing", label: "Financial Reports", icon: "quotes", group: "Executive" },
  { href: "/owner/merchants", label: "Merchant Performance", shortLabel: "Merchants", icon: "building", group: "Marketplace" },
  { href: "/owner/customers", label: "Customer Activity", icon: "users", group: "Marketplace" },
  { href: "/owner/categories", label: "Category Performance", icon: "categories", group: "Marketplace" },
  { href: "/owner/coverage", label: "Geographic Coverage", icon: "locations", group: "Marketplace" },
  { href: "/owner/subscriptions", label: "Subscriptions & Plans", icon: "subscription", group: "Governance" },
  { href: "/owner/team", label: "Admin Team", icon: "verification", group: "Governance" },
  { href: "/owner/system", label: "System Administration", icon: "activity", group: "Governance" },
  { href: "/owner/audit", label: "Sensitive Audit", icon: "audit", group: "Governance" },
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
      portalSwitch={{ href: "/admin", label: "Operations Console" }}
    >
      {children}
    </AppShell>
  );
}
