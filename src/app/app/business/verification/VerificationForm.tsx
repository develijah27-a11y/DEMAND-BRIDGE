"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Clock, FileCheck2, ShieldCheck, Upload } from "lucide-react";
import { uploadValidatedFile } from "@/lib/upload";
import { submitVerificationDocumentsAction } from "@/modules/merchants/actions";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { useToast } from "@/components/ui/Toast";

type DocItem = { storage_path: string; file_name: string; mime_type: string };

export function VerificationForm({
  businessName,
  verificationStatus,
  verificationNotes,
  existingDocs,
  justRegistered,
}: {
  businessName: string;
  verificationStatus: string;
  verificationNotes: string | null;
  existingDocs: DocItem[];
  justRegistered: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const [docs, setDocs] = useState<DocItem[]>(existingDocs);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const isVerified = verificationStatus === "verified";
  const isRejected = verificationStatus === "rejected";

  async function handleSubmitDocs() {
    if (docs.length === 0) {
      const msg = "Please upload at least one business document (Certificate, TIN, Trading License, or ID).";
      setFeedback({ type: "error", text: msg });
      toast.error("Document required", msg);
      return;
    }

    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await submitVerificationDocumentsAction(docs);
      if (!res.ok) {
        setFeedback({ type: "error", text: res.error });
        toast.error("Submission failed", res.error);
        return;
      }
      const msg =
        "Your business profile and verification documents have been submitted. Verification takes 1 to 3 business days.";
      setFeedback({ type: "success", text: msg });
      toast.success("Verification submitted", "Expected review time: 1–3 business days.");
      router.refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not submit documents.";
      setFeedback({ type: "error", text: msg });
      toast.error("Submission failed", msg);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      {justRegistered ? (
        <Alert variant="success" title="Business profile saved successfully">
          Next step: upload your verification documents below. Our team reviews new businesses within{" "}
          <strong>1 to 3 business days</strong>.
        </Alert>
      ) : null}

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-[#356AE6] dark:text-[#8FB0FF]" />
              <span>Verification Status — {businessName}</span>
            </CardTitle>
            <Badge
              tone={
                isVerified ? "success" : isRejected ? "danger" : "warning"
              }
            >
              {isVerified
                ? "Verified Business"
                : isRejected
                  ? "Action Needed"
                  : "Pending Review"}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-start gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4 text-sm">
            <Clock className="mt-0.5 h-5 w-5 shrink-0 text-[#356AE6] dark:text-[#8FB0FF]" />
            <div>
              <p className="font-semibold text-[var(--text-primary)]">
                How long does verification take?
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                Our team reviews every business within <strong>1 to 3 business days</strong>. Once verified, you will receive a notification and start receiving matching customer orders.
              </p>
            </div>
          </div>

          {isRejected && verificationNotes ? (
            <Alert variant="error" title="Reviewer feedback">
              {verificationNotes}
            </Alert>
          ) : null}

          {feedback ? (
            <Alert variant={feedback.type}>{feedback.text}</Alert>
          ) : null}

          <div className="space-y-3">
            <label
              htmlFor="verify-upload"
              className="block text-sm font-medium text-[var(--text-primary)]"
            >
              Upload Business Documents (Certificate of Incorporation, Trading License, TIN, or National ID — max 5 MB each)
            </label>
            <div className="flex flex-wrap items-center gap-3">
              <label
                htmlFor="verify-upload"
                className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5 text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
              >
                <Upload className="h-4 w-4 text-[#356AE6] dark:text-[#8FB0FF]" />
                <span>{uploading ? "Uploading..." : "Choose Document"}</span>
              </label>
              <input
                id="verify-upload"
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                disabled={uploading}
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  setUploading(true);
                  setFeedback(null);
                  try {
                    const uploaded = await uploadValidatedFile(file, "merchant_verification");
                    setDocs((prev) => [
                      ...prev,
                      {
                        storage_path: uploaded.storage_path,
                        file_name: uploaded.file_name,
                        mime_type: uploaded.mime_type,
                      },
                    ]);
                    toast.success("Document attached", `${uploaded.file_name} is ready to submit.`);
                  } catch (err) {
                    const msg = err instanceof Error ? err.message : "Upload failed.";
                    setFeedback({ type: "error", text: msg });
                    toast.error("Upload failed", msg);
                  } finally {
                    setUploading(false);
                    e.target.value = "";
                  }
                }}
                className="sr-only"
              />
            </div>

            {docs.length > 0 ? (
              <ul className="space-y-2 pt-2">
                {docs.map((d, i) => (
                  <li
                    key={`${d.storage_path}-${i}`}
                    className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs"
                  >
                    <span className="flex items-center gap-2 font-medium text-[var(--text-primary)]">
                      <FileCheck2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                      {d.file_name}
                    </span>
                    <button
                      type="button"
                      onClick={() => setDocs((prev) => prev.filter((_, idx) => idx !== i))}
                      className="text-xs font-medium text-red-600 hover:underline dark:text-red-400"
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-[var(--text-muted)]">
                No verification documents attached yet.
              </p>
            )}
          </div>

          <div className="pt-2">
            <Button
              type="button"
              onClick={handleSubmitDocs}
              loading={submitting || uploading}
            >
              Submit Documents for Verification
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
