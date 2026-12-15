"use client";

import React, { createContext, useContext, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { ActionResult } from "@/lib/errors";
import { runSafeSubmission } from "@/lib/submission";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";

const PendingContext = createContext(false);

export function ActionForm({
  action,
  successTitle,
  successDescription,
  resetOnSuccess = false,
  className,
  children,
}: {
  action: (formData: FormData) => Promise<ActionResult<unknown>>;
  successTitle: string;
  successDescription?: string;
  resetOnSuccess?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const toast = useToast();
  const formRef = useRef<HTMLFormElement>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending) return;
    setPending(true);
    try {
      const formData = new FormData(e.currentTarget);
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

  return (
    <PendingContext.Provider value={pending}>
      <form ref={formRef} onSubmit={handleSubmit} className={className}>
        {children}
      </form>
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
  variant?: "primary" | "secondary" | "outline" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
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
