import { NextResponse } from "next/server";
import { db } from "@/lib/firebase-admin";
import {
  VENDOR_COLLECTION,
  getVendorByEmail,
  hashPassword,
} from "@/lib/auth/vendor";
import { createOtp } from "@/lib/vendor/otp";
import { sendVendorOtpEmail } from "@/lib/resend";
import {
  createEmptyBankDetails,
  createEmptyPickupAddress,
  createEmptyVendorShipping,
  createEmptyVendorKyc,
  createEmptyVendorProfile,
} from "@/lib/vendor/types";
import {
  vendorSignupSchema,
  type VendorSignupInput,
  formatZodError,
} from "@/lib/vendor/validation";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Invalid request body." }, { status: 400 });
  }

  // Validate input using Zod schema
  const validationResult = vendorSignupSchema.safeParse(body);
  if (!validationResult.success) {
    return NextResponse.json(
      { message: formatZodError(validationResult.error) },
      { status: 400 }
    );
  }

  const { email, password, brandName } = validationResult.data as VendorSignupInput;

  // Check for duplicate email
  const existing = await getVendorByEmail(email);
  if (existing) {
    return NextResponse.json(
      { message: "An account with this email already exists." },
      { status: 409 }
    );
  }

  const passwordHash = await hashPassword(password);
  const now = new Date().toISOString();

  const ref = db.collection(VENDOR_COLLECTION).doc();
  await ref.set({
    email,
    passwordHash,
    emailVerified: false,
    status: "incomplete",
    rejectionReason: null,
    profile: { ...createEmptyVendorProfile(), brandName },
    kyc: createEmptyVendorKyc(),
    bankDetails: createEmptyBankDetails(),
    pickupAddress: createEmptyPickupAddress(),
    commission: { accepted: false, acceptedAt: null },
    shipping: createEmptyVendorShipping(),
    createdAt: now,
    updatedAt: now,
    approvedAt: null,
    approvedBy: null,
  });

  const otpResult = await createOtp(ref.id, "signup");
  if (!otpResult.ok) {
    return NextResponse.json({ message: otpResult.message }, { status: otpResult.status });
  }

  try {
    await sendVendorOtpEmail(email, otpResult.otp, "signup");
  } catch {
    return NextResponse.json(
      { message: "Failed to send verification email. Please try again." },
      { status: 500 }
    );
  }

  return NextResponse.json(
    {
      message: "Verification code sent to your email.",
      verificationRequired: true,
      purpose: "signup",
    },
    { status: 201 }
  );
}
