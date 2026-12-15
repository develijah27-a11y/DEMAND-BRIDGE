export interface UploadedFileRef {
  storage_path: string;
  file_name: string;
  mime_type: string;
  size_bytes: number;
}

export async function uploadValidatedFile(
  file: File,
  purpose: "request_attachment" | "merchant_verification" | "quotation_photo" | "catalogue_photo"
): Promise<UploadedFileRef> {
  const signRes = await fetch("/api/uploads/sign", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      fileName: file.name,
      mimeType: file.type,
      sizeBytes: file.size,
      purpose,
    }),
  });

  const signJson = (await signRes.json()) as {
    signedUrl?: string;
    storagePath?: string;
    error?: string;
  };

  if (!signRes.ok || !signJson.signedUrl || !signJson.storagePath) {
    throw new Error(signJson.error || "Could not prepare upload.");
  }

  const putRes = await fetch(signJson.signedUrl, {
    method: "PUT",
    headers: { "Content-Type": file.type },
    body: file,
  });

  if (!putRes.ok) {
    throw new Error("File upload failed. Please try again.");
  }

  return {
    storage_path: signJson.storagePath,
    file_name: file.name,
    mime_type: file.type,
    size_bytes: file.size,
  };
}
