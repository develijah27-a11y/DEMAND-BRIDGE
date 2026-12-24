"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarClock, CheckCircle2, FileEdit, Truck } from "lucide-react";
import {
  confirmOrderScheduleAction,
  proposeOrderChangeAction,
  respondToOrderChangeAction,
  scheduleOrderFulfillmentAction,
  updateOrderProgressAction,
} from "@/modules/orders/actions";
import { runSafeSubmission } from "@/lib/submission";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { FieldLabel, Input, Select, Textarea } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";
import { formatStatusLabel } from "@/lib/status";
import { formatDate, formatUGX } from "@/lib/utils";

export interface OrderChangeItem {
  id: string;
  proposed_by: string;
  proposer_role: "customer" | "merchant";
  proposed_fulfillment_method: "pickup" | "delivery" | null;
  proposed_address: string | null;
  proposed_date: string | null;
  proposed_time_slot: string | null;
  proposed_delivery_fee_ugx: number | null;
  reason: string;
  status: "pending" | "approved" | "rejected";
  created_at: string;
}

const TIME_SLOTS = [
  "08:00 – 11:00 (Morning)",
  "11:00 – 14:00 (Midday)",
  "14:00 – 17:00 (Afternoon)",
  "17:00 – 19:00 (Evening)",
];

export function OrderCoordinationPanel({
  orderId,
  viewerRole,
  currentUserId,
  orderStatus,
  fulfillmentMethod,
  deliveryAddress,
  pickupLocation,
  scheduledDate,
  timeSlot,
  merchantConfirmed,
  acceptedDeliveryFeeUgx,
  defaultPickupLocation,
  changes,
}: {
  orderId: string;
  viewerRole: "customer" | "merchant";
  currentUserId: string;
  orderStatus: string;
  fulfillmentMethod: "pickup" | "delivery";
  deliveryAddress: string | null;
  pickupLocation: string | null;
  scheduledDate: string | null;
  timeSlot: string | null;
  merchantConfirmed: boolean;
  acceptedDeliveryFeeUgx: number;
  defaultPickupLocation?: string | null;
  changes: OrderChangeItem[];
}) {
  const router = useRouter();
  const toast = useToast();

  const [method, setMethod] = useState<"pickup" | "delivery">(fulfillmentMethod);
  const [address, setAddress] = useState(
    fulfillmentMethod === "pickup"
      ? pickupLocation || defaultPickupLocation || ""
      : deliveryAddress || ""
  );
  const [date, setDate] = useState(scheduledDate || "");
  const [slot, setSlot] = useState(timeSlot || TIME_SLOTS[0]);
  const [savingSchedule, setSavingSchedule] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [progressing, setProgressing] = useState<string | null>(null);

  const [changeOpen, setChangeOpen] = useState(false);
  const [changeMethod, setChangeMethod] = useState<"pickup" | "delivery">(fulfillmentMethod);
  const [changeAddress, setChangeAddress] = useState(deliveryAddress || pickupLocation || "");
  const [changeDate, setChangeDate] = useState(scheduledDate || "");
  const [changeSlot, setChangeSlot] = useState(timeSlot || TIME_SLOTS[0]);
  const [changeFee, setChangeFee] = useState(String(acceptedDeliveryFeeUgx));
  const [changeReason, setChangeReason] = useState("");
  const [proposing, setProposing] = useState(false);
  const [respondingId, setRespondingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isLocked = ["completed", "cancelled"].includes(orderStatus);
  const hasPendingChange = changes.some((c) => c.status === "pending");

  async function handleSaveSchedule(e: React.FormEvent) {
    e.preventDefault();
    if (savingSchedule) return;
    setSavingSchedule(true);
    setError(null);
    try {
      const outcome = await runSafeSubmission(() =>
        scheduleOrderFulfillmentAction({
          orderId,
          fulfillmentMethod: method,
          deliveryAddress: method === "delivery" ? address : undefined,
          pickupLocation: method === "pickup" ? address : undefined,
          scheduledDate: date,
          timeSlot: slot,
        })
      );
      if (outcome.status !== "success") {
        setError(outcome.error ?? "Could not save schedule.");
        toast.error("Schedule failed", outcome.error);
        return;
      }
      toast.success("Schedule saved!", "The other party has been notified.");
      router.refresh();
    } finally {
      setSavingSchedule(false);
    }
  }

  async function handleMerchantConfirm() {
    if (confirming) return;
    setConfirming(true);
    try {
      const outcome = await runSafeSubmission(() => confirmOrderScheduleAction(orderId));
      if (outcome.status !== "success") {
        toast.error("Could not confirm schedule", outcome.error);
        return;
      }
      toast.success("Schedule confirmed!", "The customer has been notified.");
      router.refresh();
    } finally {
      setConfirming(false);
    }
  }

  async function handleProgress(nextStatus: "in_progress" | "ready_for_pickup" | "out_for_delivery") {
    if (progressing) return;
    setProgressing(nextStatus);
    try {
      const outcome = await runSafeSubmission(() =>
        updateOrderProgressAction({ orderId, status: nextStatus })
      );
      if (outcome.status !== "success") {
        toast.error("Update failed", outcome.error);
        return;
      }
      toast.success("Order status updated", `Marked as ${nextStatus.replace(/_/g, " ")}.`);
      router.refresh();
    } finally {
      setProgressing(null);
    }
  }

  async function handleProposeChange(e: React.FormEvent) {
    e.preventDefault();
    if (proposing) return;
    setProposing(true);
    setError(null);
    try {
      const outcome = await runSafeSubmission(() =>
        proposeOrderChangeAction({
          orderId,
          proposedFulfillmentMethod: changeMethod,
          proposedAddress: changeAddress,
          proposedDate: changeDate || undefined,
          proposedTimeSlot: changeSlot,
          proposedDeliveryFeeUgx: Number(changeFee || 0),
          reason: changeReason,
        })
      );
      if (outcome.status !== "success") {
        setError(outcome.error ?? "Could not send change request.");
        toast.error("Proposal failed", outcome.error);
        return;
      }
      toast.success("Change proposal sent", "Waiting for the other party to approve.");
      setChangeOpen(false);
      setChangeReason("");
      router.refresh();
    } finally {
      setProposing(false);
    }
  }

  async function handleRespondChange(changeRequestId: string, decision: "approved" | "rejected") {
    if (respondingId) return;
    setRespondingId(changeRequestId);
    try {
      const outcome = await runSafeSubmission(() =>
        respondToOrderChangeAction({ changeRequestId, decision })
      );
      if (outcome.status !== "success") {
        toast.error("Could not process decision", outcome.error);
        return;
      }
      toast.success(
        decision === "approved" ? "Change approved & applied" : "Change request rejected"
      );
      router.refresh();
    } finally {
      setRespondingId(null);
    }
  }

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <CalendarClock className="h-4 w-4 text-[#DC2626] dark:text-[#EF4444]" />
              Pickup / Delivery Coordination
            </CardTitle>
            <Badge tone={merchantConfirmed ? "success" : "warning"}>
              {merchantConfirmed ? "Seller Confirmed Schedule" : "Awaiting Seller Confirmation"}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {error ? <Alert variant="error">{error}</Alert> : null}

          <div className="grid gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50 p-4 text-xs sm:grid-cols-4">
            <div>
              <span className="text-[var(--text-muted)]">Method</span>
              <p className="mt-0.5 font-semibold capitalize text-[var(--text-primary)]">
                {fulfillmentMethod}
              </p>
            </div>
            <div>
              <span className="text-[var(--text-muted)]">
                {fulfillmentMethod === "pickup" ? "Pickup Location" : "Delivery Address"}
              </span>
              <p className="mt-0.5 font-semibold text-[var(--text-primary)]">
                {(fulfillmentMethod === "pickup" ? pickupLocation : deliveryAddress) ||
                  "Not set yet"}
              </p>
            </div>
            <div>
              <span className="text-[var(--text-muted)]">Scheduled Date</span>
              <p className="mt-0.5 font-semibold text-[var(--text-primary)]">
                {scheduledDate ? formatDate(scheduledDate) : "Not scheduled"}
              </p>
            </div>
            <div>
              <span className="text-[var(--text-muted)]">Time Slot</span>
              <p className="mt-0.5 font-semibold text-[var(--text-primary)]">
                {timeSlot || "Not selected"}
              </p>
            </div>
          </div>

          {!isLocked ? (
            <form onSubmit={handleSaveSchedule} className="space-y-3 border-t border-[var(--border-subtle)] pt-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Set or Update Pickup / Delivery Schedule
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <FieldLabel htmlFor="fulfill-method">Fulfillment Method</FieldLabel>
                  <Select
                    id="fulfill-method"
                    value={method}
                    onChange={(e) => {
                      const next = e.target.value as "pickup" | "delivery";
                      setMethod(next);
                      if (next === "pickup" && !address && defaultPickupLocation) {
                        setAddress(defaultPickupLocation);
                      }
                    }}
                  >
                    <option value="delivery">Delivery to Address</option>
                    <option value="pickup">Shop Pickup</option>
                  </Select>
                </div>
                <div>
                  <FieldLabel htmlFor="fulfill-addr">
                    {method === "pickup" ? "Shop Pickup Location" : "Delivery Address"}
                  </FieldLabel>
                  <Input
                    id="fulfill-addr"
                    required={method === "delivery"}
                    placeholder={
                      method === "pickup"
                        ? defaultPickupLocation || "Merchant shop address"
                        : "District, street, or landmark"
                    }
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                  />
                </div>
                <div>
                  <FieldLabel htmlFor="fulfill-date">Preferred Date</FieldLabel>
                  <Input
                    id="fulfill-date"
                    type="date"
                    required
                    min={new Date().toISOString().slice(0, 10)}
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                  />
                </div>
                <div>
                  <FieldLabel htmlFor="fulfill-slot">Time Slot</FieldLabel>
                  <Select
                    id="fulfill-slot"
                    value={slot}
                    onChange={(e) => setSlot(e.target.value)}
                  >
                    {TIME_SLOTS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>

              <div className="flex flex-wrap gap-2.5 pt-1">
                <Button type="submit" size="sm" loading={savingSchedule}>
                  Save Pickup / Delivery Schedule
                </Button>

                {viewerRole === "merchant" && !merchantConfirmed ? (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    loading={confirming}
                    onClick={handleMerchantConfirm}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Confirm Schedule
                  </Button>
                ) : null}
              </div>
            </form>
          ) : null}

          {viewerRole === "merchant" && !isLocked ? (
            <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border-subtle)] pt-4">
              <span className="mr-2 flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)]">
                <Truck className="h-3.5 w-3.5" /> Update Status:
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                loading={progressing === "in_progress"}
                onClick={() => handleProgress("in_progress")}
              >
                Preparing Order
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                loading={progressing === "ready_for_pickup"}
                onClick={() => handleProgress("ready_for_pickup")}
              >
                Ready for Pickup
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                loading={progressing === "out_for_delivery"}
                onClick={() => handleProgress("out_for_delivery")}
              >
                Out for Delivery
              </Button>
            </div>
          ) : null}
        </CardContent>
      </Card>

      {/* Mutual Order Change Requests */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <FileEdit className="h-4 w-4 text-[#DC2626] dark:text-[#EF4444]" />
              Agreed Terms &amp; Change History
            </CardTitle>
            {!isLocked && !hasPendingChange ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setChangeOpen((v) => !v)}
              >
                {changeOpen ? "Cancel Proposal" : "Propose Term Change"}
              </Button>
            ) : null}
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {changeOpen ? (
            <form onSubmit={handleProposeChange} className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/40 p-4">
              <p className="text-xs text-[var(--text-secondary)]">
                Any change to fulfillment, schedule, address, or delivery fee requires the other party&apos;s explicit approval.
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <FieldLabel htmlFor="ch-method">Method</FieldLabel>
                  <Select
                    id="ch-method"
                    value={changeMethod}
                    onChange={(e) => setChangeMethod(e.target.value as "pickup" | "delivery")}
                  >
                    <option value="delivery">Delivery</option>
                    <option value="pickup">Shop Pickup</option>
                  </Select>
                </div>
                <div>
                  <FieldLabel htmlFor="ch-fee">Delivery Fee (UGX)</FieldLabel>
                  <Input
                    id="ch-fee"
                    type="number"
                    min="0"
                    value={changeFee}
                    onChange={(e) => setChangeFee(e.target.value)}
                  />
                </div>
                <div>
                  <FieldLabel htmlFor="ch-addr">Address / Location</FieldLabel>
                  <Input
                    id="ch-addr"
                    value={changeAddress}
                    onChange={(e) => setChangeAddress(e.target.value)}
                  />
                </div>
                <div>
                  <FieldLabel htmlFor="ch-date">New Date</FieldLabel>
                  <Input
                    id="ch-date"
                    type="date"
                    value={changeDate}
                    onChange={(e) => setChangeDate(e.target.value)}
                  />
                </div>
                <div className="sm:col-span-2">
                  <FieldLabel htmlFor="ch-slot">Time Slot</FieldLabel>
                  <Select
                    id="ch-slot"
                    value={changeSlot}
                    onChange={(e) => setChangeSlot(e.target.value)}
                  >
                    {TIME_SLOTS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="sm:col-span-2">
                  <FieldLabel htmlFor="ch-reason">Reason for Change</FieldLabel>
                  <Textarea
                    id="ch-reason"
                    required
                    minLength={5}
                    placeholder="Explain what needs to change and why..."
                    value={changeReason}
                    onChange={(e) => setChangeReason(e.target.value)}
                  />
                </div>
              </div>
              <Button type="submit" size="sm" loading={proposing}>
                Send Change Proposal for Approval
              </Button>
            </form>
          ) : null}

          {changes.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">
              No changes proposed. The original accepted quotation terms remain active.
            </p>
          ) : (
            <div className="space-y-2.5">
              {changes.map((c) => {
                const canRespond =
                  c.status === "pending" && c.proposed_by !== currentUserId;
                return (
                  <div
                    key={c.id}
                    className="rounded-lg border border-[var(--border-subtle)] p-3.5 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-[var(--text-primary)]">
                        Proposed by {c.proposer_role} · {formatDate(c.created_at)}
                      </span>
                      <Badge
                        tone={
                          c.status === "approved"
                            ? "success"
                            : c.status === "rejected"
                              ? "danger"
                              : "warning"
                        }
                      >
                        {formatStatusLabel(c.status)}
                      </Badge>
                    </div>
                    <p className="mt-1.5 text-[var(--text-secondary)]">{c.reason}</p>
                    <p className="mt-1 text-[var(--text-muted)]">
                      {c.proposed_fulfillment_method ? `Method: ${c.proposed_fulfillment_method} · ` : ""}
                      {c.proposed_date ? `Date: ${c.proposed_date} · ` : ""}
                      {c.proposed_time_slot ? `Slot: ${c.proposed_time_slot} · ` : ""}
                      {c.proposed_delivery_fee_ugx !== null
                        ? `Delivery Fee: ${formatUGX(c.proposed_delivery_fee_ugx)}`
                        : ""}
                    </p>
                    {canRespond ? (
                      <div className="mt-3 flex gap-2">
                        <Button
                          type="button"
                          size="sm"
                          loading={respondingId === c.id}
                          onClick={() => handleRespondChange(c.id, "approved")}
                        >
                          Approve Change
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          loading={respondingId === c.id}
                          onClick={() => handleRespondChange(c.id, "rejected")}
                        >
                          Reject
                        </Button>
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
