import React from "react";
import { AppShell, type NavItem } from "@/components/layout/AppShell";
import { requireRole } from "@/modules/auth/session";

const ADMIN_NAV: NavItem[] = [
  { href: "/admin", label: "Dashboard" },
  { href: "/admin/verification", label: "Verification Queue" },
  { href: "/admin/businesses", label: "Businesses" },
  { href: "/admin/customers", label: "Customers" },
  { href: "/admin/requests", label: "Requests" },
  { href: "/admin/matching", label: "Matching Monitor" },
  { href: "/admin/leads", label: "Leads" },
  { href: "/admin/quotations", label: "Quotations" },
  { href: "/admin/categories", label: "Categories" },
  { href: "/admin/locations", label: "Locations" },
  { href: "/admin/revenue", label: "Revenue & Reconciliation" },
  { href: "/admin/complaints", label: "Complaints" },
  { href: "/admin/reports", label: "Reports" },
  { href: "/admin/notifications", label: "Notifications" },
  { href: "/admin/content", label: "Public Content" },
  { href: "/admin/audit", label: "Audit Logs" },
  { href: "/admin/settings", label: "Settings" },
];

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const auth = await requireRole(["admin", "owner"]);

  return (
    <AppShell
      portalLabel="Admin"
      userEmail={auth.email}
      navItems={ADMIN_NAV}
    >
      {children}
    </AppShell>
  );
}
