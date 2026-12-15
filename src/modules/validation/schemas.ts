import { z } from "zod";

export const createRequestSchema = z.object({
  request_type: z.enum(["product", "service", "procurement"]),
  category_id: z.string().uuid("Select a valid category"),
  subcategory_id: z.string().uuid().optional().nullable(),
  location_id: z.string().uuid("Select a valid district or location"),
  title: z.string().min(5, "Title must be at least 5 characters").max(160),
  description: z.string().min(15, "Provide at least 15 characters describing your need").max(4000),
  budget_min_ugx: z.coerce.number().int().nonnegative().optional().nullable(),
  budget_max_ugx: z.coerce.number().int().nonnegative().optional().nullable(),
  quantity: z.coerce.number().positive().optional().nullable(),
  quantity_unit: z.string().max(40).optional().nullable(),
  deadline_date: z.string().optional().nullable(),
  urgency: z.enum(["low", "normal", "high", "urgent"]).default("normal"),
  contact_name: z.string().min(2, "Contact name is required").max(120),
  contact_phone: z.string().max(50, "Contact phone must be at most 50 characters").optional().nullable(),
  contact_email: z
    .string()
    .trim()
    .email("Enter a valid contact email")
    .optional()
    .nullable()
    .or(z.literal("")),
  consent_to_share_contact: z.boolean(),
  attributes: z.record(z.unknown()).default({}),
  attachments: z
    .array(
      z.object({
        storage_path: z.string().min(1),
        file_name: z.string().min(1),
        mime_type: z.string().min(1),
        size_bytes: z.number().int().positive(),
      })
    )
    .max(5)
    .default([]),
});

export const businessProfileSchema = z.object({
  name: z.string().trim().min(2, "Business name must be at least 2 characters").max(140),
  description: z
    .string()
    .trim()
    .min(10, "Business description must be at least 10 characters")
    .max(2500),
  primary_phone: z
    .string()
    .trim()
    .min(9, "Enter a valid primary phone number")
    .max(50, "Primary phone number must be at most 50 characters"),
  whatsapp_phone: z
    .string()
    .trim()
    .max(50, "WhatsApp phone number must be at most 50 characters")
    .optional()
    .nullable(),
  business_email: z.string().trim().email("Enter a valid business email"),
  headquarters_location_id: z.string().uuid("Select headquarters location"),
  physical_address: z.string().trim().min(3, "Physical address is required").max(250),
  registration_number: z.string().trim().max(80).optional().nullable(),
  tin_number: z.string().trim().max(80).optional().nullable(),
  covers_all_uganda: z.boolean().default(false),
  verification_documents: z
    .array(
      z.object({
        storage_path: z.string().min(1),
        file_name: z.string().min(1),
        mime_type: z.string().min(1),
      })
    )
    .max(5)
    .optional(),
});

export const quotationSchema = z.object({
  lead_id: z.string().uuid(),
  title: z.string().trim().min(2, "Offer title is required").max(160),
  description: z.string().trim().max(3000).optional().default(""),
  delivery_fee_ugx: z.coerce.number().int().nonnegative().default(0),
  labour_fee_ugx: z.coerce.number().int().nonnegative().default(0),
  availability_summary: z.string().min(2).max(200),
  delivery_timeline: z.string().min(2).max(200),
  warranty_terms: z.string().max(500).optional().nullable(),
  conditions: z.string().max(1000).optional().nullable(),
  additional_notes: z.string().max(1000).optional().nullable(),
  valid_until: z.string().min(8),
  items: z
    .array(
      z.object({
        item_name: z.string().min(1),
        description: z.string().optional().nullable(),
        quantity: z.coerce.number().positive(),
        unit: z.string().default("unit"),
        unit_price_ugx: z.coerce.number().int().nonnegative(),
      })
    )
    .min(1, "Add at least one line item"),
});
