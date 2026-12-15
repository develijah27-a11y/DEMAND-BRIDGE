"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Camera } from "lucide-react";
import { addBusinessCapabilityAction } from "@/modules/merchants/actions";
import { uploadValidatedFile } from "@/lib/upload";
import { runSafeSubmission } from "@/lib/submission";
import { Button } from "@/components/ui/Button";
import { Input, Select } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";

export function CapabilityShowcaseForm({ businessId }: { businessId: string }) {
  const router = useRouter();
  const toast = useToast();
  const [capabilityType, setCapabilityType] = useState<"product" | "service" | "procurement">("product");
  const [title, setTitle] = useState("");
  const [keywordsCsv, setKeywordsCsv] = useState("");
  const [description, setDescription] = useState("");
  const [indicativePrice, setIndicativePrice] = useState("");
  const [photoPath, setPhotoPath] = useState<string | null>(null);
  const [photoName, setPhotoName] = useState<string | null>(null);
  const [isAvailable, setIsAvailable] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (loading || uploading) return;
    setLoading(true);
    try {
      const outcome = await runSafeSubmission(() =>
        addBusinessCapabilityAction({
          businessId,
          capabilityType,
          title,
          description,
          keywordsCsv,
          indicativePriceUgx: indicativePrice ? Math.round(Number(indicativePrice)) : null,
          photoStoragePath: photoPath,
          isAvailable,
        })
      );

      if (outcome.status !== "success") {
        toast.error("Could not add catalogue item", outcome.error);
        return;
      }

      toast.success("Catalogue item added", "Customers and the matching engine can now see this offering.");
      setTitle("");
      setKeywordsCsv("");
      setDescription("");
      setIndicativePrice("");
      setPhotoPath(null);
      setPhotoName(null);
      setIsAvailable(true);
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="grid gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/40 p-4 sm:grid-cols-2"
    >
      <Select
        value={capabilityType}
        onChange={(e) => setCapabilityType(e.target.value as "product" | "service" | "procurement")}
        aria-label="Offering type"
      >
        <option value="product">Product Supply</option>
        <option value="service">Service Delivery</option>
        <option value="procurement">Bulk / Procurement</option>
      </Select>
      <Input
        required
        placeholder="e.g., Hybrid Solar Inverters & Lithium Batteries"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
      />
      <Input
        required
        placeholder="Keywords (comma-separated: solar, inverter, 5kva, lithium)"
        value={keywordsCsv}
        onChange={(e) => setKeywordsCsv(e.target.value)}
        className="sm:col-span-2"
      />
      <Input
        placeholder="Optional description (brands, specs, scope)..."
        value={description}
        onChange={(e) => setDescription(e.target.value)}
      />
      <Input
        type="number"
        min="0"
        placeholder="Indicative price UGX (optional)"
        value={indicativePrice}
        onChange={(e) => setIndicativePrice(e.target.value)}
      />

      <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-2">
        <div className="flex flex-wrap items-center gap-3">
          <label
            htmlFor="cat-photo"
            className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
          >
            <Camera className="h-3.5 w-3.5 text-[#DC2626] dark:text-[#EF4444]" />
            <span>{uploading ? "Uploading..." : photoName ? `Photo: ${photoName}` : "Optional Photo"}</span>
          </label>
          <input
            id="cat-photo"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            disabled={uploading}
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              setUploading(true);
              try {
                const uploaded = await uploadValidatedFile(file, "catalogue_photo");
                setPhotoPath(uploaded.storage_path);
                setPhotoName(uploaded.file_name);
                toast.success("Photo attached", uploaded.file_name);
              } catch (err) {
                toast.error("Upload failed", err instanceof Error ? err.message : "Upload failed");
              } finally {
                setUploading(false);
                e.target.value = "";
              }
            }}
            className="sr-only"
          />
          <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
            <input
              type="checkbox"
              checked={isAvailable}
              onChange={(e) => setIsAvailable(e.target.checked)}
              className="h-4 w-4 rounded"
            />
            Currently available
          </label>
        </div>

        <Button type="submit" size="sm" loading={loading || uploading}>
          Add to Catalogue
        </Button>
      </div>
    </form>
  );
}
