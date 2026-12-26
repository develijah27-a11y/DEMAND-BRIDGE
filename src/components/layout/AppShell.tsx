"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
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
  Menu,
  X,
  ArrowLeftRight,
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
  group?: string;
  badgeCount?: number;
  mobilePrimary?: boolean;
}

const ROOT_HREFS = new Set(["/app/customer", "/app/business", "/admin", "/owner"]);

function groupNavItems(items: NavItem[]): Array<{ group: string | null; items: NavItem[] }> {
  const sections: Array<{ group: string | null; items: NavItem[] }> = [];
  for (const item of items) {
    const key = item.group ?? null;
    const last = sections[sections.length - 1];
    if (last && last.group === key) {
      last.items.push(item);
    } else {
      sections.push({ group: key, items: [item] });
    }
  }
  return sections;
}

export function AppShell({
  portalLabel,
  userEmail,
  navItems,
  primaryAction,
  portalSwitch,
  children,
}: {
  portalLabel: string;
  userEmail?: string | null;
  navItems: NavItem[];
  primaryAction?: { href: string; label: string };
  portalSwitch?: { href: string; label: string };
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const toast = useToast();
  const toastInfoRef = useRef(toast.info);
  toastInfoRef.current = toast.info;
  const lastCheckRef = useRef(0);
  const [collapsed, setCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [liveUnread, setLiveUnread] = useState<number | null>(null);

  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!drawerOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrawerOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [drawerOpen]);

  useEffect(() => {
    let active = true;

    async function checkNotifications() {
      if (typeof document !== "undefined" && document.hidden) return;
      const now = Date.now();
      if (now - lastCheckRef.current < 15000) return;
      lastCheckRef.current = now;

      const controller =
        typeof AbortController !== "undefined" ? new AbortController() : null;
      const abortTimer = controller
        ? setTimeout(() => controller.abort(), 8000)
        : null;

      try {
        const res = await fetch("/api/notifications/unread", {
          cache: "no-store",
          signal: controller?.signal,
        });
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
      } finally {
        if (abortTimer) clearTimeout(abortTimer);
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

  const resolvedNavItems = useMemo(
    () =>
      navItems.map((item) =>
        item.icon === "bell" && liveUnread !== null ? { ...item, badgeCount: liveUnread } : item
      ),
    [navItems, liveUnread]
  );

  const groupedSections = useMemo(
    () => groupNavItems(resolvedNavItems),
    [resolvedNavItems]
  );

  const bellItem = resolvedNavItems.find((item) => item.icon === "bell");

  const isItemActive = (href: string) =>
    pathname === href || (!ROOT_HREFS.has(href) && pathname.startsWith(`${href}/`));

  const activeItem = resolvedNavItems.find((item) => isItemActive(item.href));

  return (
    <div className="flex min-h-svh bg-[var(--bg-page)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-[#DC2626] focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white"
      >
        Skip to main content
      </a>

      {/* Collapsible Charcoal Desktop Sidebar */}
      <aside
        className={cn(
          "sticky top-0 hidden h-screen shrink-0 flex-col border-r border-[#1F2937] bg-[#111827] text-[#F4F6FA] transition-[width] duration-200 lg:flex",
          collapsed ? "w-[74px]" : "w-64"
        )}
      >
        <div className="flex h-16 items-center justify-between border-b border-white/10 px-4">
          <Link href="/" className="flex items-center gap-2.5 overflow-hidden">
            <BrandMark className="h-8 w-8 shrink-0" />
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
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[#9CA3AF] transition-colors hover:bg-white/10 hover:text-white"
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
            ) : (
              <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>

        {primaryAction ? (
          <div className="px-3 pt-4">
            <Link
              href={primaryAction.href}
              title={collapsed ? primaryAction.label : undefined}
              aria-label={collapsed ? primaryAction.label : undefined}
              className={cn(
                "flex h-9 w-full items-center justify-center gap-2 rounded-lg bg-[#DC2626] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#B91C1C]",
                collapsed && "px-0"
              )}
            >
              <PlusCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              {!collapsed ? <span className="truncate">{primaryAction.label}</span> : null}
            </Link>
          </div>
        ) : null}

        <nav aria-label={`${portalLabel} navigation`} className="flex-1 overflow-y-auto px-3 py-3">
          {groupedSections.map((section, sIdx) => (
            <div key={section.group ?? `section-${sIdx}`} className={sIdx > 0 ? "mt-2" : ""}>
              {section.group ? (
                collapsed ? (
                  <div className="my-2 border-t border-white/10" role="separator" />
                ) : (
                  <p className="px-3 pt-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-gray-500">
                    {section.group}
                  </p>
                )
              ) : null}
              <div className="space-y-0.5">
                {section.items.map((item) => {
                  const active = isItemActive(item.href);
                  const Icon = item.icon ? ICON_MAP[item.icon] : LayoutDashboard;
                  const hasBadge = Boolean(item.badgeCount && item.badgeCount > 0);

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      title={collapsed ? item.label : undefined}
                      className={cn(
                        "group relative flex items-center justify-between rounded-lg px-3 py-2 text-[13px] font-medium transition-colors duration-150",
                        active
                          ? "bg-[#DC2626] text-white"
                          : "text-[#9CA3AF] hover:bg-white/8 hover:text-[#E5E7EB]",
                        collapsed && "justify-center px-2"
                      )}
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                        {!collapsed ? <span className="truncate">{item.label}</span> : null}
                      </span>
                      {!collapsed && hasBadge ? (
                        <span
                          className={cn(
                            "rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums leading-none",
                            active ? "bg-white/20 text-white" : "bg-[#DC2626] text-white"
                          )}
                        >
                          {item.badgeCount}
                        </span>
                      ) : null}
                      {collapsed && hasBadge ? (
                        <span
                          aria-label={`${item.badgeCount} unread`}
                          className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-[#EF4444]"
                        />
                      ) : null}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="space-y-1.5 border-t border-white/10 p-3">
          {portalSwitch ? (
            <Link
              href={portalSwitch.href}
              title={collapsed ? portalSwitch.label : undefined}
              className={cn(
                "flex w-full items-center gap-2.5 rounded-lg border border-white/12 px-3 py-2 text-xs font-medium text-[#E5E7EB] transition-colors hover:bg-white/10",
                collapsed && "justify-center px-2"
              )}
            >
              <ArrowLeftRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {!collapsed ? <span className="truncate">{portalSwitch.label}</span> : null}
            </Link>
          ) : null}
          {!collapsed && userEmail ? (
            <p className="truncate px-2 pt-1 text-[11px] text-[#9CA3AF]" title={userEmail}>
              {userEmail}
            </p>
          ) : null}
          <form action="/api/auth/signout" method="post">
            <button
              type="submit"
              title={collapsed ? "Sign out" : undefined}
              className={cn(
                "flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium text-[#9CA3AF] transition-colors hover:bg-white/8 hover:text-white",
                collapsed && "justify-center px-2"
              )}
            >
              <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
              {!collapsed ? <span>Sign out</span> : null}
            </button>
          </form>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Sticky Top Header */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 sm:px-6">
          {/* Mobile Left: Menu Trigger + Brand + Section */}
          <div className="flex min-w-0 items-center gap-2.5 lg:hidden">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={drawerOpen}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </button>
            <Link href="/" className="flex shrink-0 items-center gap-2">
              <BrandMark className="h-6 w-6" />
            </Link>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                {activeItem?.shortLabel || activeItem?.label || portalLabel}
              </p>
            </div>
          </div>

          {/* Desktop Left: Breadcrumb Location */}
          <div className="hidden min-w-0 items-center gap-2 text-xs lg:flex">
            <span className="rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              {portalLabel}
            </span>
            <span className="text-[var(--text-muted)]" aria-hidden="true">/</span>
            <span className="truncate font-medium text-[var(--text-primary)]">
              {activeItem?.label || "Dashboard"}
            </span>
          </div>

          {/* Right Controls */}
          <div className="flex shrink-0 items-center gap-2">
            {primaryAction ? (
              <Link
                href={primaryAction.href}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#DC2626] px-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#B91C1C] lg:hidden"
              >
                <PlusCircle className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">{primaryAction.label}</span>
                <span className="sm:hidden">New</span>
              </Link>
            ) : null}

            {bellItem ? (
              <Link
                href={bellItem.href}
                aria-label={
                  bellItem.badgeCount && bellItem.badgeCount > 0
                    ? `Notifications (${bellItem.badgeCount} unread)`
                    : "Notifications"
                }
                className="relative inline-flex h-9 w-9 items-center justify-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
              >
                <Bell className="h-4 w-4" aria-hidden="true" />
                {bellItem.badgeCount && bellItem.badgeCount > 0 ? (
                  <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#DC2626] px-1 text-[10px] font-bold leading-none text-white tabular-nums">
                    {bellItem.badgeCount > 99 ? "99+" : bellItem.badgeCount}
                  </span>
                ) : null}
              </Link>
            ) : null}

            {userEmail ? (
              <span
                title={userEmail}
                className="hidden max-w-[180px] truncate rounded-md border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1 text-xs text-[var(--text-secondary)] xl:inline-block"
              >
                {userEmail}
              </span>
            ) : null}

            <ThemeToggle />
          </div>
        </header>

        <main id="main-content" tabIndex={-1} className="flex-1 p-4 sm:p-6 lg:p-8">
          {children}
        </main>
      </div>

      {/* Accessible Slide-Over Mobile Drawer (no bottom tab bar) */}
      {drawerOpen ? (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label={`${portalLabel} navigation menu`}
        >
          <div
            className="fixed inset-0 bg-black/55"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col border-r border-[#1F2937] bg-[#111827] text-[#F4F6FA] shadow-xl">
            <div className="flex h-14 items-center justify-between border-b border-white/10 px-4">
              <Link
                href="/"
                onClick={() => setDrawerOpen(false)}
                className="flex items-center gap-2.5"
              >
                <BrandMark className="h-7 w-7 shrink-0" />
                <div>
                  <span className="block text-sm font-bold tracking-tight text-white">
                    Demand<span className="text-[#EF4444]">Bridge</span>
                  </span>
                  <span className="block text-[10px] font-medium uppercase tracking-wider text-[#9CA3AF]">
                    {portalLabel}
                  </span>
                </div>
              </Link>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close navigation menu"
                className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#9CA3AF] hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {primaryAction ? (
              <div className="px-3 pt-3">
                <Link
                  href={primaryAction.href}
                  onClick={() => setDrawerOpen(false)}
                  className="flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#DC2626] px-3 text-xs font-semibold text-white hover:bg-[#B91C1C]"
                >
                  <PlusCircle className="h-4 w-4" aria-hidden="true" />
                  <span>{primaryAction.label}</span>
                </Link>
              </div>
            ) : null}

            <nav aria-label={`${portalLabel} mobile menu`} className="flex-1 overflow-y-auto px-3 py-3">
              {groupedSections.map((section, sIdx) => (
                <div key={section.group ?? `m-section-${sIdx}`} className={sIdx > 0 ? "mt-2" : ""}>
                  {section.group ? (
                    <p className="px-3 pt-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-gray-500">
                      {section.group}
                    </p>
                  ) : null}
                  <div className="space-y-0.5">
                    {section.items.map((item) => {
                      const active = isItemActive(item.href);
                      const Icon = item.icon ? ICON_MAP[item.icon] : LayoutDashboard;
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          aria-current={active ? "page" : undefined}
                          onClick={() => setDrawerOpen(false)}
                          className={cn(
                            "flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                            active
                              ? "bg-[#DC2626] text-white"
                              : "text-[#9CA3AF] hover:bg-white/8 hover:text-[#E5E7EB]"
                          )}
                        >
                          <span className="flex min-w-0 items-center gap-2.5">
                            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                            <span className="truncate">{item.label}</span>
                          </span>
                          {item.badgeCount && item.badgeCount > 0 ? (
                            <span
                              className={cn(
                                "rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums leading-none",
                                active ? "bg-white/20 text-white" : "bg-[#DC2626] text-white"
                              )}
                            >
                              {item.badgeCount}
                            </span>
                          ) : null}
                        </Link>
                      );
                    })}
                  </div>
                </div>
              ))}
            </nav>

            <div className="space-y-2 border-t border-white/10 p-3">
              {portalSwitch ? (
                <Link
                  href={portalSwitch.href}
                  onClick={() => setDrawerOpen(false)}
                  className="flex w-full items-center gap-2.5 rounded-lg border border-white/12 px-3 py-2 text-xs font-medium text-[#E5E7EB] hover:bg-white/10"
                >
                  <ArrowLeftRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{portalSwitch.label}</span>
                </Link>
              ) : null}
              <div className="flex items-center justify-between gap-2 px-1">
                <span className="truncate text-xs text-[#9CA3AF]">{userEmail || portalLabel}</span>
                <form action="/api/auth/signout" method="post">
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 text-xs font-medium text-[#E5E7EB] hover:bg-white/10"
                  >
                    <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                    Sign out
                  </button>
                </form>
              </div>
            </div>
          </aside>
        </div>
      ) : null}
    </div>
  );
}
