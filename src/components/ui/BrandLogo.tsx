import React, { useId } from "react";
import { cn } from "@/lib/utils";

export function BrandMark({ className }: { className?: string }) {
  const uid = useId().replace(/:/g, "");
  const bgId = `db-bg-${uid}`;
  const redId = `db-red-${uid}`;

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={cn("h-9 w-9 shrink-0", className)}
    >
      <defs>
        <linearGradient id={bgId} x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1F242D" />
          <stop offset="100%" stopColor="#111827" />
        </linearGradient>
        <linearGradient id={redId} x1="8" y1="42" x2="56" y2="20" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#DC2626" />
          <stop offset="100%" stopColor="#EF4444" />
        </linearGradient>
      </defs>
      <rect
        x="2"
        y="2"
        width="60"
        height="60"
        rx="14"
        fill={`url(#${bgId})`}
        stroke="#DC2626"
        strokeOpacity="0.6"
        strokeWidth="1.5"
      />
      {/* Crisp White D */}
      <path
        d="M19 14H31C41.5 14 48 20.8 48 31C48 41.2 41.5 48 31 48H19V14ZM26.5 21V41H30.8C36.8 41 40.3 37.1 40.3 31C40.3 24.9 36.8 21 30.8 21H26.5Z"
        fill="#FFFFFF"
      />
      {/* Bold Commercial Red Bridge Arch & Pillars */}
      <path
        d="M9 43C18 28 36 22 55 29C40 26.5 24 31 12 45L9 43Z"
        fill={`url(#${redId})`}
      />
      <rect x="26" y="31" width="3.5" height="9" rx="1" fill={`url(#${redId})`} />
      <rect x="33" y="29" width="3.5" height="11" rx="1" fill={`url(#${redId})`} />
      <path d="M12 57C28 57 45 53 58 46V52C48 58 30 60 12 57Z" fill={`url(#${redId})`} />
    </svg>
  );
}

export function BrandLogo({
  subtitle,
  darkText = false,
  className,
}: {
  subtitle?: string;
  darkText?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <BrandMark />
      <div className="min-w-0">
        <span
          className={cn(
            "block truncate text-base font-bold tracking-tight",
            darkText ? "text-white" : "text-[var(--text-primary)]"
          )}
        >
          Demand<span className="text-[#DC2626] dark:text-[#EF4444]">Bridge</span>
        </span>
        {subtitle ? (
          <span className="block text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            {subtitle}
          </span>
        ) : null}
      </div>
    </div>
  );
}
