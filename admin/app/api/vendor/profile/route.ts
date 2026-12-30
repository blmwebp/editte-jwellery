import { NextResponse } from "next/server";
import { db } from "@/lib/firebase-admin";
import { VENDOR_COLLECTION } from "@/lib/auth/vendor";
import { getSessionVendor } from "@/lib/vendor/session";
import { serializeVendor } from "@/lib/vendor/serialize";
import {
  vendorProfileSchema,
  formatZodError,
} from "@/lib/vendor/validation";

export async function PUT(request: Request) {
  const vendor = await getSessionVendor();
  if (!vendor) {
    return NextResponse.json({ message: "Not authenticated." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Invalid request body." }, { status: 400 });
  }

  // Validate input using Zod schema
  const validationResult = vendorProfileSchema.safeParse(body);
  if (!validationResult.success) {
    return NextResponse.json(
      { message: formatZodError(validationResult.error) },
      { status: 400 }
    );
  }

  const validatedData = validationResult.data;

  const updatedProfile = {
    brandName: validatedData.brandName ?? vendor.profile.brandName,
    brandStory: validatedData.brandStory ?? vendor.profile.brandStory,
    about: validatedData.about ?? vendor.profile.about,
    logoPath: vendor.profile.logoPath,
    socialLinks: validatedData.socialLinks ?? vendor.profile.socialLinks,
  };

  await db.collection(VENDOR_COLLECTION).doc(vendor.vendorId).update({
    profile: updatedProfile,
    updatedAt: new Date().toISOString(),
  });

  const updated = await getSessionVendor();
  return NextResponse.json(
    { message: "Profile updated.", vendor: updated ? await serializeVendor(updated) : null },
    { status: 200 }
  );
}
