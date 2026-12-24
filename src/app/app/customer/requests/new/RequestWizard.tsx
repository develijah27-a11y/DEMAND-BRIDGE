"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Paperclip, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { createPurchaseRequestAction } from "@/modules/requests/actions";
import { uploadValidatedFile, type UploadedFileRef } from "@/lib/upload";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { FieldHint, FieldLabel, Input, Select, Textarea } from "@/components/ui/Input";
import { Alert } from "@/components/ui/Alert";
import { useToast } from "@/components/ui/Toast";
import { cn, formatUGX } from "@/lib/utils";
import type { Category, Location, RequestType, RequestUrgency } from "@/types/database";

const STEPS = [
  { id: 1 as const, label: "Basics" },
  { id: 2 as const, label: "Specifications" },
  { id: 3 as const, label: "Contact & Submit" },
];

export function RequestWizard({
  categories,
  locations,
  isAuthenticated,
  initialCategoryId,
  defaultName,
  defaultEmail,
  defaultPhone,
}: {
  categories: Category[];
  locations: Location[];
  isAuthenticated: boolean;
  initialCategoryId?: string;
  defaultName?: string;
  defaultEmail?: string | null;
  defaultPhone?: string | null;
}) {
  const router = useRouter();
  const toast = useToast();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [requestType, setRequestType] = useState<RequestType>("product");
  const [categoryId, setCategoryId] = useState(initialCategoryId || categories[0]?.id || "");
  const [locationId, setLocationId] = useState(locations[0]?.id ?? "");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [quantity, setQuantity] = useState("");
  const [quantityUnit, setQuantityUnit] = useState("units");
  const [budgetMin, setBudgetMin] = useState("");
  const [budgetMax, setBudgetMax] = useState("");
  const [deadlineDate, setDeadlineDate] = useState("");
  const [urgency, setUrgency] = useState<RequestUrgency>("normal");

  const selectedCategory = categories.find((c) => c.id === categoryId);
  const selectedLocation = locations.find((l) => l.id === locationId);
  const catSlug = selectedCategory?.slug ?? "";
  const [brandOrSkill, setBrandOrSkill] = useState("");
  const [conditionOrSite, setConditionOrSite] = useState("");
  const [deliveryOrSpecs, setDeliveryOrSpecs] = useState("");
  const [warrantyOrAlternatives, setWarrantyOrAlternatives] = useState("");

  const [contactName, setContactName] = useState(defaultName || "");
  const [contactPhone, setContactPhone] = useState(defaultPhone || "");
  const [contactEmail, setContactEmail] = useState(defaultEmail || "");
  const [consent, setConsent] = useState(false);

  const [authed, setAuthed] = useState(isAuthenticated);
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [attachments, setAttachments] = useState<UploadedFileRef[]>([]);
  const [uploading, setUploading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function validateStep1(): boolean {
    if (!categoryId) {
      setError("Please select a category for your request.");
      return false;
    }
    if (!locationId) {
      setError("Please select a district or location in Uganda.");
      return false;
    }
    if (title.trim().length < 3) {
      setError("Enter a clear request title (at least 3 characters).");
      return false;
    }
    setError(null);
    return true;
  }

  function validateStep2(): boolean {
    if (description.trim().length < 10) {
      setError("Add a detailed description (at least 10 characters) so merchants can quote accurately.");
      return false;
    }
    if (budgetMin && budgetMax && Number(budgetMax) < Number(budgetMin)) {
      setError("Maximum budget must be greater than or equal to minimum budget.");
      return false;
    }
    setError(null);
    return true;
  }

  function goToStep(target: 1 | 2 | 3) {
    if (target <= step) {
      setError(null);
      setStep(target);
      return;
    }
    if (target === 2 && validateStep1()) {
      setStep(2);
    } else if (target === 3 && validateStep1() && validateStep2()) {
      setStep(3);
    }
  }

  async function handleSendOtp() {
    if (!contactEmail.trim()) {
      setError("Enter your email address to receive a verification code.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const supabase = createClient();
      const { error: otpErr } = await supabase.auth.signInWithOtp({
        email: contactEmail.trim(),
      });
      if (otpErr) throw otpErr;
      setOtpSent(true);
      toast.info("Verification code sent", "Check your email inbox for your 6-digit code.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send verification code.");
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp() {
    setLoading(true);
    setError(null);
    try {
      const supabase = createClient();
      const { error: verErr } = await supabase.auth.verifyOtp({
        email: contactEmail.trim(),
        token: otpCode.trim(),
        type: "email",
      });
      if (verErr) throw verErr;
      setAuthed(true);
      toast.success("Email verified", "You can now submit your request.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid verification code.");
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!authed) {
      setError("Please verify your email first so your request is securely linked to you.");
      return;
    }
    if (!contactName.trim()) {
      setError("Please enter your name.");
      return;
    }
    if (!consent) {
      setError("Please confirm consent to share your request details with matched businesses.");
      return;
    }

    setLoading(true);
    setError(null);

    const attributes: Record<string, string> = {};
    if (brandOrSkill.trim()) attributes.brand_or_skill = brandOrSkill.trim();
    if (conditionOrSite.trim()) attributes.condition_or_site = conditionOrSite.trim();
    if (deliveryOrSpecs.trim()) attributes.delivery_or_specs = deliveryOrSpecs.trim();
    if (warrantyOrAlternatives.trim()) attributes.warranty_or_alternatives = warrantyOrAlternatives.trim();

    try {
      const res = await createPurchaseRequestAction({
        request_type: requestType,
        category_id: categoryId,
        location_id: locationId,
        title: title.trim(),
        description: description.trim(),
        quantity: quantity ? Number(quantity) : null,
        quantity_unit: quantityUnit.trim() || null,
        budget_min_ugx: budgetMin ? Number(budgetMin) : null,
        budget_max_ugx: budgetMax ? Number(budgetMax) : null,
        deadline_date: deadlineDate || null,
        urgency,
        contact_name: contactName.trim(),
        contact_phone: contactPhone.trim() || null,
        contact_email: contactEmail.trim() || null,
        consent_to_share_contact: consent,
        attributes,
        attachments,
      });

      if (!res.ok) {
        setError(res.error);
        toast.error("Could not submit request", res.error);
        return;
      }

      toast.success("Request submitted", "DemandBridge is matching your request with verified suppliers.");
      router.push(`/app/customer/requests/${res.data.requestId}`);
      router.refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to submit request.";
      setError(msg);
      toast.error("Submission failed", msg);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card>
      <CardHeader className="pb-4">
        <ol aria-label="Request progress" className="grid grid-cols-3 gap-2">
          {STEPS.map((s) => {
            const isComplete = step > s.id;
            const isCurrent = step === s.id;
            return (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => goToStep(s.id)}
                  aria-current={isCurrent ? "step" : undefined}
                  className={cn(
                    "flex w-full items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-xs font-medium transition-colors sm:px-3",
                    isCurrent
                      ? "border-[#DC2626] bg-[#DC2626]/6 text-[var(--text-primary)] dark:border-[#EF4444] dark:bg-[#EF4444]/12"
                      : isComplete
                        ? "border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:border-[#DC2626]/40"
                        : "border-transparent bg-[var(--bg-page)] text-[var(--text-muted)]"
                  )}
                >
                  <span
                    className={cn(
                      "flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold tabular-nums",
                      isCurrent
                        ? "bg-[#DC2626] text-white dark:bg-[#EF4444]"
                        : isComplete
                          ? "bg-[#111827] text-white dark:bg-white/20"
                          : "bg-[var(--border-subtle)] text-[var(--text-secondary)]"
                    )}
                  >
                    {isComplete ? <Check className="h-3 w-3" aria-hidden="true" /> : s.id}
                  </span>
                  <span className="truncate">{s.label}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </CardHeader>

      <CardContent>
        {error ? (
          <Alert variant="error" className="mb-5">
            {error}
          </Alert>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-6" noValidate>
          {step === 1 ? (
            <div className="space-y-5">
              <div>
                <FieldLabel required>What type of request is this?</FieldLabel>
                <div className="grid gap-3 sm:grid-cols-3">
                  {(
                    [
                      { id: "product", label: "Product", desc: "Equipment, supplies, or goods" },
                      { id: "service", label: "Service", desc: "Installation, repair, or work" },
                      { id: "procurement", label: "Procurement / Project", desc: "Bulk or multi-item RFQ" },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setRequestType(opt.id)}
                      aria-pressed={requestType === opt.id}
                      className={cn(
                        "rounded-lg border p-3.5 text-left transition-colors",
                        requestType === opt.id
                          ? "border-[#DC2626] bg-[#DC2626]/6 dark:border-[#EF4444] dark:bg-[#EF4444]/12"
                          : "border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)]"
                      )}
                    >
                      <p className="text-sm font-semibold text-[var(--text-primary)]">{opt.label}</p>
                      <p className="mt-1 text-xs text-[var(--text-secondary)]">{opt.desc}</p>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <FieldLabel htmlFor="category" required>
                    Category
                  </FieldLabel>
                  <Select
                    id="category"
                    value={categoryId}
                    onChange={(e) => {
                      setCategoryId(e.target.value);
                      setError(null);
                    }}
                    required
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <FieldLabel htmlFor="location" required>
                    District / Location in Uganda
                  </FieldLabel>
                  <Select
                    id="location"
                    value={locationId}
                    onChange={(e) => {
                      setLocationId(e.target.value);
                      setError(null);
                    }}
                    required
                  >
                    {locations.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.name} ({l.region_name})
                      </option>
                    ))}
                  </Select>
                </div>
              </div>

              <div>
                <FieldLabel htmlFor="title" required>
                  Request Title
                </FieldLabel>
                <Input
                  id="title"
                  required
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="e.g., 5kVA Solar Inverter + 4 Lithium Batteries in Wakiso"
                />
                <FieldHint>Keep it short and specific so relevant suppliers spot it quickly.</FieldHint>
              </div>

              <div className="flex justify-end border-t border-[var(--border-subtle)] pt-4">
                <Button type="button" onClick={() => goToStep(2)}>
                  Continue to Specifications
                </Button>
              </div>
            </div>
          ) : null}

          {step === 2 ? (
            <div className="space-y-4">
              <div>
                <FieldLabel htmlFor="description" required>
                  Detailed Description
                </FieldLabel>
                <Textarea
                  id="description"
                  required
                  value={description}
                  onChange={(e) => {
                    setDescription(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="Describe exact specifications, quality expectations, or scope of work..."
                />
                <FieldHint>Minimum 10 characters. More detail leads to more accurate pricing.</FieldHint>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <FieldLabel htmlFor="attr1">
                    {requestType === "service"
                      ? "Type of Service / Required Trade"
                      : catSlug.includes("construction")
                        ? "Material / Product Name & Grade"
                        : catSlug.includes("electronics")
                          ? "Preferred Brand & Model"
                          : "Preferred Brand / Variety / Spec"}
                  </FieldLabel>
                  <Input
                    id="attr1"
                    value={brandOrSkill}
                    onChange={(e) => setBrandOrSkill(e.target.value)}
                    placeholder={
                      catSlug.includes("construction")
                        ? "e.g., Hima / Tororo Cement 32.5N"
                        : requestType === "service"
                          ? "e.g., Certified Solar Electrician"
                          : "e.g., HP ProBook / SunKing"
                    }
                  />
                </div>
                <div>
                  <FieldLabel htmlFor="attr2">
                    {requestType === "service"
                      ? "Site Location & Access Details"
                      : catSlug.includes("construction")
                        ? "Acceptable Brand Alternatives"
                        : "Condition (New / Refurbished)"}
                  </FieldLabel>
                  <Input
                    id="attr2"
                    value={conditionOrSite}
                    onChange={(e) => setConditionOrSite(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <FieldLabel htmlFor="attr4">
                  {requestType === "service"
                    ? "Scope of Work / Tools Needed"
                    : "Warranty / Quality Requirements"}
                </FieldLabel>
                <Input
                  id="attr4"
                  value={warrantyOrAlternatives}
                  onChange={(e) => setWarrantyOrAlternatives(e.target.value)}
                  placeholder="e.g., Minimum 12-month warranty or manufacturer seal"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <FieldLabel htmlFor="qty">Quantity</FieldLabel>
                  <Input
                    id="qty"
                    type="number"
                    min="1"
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                  />
                </div>
                <div>
                  <FieldLabel htmlFor="qtyUnit">Unit</FieldLabel>
                  <Input
                    id="qtyUnit"
                    value={quantityUnit}
                    onChange={(e) => setQuantityUnit(e.target.value)}
                    placeholder="units / kg / bags"
                  />
                </div>
                <div>
                  <FieldLabel htmlFor="bmin">Min Budget (UGX)</FieldLabel>
                  <Input
                    id="bmin"
                    type="number"
                    min="0"
                    value={budgetMin}
                    onChange={(e) => {
                      setBudgetMin(e.target.value);
                      if (error) setError(null);
                    }}
                  />
                </div>
                <div>
                  <FieldLabel htmlFor="bmax">Max Budget (UGX)</FieldLabel>
                  <Input
                    id="bmax"
                    type="number"
                    min="0"
                    value={budgetMax}
                    onChange={(e) => {
                      setBudgetMax(e.target.value);
                      if (error) setError(null);
                    }}
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <FieldLabel htmlFor="deadline">Needed By</FieldLabel>
                  <Input
                    id="deadline"
                    type="date"
                    value={deadlineDate}
                    onChange={(e) => setDeadlineDate(e.target.value)}
                  />
                </div>
                <div>
                  <FieldLabel htmlFor="urgency">Urgency</FieldLabel>
                  <Select
                    id="urgency"
                    value={urgency}
                    onChange={(e) => setUrgency(e.target.value as RequestUrgency)}
                  >
                    <option value="low">Low — Flexible</option>
                    <option value="normal">Normal</option>
                    <option value="high">High — Needed soon</option>
                    <option value="urgent">Urgent — Immediate</option>
                  </Select>
                </div>
              </div>

              <div>
                <FieldLabel htmlFor="attr3">Delivery / Special Requirements</FieldLabel>
                <Input
                  id="attr3"
                  value={deliveryOrSpecs}
                  onChange={(e) => setDeliveryOrSpecs(e.target.value)}
                  placeholder="e.g., Delivery to Kira, warranty required"
                />
              </div>

              <div className="flex flex-wrap justify-between gap-2 border-t border-[var(--border-subtle)] pt-4">
                <Button type="button" variant="outline" onClick={() => goToStep(1)}>
                  Back
                </Button>
                <Button type="button" onClick={() => goToStep(3)}>
                  Continue to Verification
                </Button>
              </div>
            </div>
          ) : null}

          {step === 3 ? (
            <div className="space-y-5">
              {/* Compact Review Summary */}
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/55 p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Request Summary
                </p>
                <p className="mt-1 text-sm font-semibold text-[var(--text-primary)]">{title}</p>
                <div className="mt-2 grid gap-x-4 gap-y-1 text-xs text-[var(--text-secondary)] sm:grid-cols-2">
                  <span>Type: <strong className="capitalize text-[var(--text-primary)]">{requestType}</strong></span>
                  <span>Category: <strong className="text-[var(--text-primary)]">{selectedCategory?.name ?? "—"}</strong></span>
                  <span>District: <strong className="text-[var(--text-primary)]">{selectedLocation?.name ?? "—"}</strong></span>
                  <span>
                    Budget:{" "}
                    <strong className="tabular-nums text-[var(--text-primary)]">
                      {budgetMax
                        ? `${budgetMin ? `${formatUGX(Number(budgetMin))} – ` : "Up to "}${formatUGX(Number(budgetMax))}`
                        : budgetMin
                          ? `From ${formatUGX(Number(budgetMin))}`
                          : "Flexible"}
                    </strong>
                  </span>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <FieldLabel htmlFor="cname" required>
                    Your Name
                  </FieldLabel>
                  <Input
                    id="cname"
                    required
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                  />
                </div>
                <div>
                  <FieldLabel htmlFor="cphone">Phone Number (Uganda)</FieldLabel>
                  <Input
                    id="cphone"
                    type="tel"
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    placeholder="+256 7XX XXX XXX"
                  />
                </div>
              </div>

              <div>
                <FieldLabel htmlFor="cemail" required>
                  Email Address
                </FieldLabel>
                <Input
                  id="cemail"
                  type="email"
                  required
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  disabled={authed}
                />
              </div>

              {!authed ? (
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4">
                  <p className="text-sm font-medium text-[var(--text-primary)]">
                    Verify your email to submit (no password required)
                  </p>
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">
                    We send a quick one-time code so you securely own your request and offers.
                  </p>
                  {!otpSent ? (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      loading={loading}
                      onClick={handleSendOtp}
                      className="mt-3"
                    >
                      Send Verification Code
                    </Button>
                  ) : (
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Input
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value)}
                        placeholder="Enter 6-digit code"
                        className="max-w-44"
                      />
                      <Button
                        type="button"
                        size="sm"
                        loading={loading}
                        onClick={handleVerifyOtp}
                      >
                        Verify Code
                      </Button>
                    </div>
                  )}
                </div>
              ) : null}

              {authed ? (
                <div className="space-y-2">
                  <FieldLabel htmlFor="req-files">Optional Attachments (Images or PDF, max 5 MB)</FieldLabel>
                  <div className="flex flex-wrap items-center gap-3">
                    <label
                      htmlFor="req-files"
                      className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
                    >
                      <Paperclip className="h-3.5 w-3.5 text-[#DC2626] dark:text-[#EF4444]" aria-hidden="true" />
                      <span>{uploading ? "Uploading..." : "Attach File"}</span>
                    </label>
                    <input
                      id="req-files"
                      type="file"
                      accept="image/jpeg,image/png,image/webp,application/pdf"
                      disabled={uploading}
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        setUploading(true);
                        setError(null);
                        try {
                          const uploaded = await uploadValidatedFile(file, "request_attachment");
                          setAttachments((prev) => [...prev, uploaded]);
                          toast.success("File attached", uploaded.file_name);
                        } catch (err) {
                          setError(err instanceof Error ? err.message : "Upload failed.");
                        } finally {
                          setUploading(false);
                          e.target.value = "";
                        }
                      }}
                      className="sr-only"
                    />
                  </div>
                  {attachments.length > 0 ? (
                    <ul className="space-y-1.5 pt-1">
                      {attachments.map((a) => (
                        <li
                          key={a.storage_path}
                          className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-1.5 text-xs text-[var(--text-primary)]"
                        >
                          <span className="truncate">{a.file_name}</span>
                          <button
                            type="button"
                            aria-label={`Remove ${a.file_name}`}
                            onClick={() =>
                              setAttachments((prev) =>
                                prev.filter((item) => item.storage_path !== a.storage_path)
                              )
                            }
                            className="rounded p-0.5 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[#DC2626]"
                          >
                            <X className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              ) : null}

              <label className="flex items-start gap-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3 text-xs leading-relaxed text-[var(--text-secondary)]">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 rounded border-[var(--border-subtle)]"
                />
                <span>
                  I consent to DemandBridge sharing my request details with up to 5 matched
                  businesses, and sharing my contact details only with businesses I select or
                  approve.
                </span>
              </label>

              <div className="flex flex-wrap justify-between gap-2 border-t border-[var(--border-subtle)] pt-4">
                <Button type="button" variant="outline" onClick={() => goToStep(2)}>
                  Back
                </Button>
                <Button type="submit" loading={loading || uploading} disabled={!authed}>
                  Submit &amp; Match Businesses
                </Button>
              </div>
            </div>
          ) : null}
        </form>
      </CardContent>
    </Card>
  );
}
