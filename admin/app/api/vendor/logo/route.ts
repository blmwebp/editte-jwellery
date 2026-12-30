import { NextResponse } from "next/server";
import { db } from "@/lib/firebase-admin";
import { VENDOR_COLLECTION } from "@/lib/auth/vendor";
import { getSessionVendor } from "@/lib/vendor/session";
import { serializeVendor } from "@/lib/vendor/serialize";
import { deletePath, uploadVendorFile } from "@/lib/vendor/storage";

const MAX_LOGO_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_TYPES = ["image/png", "image/jpeg", "image/webp", "image/svg+xml"];

// Magic byte signatures for image file type detection
const IMAGE_MAGIC_BYTES: Record<string, number[]> = {
  "image/png": [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A], // PNG header
  "image/jpeg": [0xFF, 0xD8, 0xFF], // JPEG header
  "image/webp": [0x52, 0x49, 0x46, 0x46], // RIFF (WebP container)
  "image/svg+xml": [0x3C, 0x73, 0x76, 0x67], // <svg (text-based)
};

/**
 * Detect image file type from magic bytes
 */
async function detectImageType(file: File): Promise<string | null> {
  const buffer = await file.slice(0, 16).arrayBuffer();
  const bytes = new Uint8Array(buffer);

  for (const [type, signature] of Object.entries(IMAGE_MAGIC_BYTES)) {
    if (signature.every((byte, index) => bytes[index] === byte)) {
      return type;
    }
  }

  // SVG is text-based, check first 4 bytes for "<svg"
  if (bytes[0] === 0x3C && bytes[1] === 0x73 && bytes[2] === 0x76 && bytes[3] === 0x67) {
    return "image/svg+xml";
  }

  return null;
}

export async function POST(request: Request) {
  const vendor = await getSessionVendor();
  if (!vendor) {
    return NextResponse.json({ message: "Not authenticated." }, { status: 401 });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ message: "Invalid form data." }, { status: 400 });
  }

  const file = form.get("logo");
  if (!(file instanceof File)) {
    return NextResponse.json({ message: "No logo file provided." }, { status: 400 });
  }
  if (!ALLOWED_TYPES.includes(file.type)) {
    return NextResponse.json(
      { message: "Logo must be a PNG, JPEG, WebP, or SVG image." },
      { status: 400 }
    );
  }
  if (file.size > MAX_LOGO_BYTES) {
    return NextResponse.json({ message: "Logo must be 5 MB or smaller." }, { status: 400 });
  }

  // Validate file content using magic bytes
  const detectedType = await detectImageType(file);
  if (detectedType && !ALLOWED_TYPES.includes(detectedType)) {
    return NextResponse.json(
      { message: "File content does not match the declared file type." },
      { status: 400 }
    );
  }

  const uploaded = await uploadVendorFile(vendor.vendorId, "logo", file);

  // Remove the previous logo, if any.
  if (vendor.profile.logoPath) {
    await deletePath(vendor.profile.logoPath);
  }

  await db.collection(VENDOR_COLLECTION).doc(vendor.vendorId).update({
    "profile.logoPath": uploaded.path,
    updatedAt: new Date().toISOString(),
  });

  const updated = await getSessionVendor();
  return NextResponse.json(
    { message: "Logo uploaded.", vendor: updated ? await serializeVendor(updated) : null },
    { status: 200 }
  );
}
