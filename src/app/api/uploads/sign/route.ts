import { NextResponse } from "next/server";
import { z } from "zod";
import { getOptionalAuth } from "@/modules/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkRateLimit } from "@/lib/rate-limit";

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
]);

const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB
const BUCKET = "demandbridge-uploads";

const signUploadSchema = z.object({
  fileName: z.string().min(1).max(160),
  mimeType: z.string().refine((m) => ALLOWED_MIME_TYPES.has(m), {
    message: "Only JPEG, PNG, WebP images or PDF documents are allowed.",
  }),
  sizeBytes: z.number().int().positive().max(MAX_FILE_BYTES, "File must be 5 MB or smaller."),
  purpose: z.enum(["request_attachment", "merchant_verification", "quotation_photo", "catalogue_photo"]),
});

export async function POST(request: Request) {
  const auth = await getOptionalAuth();
  if (!auth) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const rl = checkRateLimit(`upload:${auth.userId}`, 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Upload rate limit exceeded." }, { status: 429 });
  }

  const body = await request.json().catch(() => null);
  const parsed = signUploadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid upload request." },
      { status: 400 }
    );
  }

  const admin = createAdminClient();

  // Ensure private bucket exists
  const { data: buckets } = await admin.storage.listBuckets();
  if (!buckets?.some((b) => b.name === BUCKET)) {
    await admin.storage.createBucket(BUCKET, {
      public: false,
      fileSizeLimit: MAX_FILE_BYTES,
      allowedMimeTypes: Array.from(ALLOWED_MIME_TYPES),
    });
  }

  const safeName = parsed.data.fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
  const storagePath = `${parsed.data.purpose}/${auth.userId}/${Date.now()}-${safeName}`;

  const { data, error } = await admin.storage
    .from(BUCKET)
    .createSignedUploadUrl(storagePath);

  if (error || !data) {
    return NextResponse.json({ error: error?.message || "Failed to create upload URL." }, { status: 500 });
  }

  return NextResponse.json({
    signedUrl: data.signedUrl,
    token: data.token,
    storagePath,
  });
}
