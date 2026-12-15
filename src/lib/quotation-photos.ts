import type { UploadedFileRef } from "@/lib/upload";

interface QuotationNotesPayload {
  note?: string;
  photos?: UploadedFileRef[];
}

export function encodeQuotationNotes(
  note: string | null | undefined,
  photos: UploadedFileRef[] = []
): string | null {
  const cleanNote = (note ?? "").trim();
  if (photos.length === 0) {
    return cleanNote || null;
  }
  return JSON.stringify({ note: cleanNote, photos });
}

export function parseQuotationNotes(raw: string | null | undefined): {
  note: string;
  photos: UploadedFileRef[];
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
