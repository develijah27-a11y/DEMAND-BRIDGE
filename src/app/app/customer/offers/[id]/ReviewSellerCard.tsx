"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Star } from "lucide-react";
import { submitSellerReviewAction } from "@/modules/reviews/actions";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { FieldLabel, Textarea } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";

export function ReviewSellerCard({
  quotationId,
  businessName,
  existingRating,
  existingComment,
}: {
  quotationId: string;
  businessName: string;
  existingRating?: number | null;
  existingComment?: string | null;
}) {
  const router = useRouter();
  const toast = useToast();
  const [rating, setRating] = useState<number>(existingRating ?? 5);
  const [comment, setComment] = useState<string>(existingComment ?? "");
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(Boolean(existingRating));
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await submitSellerReviewAction({
        quotationId,
        rating,
        comment,
      });
      if (!res.ok) {
        setError(res.error);
        toast.error("Could not save review", res.error);
        return;
      }
      setSubmitted(true);
      toast.success("Review published!", `Thank you for rating ${businessName}.`);
      router.refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to save review.";
      setError(msg);
      toast.error("Review failed", msg);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">
          {submitted ? `Your Verified Review for ${businessName}` : `Rate ${businessName}`}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          {error ? <Alert variant="error">{error}</Alert> : null}

          <div>
            <p className="mb-2 text-xs font-medium text-[var(--text-secondary)]">
              How was the product quality, pricing, and delivery?
            </p>
            <div className="flex items-center gap-1.5" role="radiogroup" aria-label="Star rating">
              {[1, 2, 3, 4, 5].map((star) => {
                const active = star <= rating;
                return (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(star)}
                    aria-label={`${star} star${star === 1 ? "" : "s"}`}
                    aria-pressed={active}
                    className="rounded-lg p-1.5 transition-transform hover:scale-110"
                  >
                    <Star
                      className={`h-6 w-6 ${
                        active
                          ? "fill-[#F59E0B] text-[#F59E0B]"
                          : "text-[var(--border-subtle)] dark:text-slate-600"
                      }`}
                    />
                  </button>
                );
              })}
              <span className="ml-2 text-sm font-semibold text-[var(--text-primary)]">
                {rating} / 5
              </span>
            </div>
          </div>

          <div>
            <FieldLabel htmlFor="review-comment">Short Feedback (Optional)</FieldLabel>
            <Textarea
              id="review-comment"
              placeholder="Share how your experience was so future buyers can choose with confidence."
              value={comment}
              onChange={(e) => setComment(e.target.value)}
            />
          </div>

          <Button type="submit" loading={loading}>
            {submitted ? "Update Verified Review" : "Submit Verified Review"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
