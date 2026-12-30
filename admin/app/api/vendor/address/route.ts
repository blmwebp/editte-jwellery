import { NextResponse } from "next/server";
import { db } from "@/lib/firebase-admin";
import { VENDOR_COLLECTION } from "@/lib/auth/vendor";
import { getSessionVendor } from "@/lib/vendor/session";
import { serializeVendor } from "@/lib/vendor/serialize";
import { registerVendorWarehouse } from "@/lib/vendor/shipping";
import {
  vendorAddressSchema,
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
  const validationResult = vendorAddressSchema.safeParse(body);
  if (!validationResult.success) {
    return NextResponse.json(
      { message: formatZodError(validationResult.error) },
      { status: 400 }
    );
  }

  const validatedData = validationResult.data;

  const pickupAddress = {
    line1: validatedData.line1 ?? vendor.pickupAddress.line1,
    line2: validatedData.line2 ?? vendor.pickupAddress.line2,
    city: validatedData.city ?? vendor.pickupAddress.city,
    state: validatedData.state ?? vendor.pickupAddress.state,
    pincode: validatedData.pincode ?? vendor.pickupAddress.pincode,
    phone: validatedData.phone ?? vendor.pickupAddress.phone,
  };

  await db.collection(VENDOR_COLLECTION).doc(vendor.vendorId).update({
    pickupAddress,
    updatedAt: new Date().toISOString(),
  });

  // Approved vendors already have a Shiprocket pickup location tied to the
  // old address. Shiprocket pickup locations can't be edited, so a changed
  // address is registered as a new location and shipping points at it.
  // Best-effort: the address update itself always succeeds.
  const addressChanged =
    pickupAddress.line1 !== vendor.pickupAddress.line1 ||
    pickupAddress.line2 !== vendor.pickupAddress.line2 ||
    pickupAddress.city !== vendor.pickupAddress.city ||
    pickupAddress.state !== vendor.pickupAddress.state ||
    pickupAddress.pincode !== vendor.pickupAddress.pincode ||
    pickupAddress.phone !== vendor.pickupAddress.phone;

  if (addressChanged && vendor.status === "approved") {
    const shipping = await registerVendorWarehouse(
      vendor.vendorId,
      vendor.profile.brandName || "Vendor",
      pickupAddress
    );
    await db.collection(VENDOR_COLLECTION).doc(vendor.vendorId).update({
      shipping,
      updatedAt: new Date().toISOString(),
    });
  }

  const updated = await getSessionVendor();
  return NextResponse.json(
    { message: "Pickup address updated.", vendor: updated ? await serializeVendor(updated) : null },
    { status: 200 }
  );
}
