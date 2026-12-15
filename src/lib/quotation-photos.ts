import type { UploadedFileRef } from "@/lib/upload";

export type QuotationPhotoLabel =
  | "actual_product"
  | "representative_sample"
  | "custom_reference";

export const QUOTATION_PHOTO_LABELS: Record<QuotationPhotoLabel, string> = {
  actual_product: "Actual available product",
  representative_sample: "Representative sample",
  custom_reference: "Custom-work reference",
};

export interface QuotationPhotoRef extends UploadedFileRef {
  label?: QuotationPhotoLabel;
}

interface QuotationNotesPayload {
  note?: string;
  photos?: QuotationPhotoRef[];
}

export function encodeQuotationNotes(
  note: string | null | undefined,
  photos: QuotationPhotoRef[] = []
): string | null {
  const cleanNote = (note ?? "").trim();
  if (photos.length === 0) {
    return cleanNote || null;
  }
  return JSON.stringify({ note: cleanNote, photos });
}

export function parseQuotationNotes(raw: string | null | undefined): {
  note: string;
  photos: QuotationPhotoRef[];
} {
  if (!raw) return { note: "", photos: [] };
  const trimmed = raw.trim();
  if (trimmed.startsWith("{") && trimmed.includes('"photos"')) {
    try {
      const parsed = JSON.parse(trimmed) as QuotationNotesPayload;
      return {
        note: typeof parsed.note === "string" ? parsed.note : "",
        photos: Array.isArray(parsed.photos) ? parsed.photos : [],
      };
    } catch {
      return { note: raw, photos: [] };
    }
  }
  return { note: raw, photos: [] };
}
