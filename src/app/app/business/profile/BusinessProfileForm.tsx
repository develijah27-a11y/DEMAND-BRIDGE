"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { upsertBusinessProfileAction } from "@/modules/merchants/actions";
import { uploadValidatedFile } from "@/lib/upload";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { FieldLabel, Input, Select, Textarea } from "@/components/ui/Input";
import { Alert } from "@/components/ui/Alert";
import { useToast } from "@/components/ui/Toast";
import type { Business, Location } from "@/types/database";

export function BusinessProfileForm({
  business,
  locations,
}: {
  business: Business | null;
  locations: Location[];
}) {
  const router = useRouter();
  const toast = useToast();
  const [name, setName] = useState(business?.name ?? "");
  const [description, setDescription] = useState(business?.description ?? "");
  const [primaryPhone, setPrimaryPhone] = useState(business?.primary_phone ?? "");
  const [whatsappPhone, setWhatsappPhone] = useState(business?.whatsapp_phone ?? "");
  const [businessEmail, setBusinessEmail] = useState(business?.business_email ?? "");
  const [hqLocationId, setHqLocationId] = useState(
    business?.headquarters_location_id ?? locations[0]?.id ?? ""
  );
  const [physicalAddress, setPhysicalAddress] = useState(business?.physical_address ?? "");
  const [coversAllUganda, setCoversAllUganda] = useState(business?.covers_all_uganda ?? false);
  const [docs, setDocs] = useState<Array<{ storage_path: string; file_name: string; mime_type: string }>>([]);
  const [uploading, setUploading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!hqLocationId) {
      const msg = "Please select a headquarters district.";
      setFeedback({ type: "error", text: msg });
      toast.error("Validation error", msg);
      return;
    }

    setLoading(true);
    setFeedback(null);

    try {
      const res = await upsertBusinessProfileAction({
        name,
        description,
        primary_phone: primaryPhone,
        whatsapp_phone: whatsappPhone || null,
        business_email: businessEmail,
        headquarters_location_id: hqLocationId,
        physical_address: physicalAddress,
        covers_all_uganda: coversAllUganda,
        ...(docs.length > 0 ? { verification_documents: docs } : {}),
      });

      if (!res.ok) {
        setFeedback({ type: "error", text: res.error });
        toast.error("Could not save business profile", res.error);
        return;
      }

      const successMsg = business
        ? "Business profile updated and synced."
        : "Business profile saved! Next, submit your verification documents.";
      setFeedback({ type: "success", text: successMsg });
      toast.success("Business profile saved", successMsg);
      if (!business) {
        router.push("/app/business/verification?registered=1");
      }
      router.refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to save business profile.";
      setFeedback({ type: "error", text: msg });
      toast.error("Save failed", msg);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{business ? "Edit Business Profile" : "Register Business Profile"}</CardTitle>
      </CardHeader>
      <CardContent>
        {feedback ? (
          <Alert variant={feedback.type} className="mb-5">
            {feedback.text}
          </Alert>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <FieldLabel htmlFor="bname" required>Business Name</FieldLabel>
            <Input id="bname" required value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div>
            <FieldLabel htmlFor="bdesc" required>Business Description</FieldLabel>
            <Textarea
              id="bdesc"
              required
              minLength={10}
              placeholder="Describe the products, services, and brands your business supplies (min. 10 characters)"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="bphone" required>Primary Phone</FieldLabel>
              <Input id="bphone" required value={primaryPhone} onChange={(e) => setPrimaryPhone(e.target.value)} />
            </div>
            <div>
              <FieldLabel htmlFor="bwphone">WhatsApp Phone</FieldLabel>
              <Input id="bwphone" value={whatsappPhone} onChange={(e) => setWhatsappPhone(e.target.value)} />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="bemail" required>Business Email</FieldLabel>
              <Input id="bemail" type="email" required value={businessEmail} onChange={(e) => setBusinessEmail(e.target.value)} />
            </div>
            <div>
              <FieldLabel htmlFor="bhq" required>Headquarters District</FieldLabel>
              <Select id="bhq" required value={hqLocationId} onChange={(e) => setHqLocationId(e.target.value)}>
                {locations.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name} ({l.region_name})
                  </option>
                ))}
              </Select>
            </div>
          </div>
          <div>
            <FieldLabel htmlFor="baddr" required>Physical Address</FieldLabel>
            <Input id="baddr" required value={physicalAddress} onChange={(e) => setPhysicalAddress(e.target.value)} />
          </div>
          <label className="flex items-center gap-2 text-sm text-[var(--text-secondary)]">
            <input
              type="checkbox"
              checked={coversAllUganda}
              onChange={(e) => setCoversAllUganda(e.target.checked)}
              className="h-4 w-4 rounded"
            />
            We deliver or operate nationwide across Uganda
          </label>
          <div>
            <FieldLabel htmlFor="bdocs">Verification Documents (Certificate / TIN / ID, max 5 MB)</FieldLabel>
            <input
              id="bdocs"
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
                  toast.success("Document uploaded", `${uploaded.file_name} attached.`);
                } catch (err) {
                  const msg = err instanceof Error ? err.message : "Upload failed.";
                  setFeedback({ type: "error", text: msg });
                  toast.error("Upload failed", msg);
                } finally {
                  setUploading(false);
                  e.target.value = "";
                }
              }}
              className="block w-full text-xs text-[var(--text-secondary)]"
            />
            {docs.length > 0 ? (
              <ul className="mt-2 space-y-1 text-xs text-[var(--text-muted)]">
                {docs.map((d) => (
                  <li key={d.storage_path}>Uploaded: {d.file_name}</li>
                ))}
              </ul>
            ) : null}
          </div>

          <Button type="submit" loading={loading || uploading}>
            Save Business Profile
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
