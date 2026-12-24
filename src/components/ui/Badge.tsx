import React from "react";
import { cn } from "@/lib/utils";

export type BadgeTone = "neutral" | "success" | "warning" | "danger" | "gold" | "info";

const TONES: Record<BadgeTone, string> = {
  neutral:
    "bg-[var(--bg-subtle)] text-[var(--text-secondary)] border-[var(--border-subtle)]",
  success:
    "bg-emerald-500/10 text-emerald-700 border-emerald-500/25 dark:text-emerald-300 dark:border-emerald-500/30",
  warning:
    "bg-amber-500/12 text-amber-800 border-amber-500/25 dark:text-amber-300 dark:border-amber-500/30",
  danger:
    "bg-red-500/10 text-red-700 border-red-500/25 dark:text-red-300 dark:border-red-500/30",
  gold:
    "bg-amber-500/12 text-amber-800 border-amber-500/25 dark:text-amber-300 dark:border-amber-500/30",
  info:
    "bg-[#111827]/8 text-[#111827] border-[#111827]/20 dark:bg-white/10 dark:text-[#F9FAFB] dark:border-white/20",
};

export function Badge({
  tone = "neutral",
  className,
  children,
}: {
  tone?: BadgeTone;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-md border px-2 py-0.5 text-xs font-medium",
        TONES[tone],
        className
      )}
    >
      {children}
    </span>
  );
}
