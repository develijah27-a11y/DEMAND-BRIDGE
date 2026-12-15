"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { submitQuotationAction } from "@/modules/quotations/actions";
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
  const todayIso = new Date().toISOString().slice(0, 10);
  const hasFutureDeadline = Boolean(customerDeadlineDate && customerDeadlineDate >= todayIso);
  const daysUntilDeadline = hasFutureDeadline && customerDeadlineDate
    ? Math.max(1, Math.ceil((new Date(customerDeadlineDate).getTime() - Date.now()) / 86400_000))
    : null;

  const allowedTimelines = daysUntilDeadline
    ? TIMELINE_OPTIONS.filter((o) => o.maxDays <= daysUntilDeadline)
    : TIMELINE_OPTIONS;
  const timelineChoices = allowedTimelines.length > 0 ? allowedTimelines : [TIMELINE_OPTIONS[0]];

  const [title, setTitle] = useState(defaultTitle ? `Price Quote: ${defaultTitle}` : "");
  const [description, setDescription] = useState("");
  const [includeDeliveryFee, setIncludeDeliveryFee] = useState(false);
  const [deliveryFee, setDeliveryFee] = useState("0");
  const [includeLabourFee, setIncludeLabourFee] = useState(requestType === "service");
  const [labourFee, setLabourFee] = useState("0");
  const [availability, setAvailability] = useState("In stock / Ready now");
  const [deliveryTimeline, setDeliveryTimeline] = useState(
    timelineChoices[Math.min(1, timelineChoices.length - 1)].value
  );
  const [warranty, setWarranty] = useState("");
  const [conditions, setConditions] = useState("");
  const [validUntil, setValidUntil] = useState(
    hasFutureDeadline && customerDeadlineDate
      ? customerDeadlineDate
      : new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 10)
  );
  const [items, setItems] = useState<LineItem[]>([
    { item_name: "", description: "", quantity: 1, unit: "unit", unit_price_ugx: 0 },
  ]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const effectiveDeliveryFee = includeDeliveryFee ? Number(deliveryFee || 0) : 0;
  const effectiveLabourFee = includeLabourFee ? Number(labourFee || 0) : 0;
  const subtotal = items.reduce((s, i) => s + Math.round(i.quantity * i.unit_price_ugx), 0);
  const total = subtotal + effectiveDeliveryFee + effectiveLabourFee;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await submitQuotationAction({
        lead_id: leadId,
        title,
        description,
        delivery_fee_ugx: effectiveDeliveryFee,
        labour_fee_ugx: effectiveLabourFee,
        availability_summary: availability,
        delivery_timeline: deliveryTimeline,
        warranty_terms: warranty || null,
        conditions: conditions || null,
        valid_until: validUntil,
        items,
      });

      if (!res.ok) {
        setError(res.error);
        toast.error("Could not submit quotation", res.error);
        return;
      }

      toast.success("Quotation submitted", "The customer can now compare your offer.");
      router.push("/app/business/quotations");
      router.refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to submit quotation.";
      setError(msg);
      toast.error("Submission failed", msg);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Build Structured Quotation</CardTitle>
      </CardHeader>
      <CardContent>
        {error ? (
          <Alert variant="error" className="mb-4">
            {error}
          </Alert>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <FieldLabel htmlFor="qtitle" required>Offer Title</FieldLabel>
            <Input id="qtitle" required value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div>
            <FieldLabel htmlFor="qdesc" required>Offer Details</FieldLabel>
            <Textarea
              id="qdesc"
              required
              placeholder="Describe what you are offering (brand, model, condition, or what work is included)."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-sm font-medium text-[var(--text-primary)]">
                  Products or Services You Are Pricing
                </span>
                <p className="text-xs text-[var(--text-muted)]">
                  List each item or service and its price. Click Add Another Item if the customer asked for more than one thing.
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
              <div key={idx} className="grid gap-2 rounded-md border border-[var(--border-subtle)] p-3 sm:grid-cols-12">
                <div className="sm:col-span-5">
                  <Input
                    required
                    placeholder="Product or service name (e.g. Dell Latitude 5420)"
                    value={item.item_name}
                    onChange={(e) => {
                      const next = [...items];
                      next[idx].item_name = e.target.value;
                      setItems(next);
                    }}
                  />
                </div>
                <div className="sm:col-span-2">
                  <Input
                    type="number"
                    min="0.01"
                    step="0.01"
                    required
                    placeholder="Qty"
                    value={item.quantity}
                    onChange={(e) => {
                      const next = [...items];
                      next[idx].quantity = Number(e.target.value);
                      setItems(next);
                    }}
                  />
                </div>
                <div className="sm:col-span-4">
                  <Input
                    type="number"
                    min="0"
                    required
                    placeholder="Price each (UGX)"
                    value={item.unit_price_ugx}
                    onChange={(e) => {
                      const next = [...items];
                      next[idx].unit_price_ugx = Number(e.target.value);
                      setItems(next);
                    }}
                  />
                </div>
                <div className="flex items-center justify-end sm:col-span-1">
                  {items.length > 1 ? (
                    <button
                      type="button"
                      onClick={() => setItems(items.filter((_, i) => i !== idx))}
                      aria-label="Remove item"
                      className="text-red-600 hover:text-red-800"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-lg border border-[var(--border-subtle)] p-3.5 space-y-2.5">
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
                Leave unchecked if the customer will pick up from your shop or delivery is free.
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

            <div className="rounded-lg border border-[var(--border-subtle)] p-3.5 space-y-2.5">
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
                Only check this for services or items that need installation or setup.
              </p>
              {includeLabourFee ? (
                <Input
                  id="lfee"
                  type="number"
                  min="0"
                  placeholder="Labour / installation fee in UGX"
                  value={labourFee}
                  onChange={(e) => setLabourFee(e.target.value)}
                />
              ) : null}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <FieldLabel htmlFor="avail" required>Availability</FieldLabel>
              <Input id="avail" required value={availability} onChange={(e) => setAvailability(e.target.value)} />
            </div>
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
                  Set from customer&apos;s requested deadline.
                </p>
              ) : null}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="warranty">Warranty Terms</FieldLabel>
              <Input id="warranty" value={warranty} onChange={(e) => setWarranty(e.target.value)} />
            </div>
            <div>
              <FieldLabel htmlFor="cond">Conditions</FieldLabel>
              <Input id="cond" value={conditions} onChange={(e) => setConditions(e.target.value)} />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-md bg-[var(--bg-subtle)] p-4">
            <span className="text-sm font-medium text-[var(--text-secondary)]">Total Quoted Amount</span>
            <span className="text-xl font-semibold tabular-nums text-[var(--text-primary)]">
              {formatUGX(total)}
            </span>
          </div>

          <Button type="submit" loading={loading} className="w-full">
            Submit Quotation to Customer
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
