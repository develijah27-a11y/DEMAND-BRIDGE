import React from "react";
import { AppShell, type NavItem } from "@/components/layout/AppShell";
import { requireRole } from "@/modules/auth/session";
import { createClient } from "@/lib/supabase/server";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const auth = await requireRole(["admin", "owner"]);
  const supabase = await createClient();

  const { count } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("user_id", auth.userId)
    .is("read_at", null);

  const navItems: NavItem[] = [
    { href: "/admin", label: "Overview", icon: "dashboard", group: "Operations" },
    { href: "/admin/verification", label: "Merchant Verification", shortLabel: "Verify", icon: "verification", group: "Operations" },
    { href: "/admin/requests", label: "Customer Requests", shortLabel: "Requests", icon: "requests", group: "Operations" },
    { href: "/admin/matching", label: "Matching & Coverage", shortLabel: "Matching", icon: "pipeline", group: "Operations" },
    { href: "/admin/leads", label: "Leads", icon: "opportunities", group: "Operations" },
    { href: "/admin/quotations", label: "Quotations", icon: "quotes", group: "Operations" },
    { href: "/admin/businesses", label: "Businesses", icon: "building", group: "Directory & Catalog" },
    { href: "/admin/customers", label: "Users & Customers", icon: "users", group: "Directory & Catalog" },
    { href: "/admin/categories", label: "Categories", icon: "categories", group: "Directory & Catalog" },
    { href: "/admin/locations", label: "Districts & Coverage", icon: "locations", group: "Directory & Catalog" },
    { href: "/admin/revenue", label: "Transactions & Disputes", icon: "billing", group: "Finance & Trust" },
    { href: "/admin/wallet", label: "Platform Wallet & Payouts", icon: "wallet", group: "Finance & Trust" },
    { href: "/admin/complaints", label: "Complaints", icon: "complaints", group: "Finance & Trust" },
    { href: "/admin/reports", label: "Reports", icon: "analytics", group: "Finance & Trust" },
    { href: "/admin/notifications", label: "Notifications", icon: "bell", group: "System", badgeCount: count ?? 0 },
    { href: "/admin/content", label: "Public Content", icon: "catalogue", group: "System" },
    { href: "/admin/audit", label: "Audit Logs", icon: "audit", group: "System" },
    { href: "/admin/settings", label: "System Settings", icon: "settings", group: "System" },
  ];

  return (
    <AppShell
      portalLabel="Admin"
      userEmail={auth.email}
      navItems={navItems}
      portalSwitch={
        auth.profile.role === "owner"
          ? { href: "/owner", label: "Executive Console" }
          : undefined
      }
    >
      {children}
    </AppShell>
  );
}
