import React from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";

export function StatCard({
  label,
  value,
  hint,
  href,
  icon,
  tone = "default",
  className,
}: {
  label: string;
  value: React.ReactNode;
  hint?: string;
  href?: string;
  icon?: React.ReactNode;
  tone?: "default" | "attention" | "brand";
  className?: string;
}) {
  const toneClasses =
    tone === "attention"
      ? "border-amber-500/40 bg-amber-500/[0.04] dark:border-amber-500/35 dark:bg-amber-500/[0.06]"
      : tone === "brand"
        ? "border-t-2 border-t-[#DC2626] dark:border-t-[#EF4444]"
        : "";

  const content = (
    <div
      className={cn(
        "group relative flex h-full flex-col justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-[var(--shadow-card)] transition-colors duration-150 sm:p-5",
        toneClasses,
        href && "hover:border-[#DC2626]/45 dark:hover:border-[#EF4444]/45",
        className
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-medium text-[var(--text-muted)]">{label}</p>
        {icon ? (
          <span
            className={cn(
              "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
              tone === "attention"
                ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                : "bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
            )}
          >
            {icon}
          </span>
        ) : href ? (
          <ArrowUpRight
            className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#DC2626] dark:group-hover:text-[#F87171]"
            aria-hidden="true"
          />
        ) : null}
      </div>
      <div className="mt-2">
        <p
          className={cn(
            "text-xl font-bold tracking-tight tabular-nums sm:text-2xl",
            tone === "attention"
              ? "text-amber-800 dark:text-amber-300"
              : "text-[var(--text-primary)]"
          )}
        >
          {value}
        </p>
        {hint ? (
          <p className="mt-1 text-xs text-[var(--text-muted)]">{hint}</p>
        ) : null}
      </div>
    </div>
  );

  if (href) {
    return (
      <Link href={href} className="block h-full rounded-xl focus-visible:outline-none">
        {content}
      </Link>
    );
  }

  return content;
}
