"use client";

import React, { createContext, useCallback, useContext, useMemo, useState } from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";

type ToastVariant = "success" | "error" | "info";

interface ToastItem {
  id: string;
  variant: ToastVariant;
  title: string;
  description?: string;
}

interface ToastContextValue {
  success: (title: string, description?: string) => void;
  error: (title: string, description?: string) => void;
  info: (title: string, description?: string) => void;
}

const ToastContext = createContext<ToastContextValue | undefined>(undefined);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const push = useCallback(
    (variant: ToastVariant, title: string, description?: string) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, variant, title, description }]);
      setTimeout(() => dismiss(id), 4500);
    },
    [dismiss]
  );

  const success = useCallback((title: string, description?: string) => push("success", title, description), [push]);
  const error = useCallback((title: string, description?: string) => push("error", title, description), [push]);
  const info = useCallback((title: string, description?: string) => push("info", title, description), [push]);

  const value = useMemo<ToastContextValue>(
    () => ({ success, error, info }),
    [success, error, info]
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        aria-label="Notifications"
        className="pointer-events-none fixed top-4 right-4 left-4 z-50 flex flex-col gap-2.5 sm:left-auto sm:w-96"
      >
        {toasts.map((t) => {
          const isSuccess = t.variant === "success";
          const isError = t.variant === "error";
          return (
            <div
              key={t.id}
              role={isError ? "alert" : "status"}
              className="animate-morph pointer-events-auto flex items-start gap-3 rounded-xl border border-[#E2E7EF] bg-white p-3.5 shadow-[0_12px_32px_-8px_rgba(17,24,39,0.18)] dark:border-[#374868] dark:bg-[#243047] dark:shadow-[0_14px_36px_-8px_rgba(0,0,0,0.55)]"
            >
              <span
                className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                  isSuccess
                    ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400"
                    : isError
                      ? "bg-red-50 text-red-600 dark:bg-red-500/15 dark:text-red-400"
                      : "bg-[#356AE6]/10 text-[#356AE6] dark:bg-[#4B7FF0]/20 dark:text-[#8FB0FF]"
                }`}
              >
                {isSuccess ? (
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                ) : isError ? (
                  <AlertCircle className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Info className="h-4 w-4" aria-hidden="true" />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-[#111827] dark:text-[#F8FAFC]">
                  {t.title}
                </p>
                {t.description ? (
                  <p className="mt-0.5 text-xs leading-relaxed text-[#697586] dark:text-[#A9B9D4]">
                    {t.description}
                  </p>
                ) : null}
              </div>
              <button
                type="button"
                onClick={() => dismiss(t.id)}
                aria-label="Dismiss notification"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[#697586] transition-colors hover:bg-[#EDF1F7] hover:text-[#111827] dark:text-[#A9B9D4] dark:hover:bg-[#141C2B] dark:hover:text-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast must be used within ToastProvider");
  }
  return ctx;
}
