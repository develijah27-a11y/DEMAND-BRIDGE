"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Search, X } from "lucide-react";
import { cn } from "@/lib/utils";

export interface FilterOption {
  value: string;
  label: string;
  count?: number;
}

export function FilterToolbar({
  basePath,
  initialQuery = "",
  initialStatus = "all",
  searchPlaceholder,
  statusOptions,
  resultCount,
  className,
}: {
  basePath: string;
  initialQuery?: string;
  initialStatus?: string;
  searchPlaceholder?: string;
  statusOptions?: FilterOption[];
  resultCount?: number;
  className?: string;
}) {
  const router = useRouter();
  const [query, setQuery] = useState(initialQuery);
  const currentStatus = initialStatus || "all";

  function applyFilters(nextQuery: string, nextStatus: string) {
    const params = new URLSearchParams();
    const trimmed = nextQuery.trim();
    if (trimmed) params.set("q", trimmed);
    if (nextStatus && nextStatus !== "all") params.set("status", nextStatus);
    const qs = params.toString();
    router.replace(qs ? `${basePath}?${qs}` : basePath, { scroll: false });
  }

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    applyFilters(query, currentStatus);
  }

  function handleClear() {
    setQuery("");
    applyFilters("", currentStatus);
  }

  return (
    <div
      className={cn(
        "flex flex-col gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 shadow-[var(--shadow-card)] sm:p-3.5",
        className
      )}
    >
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        {searchPlaceholder ? (
          <form onSubmit={handleSearchSubmit} className="relative flex w-full max-w-md items-center">
            <Search
              className="pointer-events-none absolute left-3 h-4 w-4 text-[var(--text-muted)]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
              className="h-9 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] pr-20 pl-9 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[#DC2626] focus:outline-none focus:ring-2 focus:ring-[#DC2626]/20"
            />
            {query ? (
              <button
                type="button"
                onClick={handleClear}
                aria-label="Clear search"
                className="absolute right-14 rounded p-1 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            ) : null}
            <button
              type="submit"
              className="absolute right-1.5 h-7 rounded-md bg-[#111827] px-2.5 text-xs font-medium text-white transition-colors hover:bg-[#1F2937] dark:bg-[#2A2F3B] dark:hover:bg-[#374151]"
            >
              Find
            </button>
          </form>
        ) : <div />}

        {typeof resultCount === "number" ? (
          <p className="shrink-0 text-xs font-medium text-[var(--text-muted)] tabular-nums">
            {resultCount} {resultCount === 1 ? "result" : "results"}
          </p>
        ) : null}
      </div>

      {statusOptions && statusOptions.length > 0 ? (
        <div
          role="group"
          aria-label="Filter by status"
          className="flex flex-wrap items-center gap-1.5"
        >
          {statusOptions.map((opt) => {
            const active = currentStatus === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => applyFilters(query, opt.value)}
                aria-pressed={active}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors",
                  active
                    ? "border-[#DC2626] bg-[#DC2626] text-white dark:border-[#EF4444] dark:bg-[#EF4444]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                )}
              >
                <span>{opt.label}</span>
                {typeof opt.count === "number" ? (
                  <span
                    className={cn(
                      "rounded px-1 text-[10px] tabular-nums",
                      active ? "bg-white/20 text-white" : "bg-[var(--bg-subtle)] text-[var(--text-muted)]"
                    )}
                  >
                    {opt.count}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
