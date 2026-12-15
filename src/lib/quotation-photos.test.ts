import { describe, it, expect } from "vitest";
import { encodeQuotationNotes, parseQuotationNotes } from "./quotation-photos";

describe("quotation-photos helpers", () => {
  it("encodes and decodes labeled quotation photos with notes", () => {
    const encoded = encodeQuotationNotes("Brand new in box", [
      {
        storage_path: "quotation_photo/u1/laptop.jpg",
        file_name: "laptop.jpg",
        mime_type: "image/jpeg",
        size_bytes: 20480,
        label: "actual_product",
      },
      {
        storage_path: "quotation_photo/u1/sample.jpg",
        file_name: "sample.jpg",
        mime_type: "image/jpeg",
        size_bytes: 15000,
        label: "custom_reference",
      },
    ]);

    expect(encoded).toBeTruthy();
    const parsed = parseQuotationNotes(encoded);
    expect(parsed.note).toBe("Brand new in box");
    expect(parsed.photos).toHaveLength(2);
    expect(parsed.photos[0].label).toBe("actual_product");
    expect(parsed.photos[1].label).toBe("custom_reference");
  });

  it("returns plain note when no photos are attached", () => {
    const encoded = encodeQuotationNotes("Delivery included", []);
    expect(encoded).toBe("Delivery included");
    expect(parseQuotationNotes(encoded)).toEqual({ note: "Delivery included", photos: [] });
  });
});
