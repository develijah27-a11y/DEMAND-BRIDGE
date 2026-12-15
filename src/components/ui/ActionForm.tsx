"use client";

import React, { createContext, useContext, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { ActionResult } from "@/lib/errors";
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
      const res = await action(formData);
      if (!res.ok) {
        toast.error("Action failed", res.error);
        return;
      }
      toast.success(successTitle, successDescription);
      if (resetOnSuccess) {
        formRef.current?.reset();
      }
      router.refresh();
    } catch (err) {
      toast.error(
        "Action failed",
        err instanceof Error ? err.message : "Something went wrong. Please try again."
      );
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
