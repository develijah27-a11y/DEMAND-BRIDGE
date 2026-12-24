import React from "react";
import { cn } from "@/lib/utils";

const fieldBase =
  "w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition-colors duration-150 focus:border-[#DC2626] focus:outline-none focus:ring-2 focus:ring-[#DC2626]/20 disabled:opacity-50 dark:focus:border-[#EF4444] dark:focus:ring-[#EF4444]/25";

export function FieldLabel({
  htmlFor,
  required,
  className,
  children,
}: {
  htmlFor?: string;
  required?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <label
      htmlFor={htmlFor}
      className={cn("mb-1.5 block text-sm font-medium text-[var(--text-primary)]", className)}
    >
      {children}
      {required ? (
        <span className="ml-0.5 text-[#DC2626] dark:text-[#EF4444]" aria-hidden="true">
          *
        </span>
      ) : null}
    </label>
  );
}

export function FieldHint({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return <p className={cn("mt-1 text-xs text-[var(--text-muted)]", className)}>{children}</p>;
}

export function FieldError({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <p role="alert" className={cn("mt-1 text-xs font-medium text-[#DC2626] dark:text-[#F87171]", className)}>
      {children}
    </p>
  );
}

export function Input({
  className,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(fieldBase, "h-10", className)} {...props} />;
}

export function Select({
  className,
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={cn(fieldBase, "h-10", className)} {...props}>
      {children}
    </select>
  );
}

export function Textarea({
  className,
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(fieldBase, "min-h-24 py-2", className)} {...props} />;
}
