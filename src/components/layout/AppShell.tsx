"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  PlusCircle,
  FileText,
  FileCheck2,
  MessageSquare,
  Bell,
  Bookmark,
  User,
  Settings,
  Briefcase,
  ShoppingBag,
  Package,
  MapPin,
  BarChart3,
  Receipt,
  CreditCard,
  Wallet,
  ClipboardCheck,
  ShieldCheck,
  Users,
  Building2,
  Layers,
  AlertTriangle,
  Activity,
  Lock,
  TrendingUp,
  PanelLeftClose,
  PanelLeftOpen,
  LogOut,
  MoreHorizontal,
  X,
} from "lucide-react";
import { ThemeToggle } from "./ThemeToggle";
import { BrandMark } from "@/components/ui/BrandLogo";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/utils";

const ICON_MAP = {
  dashboard: LayoutDashboard,
  plus: PlusCircle,
  requests: FileText,
  quotes: FileCheck2,
  messages: MessageSquare,
  bell: Bell,
  saved: Bookmark,
  user: User,
  settings: Settings,
  business: Briefcase,
  opportunities: ShoppingBag,
  pipeline: TrendingUp,
  catalogue: Package,
  locations: MapPin,
  analytics: BarChart3,
  billing: Receipt,
  subscription: CreditCard,
  wallet: Wallet,
  orders: ClipboardCheck,
  verification: ShieldCheck,
  users: Users,
  building: Building2,
  categories: Layers,
  complaints: AlertTriangle,
  activity: Activity,
  audit: Lock,
  trending: TrendingUp,
} as const;

export type NavIconKey = keyof typeof ICON_MAP;

export interface NavItem {
  href: string;
  label: string;
  shortLabel?: string;
  icon?: NavIconKey;
  badgeCount?: number;
  mobilePrimary?: boolean;
}

const FULLSCREEN_PATHS = ["/app/customer/requests/new"];

export function AppShell({
  portalLabel,
  userEmail,
  navItems,
  primaryAction,
  children,
}: {
  portalLabel: string;
  userEmail?: string | null;
  navItems: NavItem[];
  primaryAction?: { href: string; label: string };
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const toast = useToast();
  const toastInfoRef = useRef(toast.info);
  toastInfoRef.current = toast.info;
  const lastCheckRef = useRef(0);
  const [collapsed, setCollapsed] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [liveUnread, setLiveUnread] = useState<number | null>(null);

  useEffect(() => {
    let active = true;

    async function checkNotifications() {
      const now = Date.now();
      if (now - lastCheckRef.current < 15000) return;
      lastCheckRef.current = now;

      try {
        const res = await fetch("/api/notifications/unread", { cache: "no-store" });
        if (!res.ok || !active) return;
        const data = (await res.json()) as {
          unreadCount?: number;
          latest?: Array<{ id: string; title: string; body: string }>;
        };
        if (!active) return;
        if (typeof data.unreadCount === "number") {
          setLiveUnread(data.unreadCount);
        }

        const latest = data.latest ?? [];
        if (latest.length > 0) {
          let seen: string[] = [];
          try {
            seen = JSON.parse(sessionStorage.getItem("db-popped-notifs") || "[]") as string[];
          } catch {
            seen = [];
          }
          const seenSet = new Set(seen);
          const fresh = latest.filter((n) => !seenSet.has(n.id));
          if (fresh.length > 0) {
            fresh.slice(0, 2).forEach((n) => {
              toastInfoRef.current(n.title, n.body);
            });
            fresh.forEach((n) => seenSet.add(n.id));
            try {
              sessionStorage.setItem("db-popped-notifs", JSON.stringify([...seenSet].slice(-50)));
            } catch {
              // ignore storage limits
            }
          }
        }
      } catch {
        // ignore transient network errors
      }
    }

    const initialTimer = setTimeout(checkNotifications, 5000);
    const timer = setInterval(checkNotifications, 60000);
    const onFocus = () => checkNotifications();
    window.addEventListener("focus", onFocus);
    return () => {
      active = false;
      clearTimeout(initialTimer);
      clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, []);

  const resolvedNavItems = navItems.map((item) =>
    item.icon === "bell" && liveUnread !== null ? { ...item, badgeCount: liveUnread } : item
  );

  const isFullscreenFlow = FULLSCREEN_PATHS.some((p) => pathname.startsWith(p));
  const mobilePrimaryItems = resolvedNavItems.filter((i) => i.mobilePrimary).slice(0, 4);
  const mobileFallbackItems =
    mobilePrimaryItems.length > 0 ? mobilePrimaryItems : resolvedNavItems.slice(0, 4);

  const isItemActive = (href: string) =>
    pathname === href ||
    (href !== "/app/customer" &&
      href !== "/app/business" &&
      href !== "/admin" &&
      href !== "/owner" &&
      pathname.startsWith(href));

  return (
    <div className="flex min-h-svh bg-[var(--bg-page)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-[#DC2626] focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white"
      >
        Skip to main content
      </a>
      {/* Collapsible Midnight Desktop Sidebar */}
      <aside
        className={cn(
          "sticky top-0 hidden h-screen shrink-0 flex-col border-r border-[#1F2937] bg-[#111827] text-[#F4F6FA] transition-[width] duration-250 lg:flex",
          collapsed ? "w-[74px]" : "w-64"
        )}
      >
        <div className="flex h-16 items-center justify-between border-b border-white/10 px-4">
          <Link href="/" className="flex items-center gap-2.5 overflow-hidden">
            <BrandMark className="h-8 w-8" />
            {!collapsed ? (
              <div className="min-w-0">
                <span className="block truncate text-sm font-bold tracking-tight text-white">
                  Demand<span className="text-[#EF4444]">Bridge</span>
                </span>
                <span className="block text-[10px] font-medium uppercase tracking-wider text-[#9CA3AF]">
                  {portalLabel}
                </span>
              </div>
            ) : null}
          </Link>
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[#A9B9D4] transition-colors hover:bg-white/10 hover:text-white"
          >
            {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
          </button>
        </div>

        {primaryAction && !collapsed ? (
          <div className="px-3 pt-4">
            <Link
              href={primaryAction.href}
              className="flex h-9 w-full items-center justify-center gap-2 rounded-lg bg-[#DC2626] px-3 text-xs font-medium text-white transition-colors hover:bg-[#B91C1C]"
            >
              <PlusCircle className="h-3.5 w-3.5" />
              {primaryAction.label}
            </Link>
          </div>
        ) : null}

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {resolvedNavItems.map((item) => {
            const active = isItemActive(item.href);
            const Icon = item.icon ? ICON_MAP[item.icon] : LayoutDashboard;

            return (
              <Link
                key={item.href}
                href={item.href}
                title={collapsed ? item.label : undefined}
                className={cn(
                  "group flex items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition-colors duration-150",
                  active
                    ? "bg-[#DC2626] text-white shadow-xs"
                    : "text-[#A9B9D4] hover:bg-white/8 hover:text-white",
                  collapsed && "justify-center px-2"
                )}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon className="h-4 w-4 shrink-0" />
                  {!collapsed ? <span className="truncate">{item.label}</span> : null}
                </span>
                {!collapsed && item.badgeCount && item.badgeCount > 0 ? (
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[10px] font-semibold tabular-nums",
                      active ? "bg-white/20 text-white" : "bg-[#DC2626] text-white"
                    )}
                  >
                    {item.badgeCount}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-white/10 p-3">
          {!collapsed && userEmail ? (
            <p className="mb-2 truncate px-2 text-xs text-[#A9B9D4]">{userEmail}</p>
          ) : null}
          <form action="/api/auth/signout" method="post">
            <button
              type="submit"
              title={collapsed ? "Sign out" : undefined}
              className={cn(
                "flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-[#A9B9D4] transition-colors hover:bg-white/8 hover:text-white",
                collapsed && "justify-center px-2"
              )}
            >
              <LogOut className="h-4 w-4 shrink-0" />
              {!collapsed ? <span>Sign out</span> : null}
            </button>
          </form>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Liquid Glass Sticky Top Header */}
        <header className="liquid-glass sticky top-0 z-30 flex h-14 items-center justify-between border-b px-4 sm:px-6">
          <div className="flex items-center gap-2.5 lg:hidden">
            <Link href="/" className="flex items-center gap-2">
              <BrandMark className="h-7 w-7" />
              <span className="text-sm font-bold text-[var(--text-primary)]">
                Demand<span className="text-[#DC2626] dark:text-[#EF4444]">Bridge</span>
              </span>
            </Link>
            <span className="rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              {portalLabel}
            </span>
          </div>
          <div className="hidden text-xs font-medium text-[var(--text-muted)] lg:block">
            {portalLabel} Workspace
          </div>
          <div className="flex items-center gap-2.5">
            {primaryAction ? (
              <Link
                href={primaryAction.href}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#DC2626] px-3 text-xs font-medium text-white hover:bg-[#B91C1C] lg:hidden"
              >
                <PlusCircle className="h-3.5 w-3.5" />
                <span>{primaryAction.label}</span>
              </Link>
            ) : null}
            <ThemeToggle />
          </div>
        </header>

        <main id="main-content" tabIndex={-1} className={cn("flex-1 p-4 sm:p-6 lg:p-8", !isFullscreenFlow && "pb-24 lg:pb-8")}>
          {children}
        </main>
      </div>

      {/* Mobile Liquid-Glass More Drawer */}
      {moreOpen && !isFullscreenFlow ? (
        <div
          className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs lg:hidden"
          onClick={() => setMoreOpen(false)}
          onKeyDown={(e) => {
            if (e.key === "Escape") setMoreOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`${portalLabel} navigation menu`}
            className="liquid-glass animate-morph fixed inset-x-3 bottom-20 max-h-[70vh] overflow-y-auto rounded-2xl border bg-[var(--bg-popover)] p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between border-b border-[var(--border-subtle)] pb-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                {portalLabel} Menu
              </span>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label="Close menu"
                className="rounded-md p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {resolvedNavItems.map((item) => {
                const active = isItemActive(item.href);
                const Icon = item.icon ? ICON_MAP[item.icon] : LayoutDashboard;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMoreOpen(false)}
                    className={cn(
                      "flex items-center justify-between rounded-lg px-3 py-2.5 text-xs font-medium",
                      active
                        ? "bg-[#DC2626] text-white"
                        : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                    )}
                  >
                    <span className="flex items-center gap-2 truncate">
                      <Icon className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.badgeCount && item.badgeCount > 0 ? (
                      <span className="rounded-full bg-white/20 px-1.5 text-[10px] font-semibold">
                        {item.badgeCount}
                      </span>
                    ) : null}
                  </Link>
                );
              })}
            </div>
            <div className="mt-3 flex items-center justify-between border-t border-[var(--border-subtle)] pt-3">
              <span className="truncate pr-3 text-xs text-[var(--text-muted)]">
                {userEmail || portalLabel}
              </span>
              <form action="/api/auth/signout" method="post">
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign out
                </button>
              </form>
            </div>
          </div>
        </div>
      ) : null}

      {/* Floating Liquid-Glass Mobile Bottom Navigation */}
      {!isFullscreenFlow ? (
        <nav
          aria-label="Mobile navigation"
          className="liquid-glass fixed inset-x-3 bottom-3 z-40 flex items-center justify-around rounded-2xl border px-1.5 py-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] lg:hidden"
        >
          {mobileFallbackItems.map((item) => {
            const active = isItemActive(item.href);
            const Icon = item.icon ? ICON_MAP[item.icon] : LayoutDashboard;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex min-h-[44px] min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 text-[10px] font-medium transition-colors duration-150",
                  active
                    ? "bg-[#DC2626]/12 text-[#DC2626] dark:bg-[#EF4444]/20 dark:text-[#F87171]"
                    : "text-[var(--text-secondary)]"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.shortLabel || item.label}</span>
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setMoreOpen((v) => !v)}
            className={cn(
              "flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded-xl px-1 py-1.5 text-[10px] font-medium transition-colors duration-150",
              moreOpen
                ? "bg-[#DC2626]/12 text-[#DC2626] dark:bg-[#EF4444]/20 dark:text-[#F87171]"
                : "text-[var(--text-secondary)]"
            )}
          >
            <MoreHorizontal className="h-4 w-4 shrink-0" />
            <span>More</span>
          </button>
        </nav>
      ) : null}
    </div>
  );
}
