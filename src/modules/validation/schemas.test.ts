import { describe, it, expect } from "vitest";
import { createRequestSchema, quotationSchema } from "./schemas";

describe("validation schemas", () => {
  it("validates a complete product request", () => {
    const parsed = createRequestSchema.safeParse({
      request_type: "product",
      category_id: "11111111-1111-4111-8111-111111111111",
      location_id: "22222222-2222-4222-8222-222222222222",
      title: "5kVA Hybrid Inverter",
      description: "Looking for a genuine 5kVA hybrid inverter with installation in Kampala.",
      contact_name: "David Okello",
      contact_email: "david@example.com",
      consent_to_share_contact: true,
    });
    expect(parsed.success).toBe(true);
  });

  it("rejects quotation without line items", () => {
    const parsed = quotationSchema.safeParse({
      lead_id: "11111111-1111-4111-8111-111111111111",
      title: "Quote for Inverter",
      description: "Full supply and delivery",
      availability_summary: "In stock",
      delivery_timeline: "2 days",
      valid_until: "2026-12-30",
      items: [],
    });
    expect(parsed.success).toBe(false);
  });
});
