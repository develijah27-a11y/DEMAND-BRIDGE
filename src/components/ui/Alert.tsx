import React from "react";
import { AlertCircle, CheckCircle2, Info } from "lucide-react";

type AlertVariant = "success" | "error" | "info";

export function Alert({
  variant,
  title,
  children,
  className = "",
}: {
  variant: AlertVariant;
  title?: string;
  children: React.ReactNode;
  className?: string;
}) {
  const styles: Record<AlertVariant, string> = {
    success:
      "border-emerald-200 bg-emerald-50/90 text-emerald-950 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-100",
    error:
      "animate-shake border-red-200 bg-red-50/90 text-red-950 dark:border-red-800/60 dark:bg-red-950/40 dark:text-red-100",
    info:
      "border-[#356AE6]/25 bg-[#356AE6]/5 text-[#111827] dark:border-[#4B7FF0]/40 dark:bg-[#4B7FF0]/10 dark:text-[#F4F6FA]",
  };

  const iconColor: Record<AlertVariant, string> = {
    success: "text-emerald-600 dark:text-emerald-400",
    error: "text-red-600 dark:text-red-400",
    info: "text-[#356AE6] dark:text-[#8FB0FF]",
  };

  const Icon =
    variant === "success" ? CheckCircle2 : variant === "error" ? AlertCircle : Info;

  return (
    <div
      role={variant === "error" ? "alert" : "status"}
      aria-live={variant === "error" ? "assertive" : "polite"}
      className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-sm ${styles[variant]} ${className}`}
    >
      <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${iconColor[variant]}`} aria-hidden="true" />
      <div className="min-w-0 flex-1">
        {title ? <p className="font-semibold">{title}</p> : null}
        <div className={title ? "mt-0.5 text-xs opacity-90" : ""}>{children}</div>
      </div>
    </div>
  );
}
