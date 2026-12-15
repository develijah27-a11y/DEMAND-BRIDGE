"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { createPurchaseRequestAction } from "@/modules/requests/actions";
import { uploadValidatedFile, type UploadedFileRef } from "@/lib/upload";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { FieldLabel, Input, Select, Textarea } from "@/components/ui/Input";
import { Alert } from "@/components/ui/Alert";
import { useToast } from "@/components/ui/Toast";
import type { Category, Location, RequestType, RequestUrgency } from "@/types/database";

export function RequestWizard({
  categories,
  locations,
  isAuthenticated,
  defaultName,
  defaultEmail,
  defaultPhone,
}: {
  categories: Category[];
  locations: Location[];
  isAuthenticated: boolean;
  defaultName?: string;
  defaultEmail?: string | null;
  defaultPhone?: string | null;
}) {
  const router = useRouter();
  const toast = useToast();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [requestType, setRequestType] = useState<RequestType>("product");
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? "");
  const [locationId, setLocationId] = useState(locations[0]?.id ?? "");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [quantity, setQuantity] = useState("");
  const [quantityUnit, setQuantityUnit] = useState("units");
  const [budgetMin, setBudgetMin] = useState("");
  const [budgetMax, setBudgetMax] = useState("");
  const [deadlineDate, setDeadlineDate] = useState("");
  const [urgency, setUrgency] = useState<RequestUrgency>("normal");

  // Conditional category/type-specific structured attributes
  const selectedCategory = categories.find((c) => c.id === categoryId);
  const catSlug = selectedCategory?.slug ?? "";
  const [brandOrSkill, setBrandOrSkill] = useState("");
  const [conditionOrSite, setConditionOrSite] = useState("");
  const [deliveryOrSpecs, setDeliveryOrSpecs] = useState("");
  const [warrantyOrAlternatives, setWarrantyOrAlternatives] = useState("");

  // Contact & OTP verification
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

  async function handleSendOtp() {
    if (!contactEmail) {
      setError("Enter your email address to receive a verification code.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const supabase = createClient();
      const { error: otpErr } = await supabase.auth.signInWithOtp({
        email: contactEmail,
      });
      if (otpErr) throw otpErr;
      setOtpSent(true);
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
        email: contactEmail,
        token: otpCode,
        type: "email",
      });
      if (verErr) throw verErr;
      setAuthed(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid code.");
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
    if (!consent) {
      setError("Please confirm consent to share your request details with matched businesses.");
      return;
    }

    setLoading(true);
    setError(null);

    const attributes: Record<string, string> = {};
    if (brandOrSkill) attributes.brand_or_skill = brandOrSkill;
    if (conditionOrSite) attributes.condition_or_site = conditionOrSite;
    if (deliveryOrSpecs) attributes.delivery_or_specs = deliveryOrSpecs;
    if (warrantyOrAlternatives) attributes.warranty_or_alternatives = warrantyOrAlternatives;

    try {
      const res = await createPurchaseRequestAction({
        request_type: requestType,
        category_id: categoryId,
        location_id: locationId,
        title,
        description,
        quantity: quantity ? Number(quantity) : null,
        quantity_unit: quantityUnit || null,
        budget_min_ugx: budgetMin ? Number(budgetMin) : null,
        budget_max_ugx: budgetMax ? Number(budgetMax) : null,
        deadline_date: deadlineDate || null,
        urgency,
        contact_name: contactName,
        contact_phone: contactPhone || null,
        contact_email: contactEmail || null,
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
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>Submit a New Request</CardTitle>
          <span className="text-xs font-medium text-[var(--text-muted)]">Step {step} of 3</span>
        </div>
      </CardHeader>
      <CardContent>
        {error ? (
          <Alert variant="error" className="mb-4">
            {error}
          </Alert>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-6">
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
                      className={`rounded-md border p-3 text-left transition-colors ${requestType === opt.id
                        ? "border-[#356AE6] bg-[#356AE6]/5 dark:border-[#4B7FF0] dark:bg-emerald-500/10"
                        : "border-[var(--border-subtle)] hover:bg-[var(--bg-subtle)]"
                        }`}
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
                    onChange={(e) => setCategoryId(e.target.value)}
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
                    onChange={(e) => setLocationId(e.target.value)}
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
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., 5kVA Solar Inverter + 4 Lithium Batteries in Wakiso"
                />
              </div>

              <div className="flex justify-end">
                <Button type="button" onClick={() => setStep(2)}>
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
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe exact specifications, quality expectations, or scope of work..."
                />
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

              <div className="grid gap-4 sm:grid-cols-4">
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
                    onChange={(e) => setBudgetMin(e.target.value)}
                  />
                </div>
                <div>
                  <FieldLabel htmlFor="bmax">Max Budget (UGX)</FieldLabel>
                  <Input
                    id="bmax"
                    type="number"
                    min="0"
                    value={budgetMax}
                    onChange={(e) => setBudgetMax(e.target.value)}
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
                    <option value="low">Low â€” Flexible</option>
                    <option value="normal">Normal</option>
                    <option value="high">High â€” Needed soon</option>
                    <option value="urgent">Urgent â€” Immediate</option>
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

              <div className="flex justify-between">
                <Button type="button" variant="outline" onClick={() => setStep(1)}>
                  Back
                </Button>
                <Button type="button" onClick={() => setStep(3)}>
                  Continue to Verification
                </Button>
              </div>
            </div>
          ) : null}

          {step === 3 ? (
            <div className="space-y-4">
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
                <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4">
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
                    <div className="mt-3 flex gap-2">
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
                <div>
                  <FieldLabel htmlFor="req-files">Optional Attachments (Images or PDF, max 5 MB)</FieldLabel>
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
                      } catch (err) {
                        setError(err instanceof Error ? err.message : "Upload failed.");
                      } finally {
                        setUploading(false);
                        e.target.value = "";
                      }
                    }}
                    className="block w-full text-xs text-[var(--text-secondary)]"
                  />
                  {attachments.length > 0 ? (
                    <ul className="mt-2 space-y-1 text-xs text-[var(--text-muted)]">
                      {attachments.map((a) => (
                        <li key={a.storage_path}>Attached: {a.file_name}</li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              ) : null}

              <label className="flex items-start gap-2.5 text-sm text-[var(--text-secondary)]">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                  className="mt-1 h-4 w-4 rounded border-[var(--border-subtle)]"
                />
                <span>
                  I consent to DemandBridge sharing my request details with up to 5 matched
                  businesses, and sharing my contact details only with businesses I select or
                  approve.
                </span>
              </label>

              <div className="flex justify-between">
                <Button type="button" variant="outline" onClick={() => setStep(2)}>
                  Back
                </Button>
                <Button type="submit" loading={loading} disabled={!authed}>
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
