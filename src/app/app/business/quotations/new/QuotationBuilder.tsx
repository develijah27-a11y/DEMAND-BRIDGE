"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { submitQuotationAction } from "@/modules/quotations/actions";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { FieldLabel, Input, Textarea } from "@/components/ui/Input";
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

export function QuotationBuilder({ leadId, defaultTitle }: { leadId: string; defaultTitle?: string }) {
  const router = useRouter();
  const toast = useToast();
  const [title, setTitle] = useState(defaultTitle ? `Quotation: ${defaultTitle}` : "");
  const [description, setDescription] = useState("");
  const [deliveryFee, setDeliveryFee] = useState("0");
  const [labourFee, setLabourFee] = useState("0");
  const [availability, setAvailability] = useState("In stock / Ready immediately");
  const [deliveryTimeline, setDeliveryTimeline] = useState("2–3 business days");
  const [warranty, setWarranty] = useState("");
  const [conditions, setConditions] = useState("");
  const [validUntil, setValidUntil] = useState(
    new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 10)
  );
  const [items, setItems] = useState<LineItem[]>([
    { item_name: "", description: "", quantity: 1, unit: "unit", unit_price_ugx: 0 },
  ]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const subtotal = items.reduce((s, i) => s + Math.round(i.quantity * i.unit_price_ugx), 0);
  const total = subtotal + Number(deliveryFee || 0) + Number(labourFee || 0);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await submitQuotationAction({
        lead_id: leadId,
        title,
        description,
        delivery_fee_ugx: Number(deliveryFee || 0),
        labour_fee_ugx: Number(labourFee || 0),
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
            <FieldLabel htmlFor="qtitle" required>Quotation Title</FieldLabel>
            <Input id="qtitle" required value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div>
            <FieldLabel htmlFor="qdesc" required>Scope &amp; Summary</FieldLabel>
            <Textarea id="qdesc" required value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-[var(--text-primary)]">Line Items</span>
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
                <Plus className="h-3.5 w-3.5" /> Add Item
              </Button>
            </div>

            {items.map((item, idx) => (
              <div key={idx} className="grid gap-2 rounded-md border border-[var(--border-subtle)] p-3 sm:grid-cols-12">
                <div className="sm:col-span-5">
                  <Input
                    required
                    placeholder="Item or service name"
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
                    placeholder="Unit price (UGX)"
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
            <div>
              <FieldLabel htmlFor="dfee">Delivery Fee (UGX)</FieldLabel>
              <Input id="dfee" type="number" min="0" value={deliveryFee} onChange={(e) => setDeliveryFee(e.target.value)} />
            </div>
            <div>
              <FieldLabel htmlFor="lfee">Labour / Installation Fee (UGX)</FieldLabel>
              <Input id="lfee" type="number" min="0" value={labourFee} onChange={(e) => setLabourFee(e.target.value)} />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <FieldLabel htmlFor="avail" required>Availability</FieldLabel>
              <Input id="avail" required value={availability} onChange={(e) => setAvailability(e.target.value)} />
            </div>
            <div>
              <FieldLabel htmlFor="timeline" required>Delivery Timeline</FieldLabel>
              <Input id="timeline" required value={deliveryTimeline} onChange={(e) => setDeliveryTimeline(e.target.value)} />
            </div>
            <div>
              <FieldLabel htmlFor="valid" required>Valid Until</FieldLabel>
              <Input id="valid" type="date" required value={validUntil} onChange={(e) => setValidUntil(e.target.value)} />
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
