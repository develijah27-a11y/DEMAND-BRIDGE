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
    { href: "/admin", label: "Overview", icon: "dashboard", mobilePrimary: true },
    { href: "/admin/verification", label: "Merchant Verification", shortLabel: "Verify", icon: "verification", mobilePrimary: true },
    { href: "/admin/requests", label: "Customer Requests", shortLabel: "Requests", icon: "requests", mobilePrimary: true },
    { href: "/admin/matching", label: "Matching & Coverage", shortLabel: "Matching", icon: "pipeline", mobilePrimary: true },
    { href: "/admin/businesses", label: "Businesses", icon: "building" },
    { href: "/admin/customers", label: "Users & Customers", icon: "users" },
    { href: "/admin/leads", label: "Leads", icon: "opportunities" },
    { href: "/admin/quotations", label: "Quotations", icon: "quotes" },
    { href: "/admin/categories", label: "Categories", icon: "categories" },
    { href: "/admin/locations", label: "Districts & Coverage", icon: "locations" },
    { href: "/admin/revenue", label: "Transactions & Disputes", icon: "billing" },
    { href: "/admin/wallet", label: "Platform Wallet & Payouts", icon: "wallet" },
    { href: "/admin/complaints", label: "Complaints", icon: "complaints" },
    { href: "/admin/reports", label: "Reports", icon: "analytics" },
    { href: "/admin/notifications", label: "Notifications", icon: "bell", badgeCount: count ?? 0 },
    { href: "/admin/content", label: "Public Content", icon: "catalogue" },
    { href: "/admin/audit", label: "Audit Logs", icon: "audit" },
    { href: "/admin/settings", label: "System Settings", icon: "settings" },
  ];

  return (
    <AppShell
      portalLabel="Admin"
      userEmail={auth.email}
      navItems={navItems}
    >
      {children}
    </AppShell>
  );
}
