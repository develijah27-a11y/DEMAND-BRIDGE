"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, Plus, Trash2 } from "lucide-react";
import { submitQuotationAction } from "@/modules/quotations/actions";
import { uploadValidatedFile, type UploadedFileRef } from "@/lib/upload";
import { encodeQuotationNotes } from "@/lib/quotation-photos";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { FieldLabel, Input, Select, Textarea } from "@/components/ui/Input";
import { Alert } from "@/components/ui/Alert";
import { useToast } from "@/components/ui/Toast";
import { formatUGX } from "@/lib/utils";

interface LineItem {
  item_name: string;
  description: string;
  quantity: number;
  unit: string;
  unit_price_ugx: number;
}

const TIMELINE_OPTIONS = [
  { value: "Same day (within 24 hours)", maxDays: 1 },
  { value: "1–2 days", maxDays: 2 },
  { value: "2–3 days", maxDays: 3 },
  { value: "4–5 days", maxDays: 5 },
  { value: "Within 1 week", maxDays: 7 },
  { value: "Within 2 weeks", maxDays: 14 },
  { value: "Within 1 month", maxDays: 30 },
];

export function QuotationBuilder({
  leadId,
  defaultTitle,
  customerDeadlineDate,
  requestType,
}: {
  leadId: string;
  defaultTitle?: string;
  customerDeadlineDate?: string | null;
  requestType?: string | null;
}) {
  const router = useRouter();
  const toast = useToast();
  const isService = requestType === "service";

  const todayIso = new Date().toISOString().slice(0, 10);
  const hasFutureDeadline = Boolean(customerDeadlineDate && customerDeadlineDate >= todayIso);
  const daysUntilDeadline =
    hasFutureDeadline && customerDeadlineDate
      ? Math.max(1, Math.ceil((new Date(customerDeadlineDate).getTime() - Date.now()) / 86400_000))
      : null;

  const allowedTimelines = daysUntilDeadline
    ? TIMELINE_OPTIONS.filter((o) => o.maxDays <= daysUntilDeadline)
    : TIMELINE_OPTIONS;
  const timelineChoices = allowedTimelines.length > 0 ? allowedTimelines : [TIMELINE_OPTIONS[0]];

  const [title, setTitle] = useState(defaultTitle ? `Offer: ${defaultTitle}` : "Price Quote");
  const [description, setDescription] = useState("");
  const [includeDeliveryFee, setIncludeDeliveryFee] = useState(false);
  const [deliveryFee, setDeliveryFee] = useState("0");
  const [includeLabourFee, setIncludeLabourFee] = useState(isService);
  const [labourFee, setLabourFee] = useState("0");
  const [deliveryTimeline, setDeliveryTimeline] = useState(
    timelineChoices[Math.min(1, timelineChoices.length - 1)].value
  );
  const [validUntil, setValidUntil] = useState(
    hasFutureDeadline && customerDeadlineDate
      ? customerDeadlineDate
      : new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 10)
  );
  const [showExtra, setShowExtra] = useState(false);
  const [warranty, setWarranty] = useState("");
  const [photos, setPhotos] = useState<UploadedFileRef[]>([]);
  const [uploading, setUploading] = useState(false);
  const [items, setItems] = useState<LineItem[]>([
    { item_name: defaultTitle || "", description: "", quantity: 1, unit: "unit", unit_price_ugx: 0 },
  ]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const effectiveDeliveryFee = includeDeliveryFee ? Number(deliveryFee || 0) : 0;
  const effectiveLabourFee = includeLabourFee ? Number(labourFee || 0) : 0;
  const subtotal = items.reduce((s, i) => s + Math.round(i.quantity * i.unit_price_ugx), 0);
  const total = subtotal + effectiveDeliveryFee + effectiveLabourFee;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (total <= 0) {
      const msg = "Please enter your price for at least one item before sending.";
      setError(msg);
      toast.error("Price required", msg);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await submitQuotationAction({
        lead_id: leadId,
        title,
        description: description.trim() || `${items.map((i) => i.item_name).join(", ")}`,
        delivery_fee_ugx: effectiveDeliveryFee,
        labour_fee_ugx: effectiveLabourFee,
        availability_summary: isService ? "Available as scheduled" : "In stock / Ready",
        delivery_timeline: deliveryTimeline,
        warranty_terms: warranty.trim() || null,
        conditions: null,
        additional_notes: encodeQuotationNotes(description, isService ? [] : photos),
        valid_until: validUntil,
        items,
      });

      if (!res.ok) {
        setError(res.error);
        toast.error("Could not send price quote", res.error);
        return;
      }

      toast.success("Price quote sent!", "The customer can now review your offer and confirm purchase.");
      router.push("/app/business/quotations");
      router.refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to send price quote.";
      setError(msg);
      toast.error("Submission failed", msg);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Enter Your Price &amp; Delivery Time</CardTitle>
      </CardHeader>
      <CardContent>
        {error ? (
          <Alert variant="error" className="mb-4">
            {error}
          </Alert>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Products or Services Pricing */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-sm font-semibold text-[var(--text-primary)]">
                  {isService ? "Service & Price" : "Products & Prices"}
                </span>
                <p className="text-xs text-[var(--text-muted)]">
                  Enter what you are offering and your price in UGX. Click Add Another Item if quoting multiple items.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  setItems([
                    ...items,
                    { item_name: "", description: "", quantity: 1, unit: "unit", unit_price_ugx: 0 },
                  ])
                }
              >
                <Plus className="h-3.5 w-3.5" /> Add Another Item
              </Button>
            </div>

            {items.map((item, idx) => (
              <div key={idx} className="grid gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/40 p-3 sm:grid-cols-12">
                <div className="sm:col-span-5">
                  <FieldLabel htmlFor={`item-name-${idx}`}>Product or service</FieldLabel>
                  <Input
                    id={`item-name-${idx}`}
                    required
                    placeholder={isService ? "e.g. Solar installation" : "e.g. Dell Latitude 5420"}
                    value={item.item_name}
                    onChange={(e) => {
                      const next = [...items];
                      next[idx].item_name = e.target.value;
                      setItems(next);
                    }}
                  />
                </div>
                <div className="sm:col-span-2">
                  <FieldLabel htmlFor={`item-qty-${idx}`}>Qty</FieldLabel>
                  <Input
                    id={`item-qty-${idx}`}
                    type="number"
                    min="0.01"
                    step="0.01"
                    required
                    value={item.quantity}
                    onChange={(e) => {
                      const next = [...items];
                      next[idx].quantity = Number(e.target.value);
                      setItems(next);
                    }}
                  />
                </div>
                <div className="sm:col-span-4">
                  <FieldLabel htmlFor={`item-price-${idx}`}>Price each (UGX)</FieldLabel>
                  <Input
                    id={`item-price-${idx}`}
                    type="number"
                    min="0"
                    required
                    placeholder="e.g. 1200000"
                    value={item.unit_price_ugx || ""}
                    onChange={(e) => {
                      const next = [...items];
                      next[idx].unit_price_ugx = Number(e.target.value);
                      setItems(next);
                    }}
                  />
                </div>
                <div className="flex items-end justify-end sm:col-span-1">
                  {items.length > 1 ? (
                    <button
                      type="button"
                      onClick={() => setItems(items.filter((_, i) => i !== idx))}
                      aria-label="Remove item"
                      className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>

          {/* Product Photos — Only for Goods (not services) */}
          {!isService ? (
            <div className="rounded-xl border border-[var(--border-subtle)] p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-medium text-[var(--text-primary)]">
                    Product Photos (Optional)
                  </p>
                  <p className="text-xs text-[var(--text-muted)]">
                    Add up to 4 real photos of the product so the customer can see what they are buying.
                  </p>
                </div>
                <label
                  htmlFor="quote-photos"
                  className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                >
                  <Camera className="h-4 w-4 text-[#356AE6] dark:text-[#8FB0FF]" />
                  <span>{uploading ? "Uploading..." : "Add Photo"}</span>
                </label>
                <input
                  id="quote-photos"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  disabled={uploading || photos.length >= 4}
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    setUploading(true);
                    setError(null);
                    try {
                      const uploaded = await uploadValidatedFile(file, "quotation_photo");
                      setPhotos((prev) => [...prev.slice(0, 3), uploaded]);
                      toast.success("Photo added", `${uploaded.file_name} attached to your offer.`);
                    } catch (err) {
                      const msg = err instanceof Error ? err.message : "Photo upload failed.";
                      setError(msg);
                      toast.error("Upload failed", msg);
                    } finally {
                      setUploading(false);
                      e.target.value = "";
                    }
                  }}
                  className="sr-only"
                />
              </div>

              {photos.length > 0 ? (
                <div className="flex flex-wrap gap-2 pt-1">
                  {photos.map((p, i) => (
                    <span
                      key={`${p.storage_path}-${i}`}
                      className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                    >
                      {p.file_name}
                      <button
                        type="button"
                        onClick={() => setPhotos((prev) => prev.filter((_, idx) => idx !== i))}
                        className="text-red-600 hover:underline dark:text-red-400"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}

          {/* Optional Delivery & Labour Fees */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-[var(--border-subtle)] p-3.5 space-y-2">
              <label className="flex items-center gap-2 text-sm font-medium text-[var(--text-primary)]">
                <input
                  type="checkbox"
                  checked={includeDeliveryFee}
                  onChange={(e) => setIncludeDeliveryFee(e.target.checked)}
                  className="h-4 w-4 rounded"
                />
                Add Delivery Fee (Optional)
              </label>
              <p className="text-xs text-[var(--text-muted)]">
                Leave unchecked if customer picks up from your shop or delivery is free.
              </p>
              {includeDeliveryFee ? (
                <Input
                  id="dfee"
                  type="number"
                  min="0"
                  placeholder="Delivery fee in UGX"
                  value={deliveryFee}
                  onChange={(e) => setDeliveryFee(e.target.value)}
                />
              ) : null}
            </div>

            <div className="rounded-xl border border-[var(--border-subtle)] p-3.5 space-y-2">
              <label className="flex items-center gap-2 text-sm font-medium text-[var(--text-primary)]">
                <input
                  type="checkbox"
                  checked={includeLabourFee}
                  onChange={(e) => setIncludeLabourFee(e.target.checked)}
                  className="h-4 w-4 rounded"
                />
                Add Labour / Installation Fee (Optional)
              </label>
              <p className="text-xs text-[var(--text-muted)]">
                Only for services or items that require setup or installation.
              </p>
              {includeLabourFee ? (
                <Input
                  id="lfee"
                  type="number"
                  min="0"
                  placeholder="Labour fee in UGX"
                  value={labourFee}
                  onChange={(e) => setLabourFee(e.target.value)}
                />
              ) : null}
            </div>
          </div>

          {/* Delivery Time & Offer Expiry */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="timeline" required>Delivery / Completion Time</FieldLabel>
              <Select
                id="timeline"
                required
                value={deliveryTimeline}
                onChange={(e) => setDeliveryTimeline(e.target.value)}
              >
                {timelineChoices.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.value}
                  </option>
                ))}
              </Select>
              {hasFutureDeadline && customerDeadlineDate ? (
                <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                  Customer deadline: {customerDeadlineDate} ({daysUntilDeadline} day{daysUntilDeadline === 1 ? "" : "s"} left)
                </p>
              ) : null}
            </div>

            <div>
              <FieldLabel htmlFor="valid" required>Offer Valid Until</FieldLabel>
              <Input
                id="valid"
                type="date"
                required
                min={todayIso}
                max={hasFutureDeadline && customerDeadlineDate ? customerDeadlineDate : undefined}
                value={validUntil}
                onChange={(e) => setValidUntil(e.target.value)}
              />
              {hasFutureDeadline ? (
                <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                  Matched to the customer&apos;s deadline.
                </p>
              ) : null}
            </div>
          </div>

          {/* Short Note */}
          <div>
            <FieldLabel htmlFor="qdesc">Short Note to Customer (Optional)</FieldLabel>
            <Textarea
              id="qdesc"
              placeholder="Any extra details, e.g. brand condition, pickup shop location, or what is included."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          {/* Optional extra fields collapsed by default */}
          <div>
            <button
              type="button"
              onClick={() => setShowExtra((v) => !v)}
              className="text-xs font-medium text-[#356AE6] hover:underline dark:text-[#8FB0FF]"
            >
              {showExtra ? "Hide extra fields" : "+ Edit offer title or warranty (optional)"}
            </button>
            {showExtra ? (
              <div className="mt-3 grid gap-4 sm:grid-cols-2">
                <div>
                  <FieldLabel htmlFor="qtitle">Offer Title</FieldLabel>
                  <Input id="qtitle" value={title} onChange={(e) => setTitle(e.target.value)} />
                </div>
                <div>
                  <FieldLabel htmlFor="warranty">Warranty (Optional)</FieldLabel>
                  <Input
                    id="warranty"
                    placeholder="e.g. 6 months warranty"
                    value={warranty}
                    onChange={(e) => setWarranty(e.target.value)}
                  />
                </div>
              </div>
            ) : null}
          </div>

          <div className="flex items-center justify-between rounded-xl border border-[#356AE6]/25 bg-[#356AE6]/5 p-4 dark:bg-[#4B7FF0]/10">
            <span className="text-sm font-medium text-[var(--text-secondary)]">Total Price to Customer</span>
            <span className="text-2xl font-bold tabular-nums text-[var(--text-primary)]">
              {formatUGX(total)}
            </span>
          </div>

          <Button type="submit" loading={loading || uploading} className="w-full h-11 text-sm font-semibold">
            Send Price Quote to Customer
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
