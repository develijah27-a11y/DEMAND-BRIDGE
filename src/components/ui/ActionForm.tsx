"use client";

import React, { createContext, useContext, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { ActionResult } from "@/lib/errors";
import { runSafeSubmission } from "@/lib/submission";
import { Button, type ButtonSize, type ButtonVariant } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";

const PendingContext = createContext(false);

export function ActionForm({
  action,
  successTitle,
  successDescription,
  resetOnSuccess = false,
  confirmTitle = "Confirm action",
  confirmMessage,
  confirmLabel = "Confirm",
  confirmVariant = "danger",
  className,
  children,
}: {
  action: (formData: FormData) => Promise<ActionResult<unknown>>;
  successTitle: string;
  successDescription?: string;
  resetOnSuccess?: boolean;
  confirmTitle?: string;
  confirmMessage?: string;
  confirmLabel?: string;
  confirmVariant?: "primary" | "danger";
  className?: string;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const toast = useToast();
  const formRef = useRef<HTMLFormElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pendingFormDataRef = useRef<FormData | null>(null);
  const [pending, setPending] = useState(false);

  async function executeAction(formData: FormData) {
    if (pending) return;
    setPending(true);
    try {
      const outcome = await runSafeSubmission(() => action(formData));
      if (outcome.status === "offline") {
        toast.error("You are offline", outcome.error);
        return;
      }
      if (outcome.status === "outcome_unknown") {
        toast.info("Confirming status", outcome.error);
        router.refresh();
        return;
      }
      if (outcome.status !== "success") {
        toast.error("Action failed", outcome.error);
        return;
      }

      toast.success(successTitle, successDescription);
      if (resetOnSuccess) {
        formRef.current?.reset();
      }
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending) return;
    const formData = new FormData(e.currentTarget);

    if (confirmMessage) {
      if (dialogRef.current && typeof dialogRef.current.showModal === "function") {
        pendingFormDataRef.current = formData;
        if (!dialogRef.current.open) {
          dialogRef.current.showModal();
        }
        return;
      }
      if (typeof window !== "undefined" && !window.confirm(confirmMessage)) {
        return;
      }
    }

    void executeAction(formData);
  }

  function handleCancelConfirm() {
    pendingFormDataRef.current = null;
    dialogRef.current?.close();
  }

  function handleApproveConfirm() {
    const formData = pendingFormDataRef.current;
    pendingFormDataRef.current = null;
    dialogRef.current?.close();
    if (formData) {
      void executeAction(formData);
    }
  }

  return (
    <PendingContext.Provider value={pending}>
      <form ref={formRef} onSubmit={handleSubmit} className={className}>
        {children}
      </form>
      {confirmMessage ? (
        <dialog
          ref={dialogRef}
          className="db-confirm-dialog m-auto w-[calc(100%-2rem)] max-w-md rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-popover)] p-0 text-[var(--text-primary)] shadow-[var(--glass-shadow)]"
          onClick={(e) => {
            if (e.target === dialogRef.current) handleCancelConfirm();
          }}
          aria-labelledby="db-confirm-title"
        >
          <div className="space-y-4 p-5">
            <div>
              <h2 id="db-confirm-title" className="text-base font-semibold text-[var(--text-primary)]">
                {confirmTitle}
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">
                {confirmMessage}
              </p>
            </div>
            <div className="flex flex-wrap justify-end gap-2 border-t border-[var(--border-subtle)] pt-4">
              <Button type="button" variant="outline" size="sm" onClick={handleCancelConfirm}>
                Cancel
              </Button>
              <Button
                type="button"
                variant={confirmVariant}
                size="sm"
                loading={pending}
                onClick={handleApproveConfirm}
              >
                {confirmLabel}
              </Button>
            </div>
          </div>
        </dialog>
      ) : null}
    </PendingContext.Provider>
  );
}

export function ActionSubmitButton({
  children,
  variant = "primary",
  size = "md",
  className,
}: {
  children: React.ReactNode;
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
}) {
  const pending = useContext(PendingContext);
  return (
    <Button
      type="submit"
      variant={variant}
      size={size}
      loading={pending}
      className={className}
    >
      {children}
    </Button>
  );
}
