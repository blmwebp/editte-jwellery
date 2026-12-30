import { z } from "zod";

// Password strength validation
const PASSWORD_MIN_LENGTH = 8;
const PASSWORD_MAX_LENGTH = 128;

// Name validation - allows letters, spaces, hyphens, apostrophes
const NAME_REGEX = /^[a-zA-Z\u00C0-\u017F\u0400-\u04FF][a-zA-Z\u00C0-\u017F\u0400-\u04FF\s'\-\.]*[a-zA-Z\u00C0-\u017F\u0400-\u04FF]$/;

// Indian mobile number validation (10 digits)
const INDIAN_MOBILE_REGEX = /^[6-9]\d{9}$/;

// GSTIN validation (15 characters, specific format)
const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}[Z]{1}[0-9A-Z]{1}$/;

// PAN validation (10 characters, specific format)
const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/;

// Indian PIN code validation (6 digits)
const PINCODE_REGEX = /^[1-9][0-9]{5}$/;

// IFSC code validation (11 characters, first 4 letters, last 7 digits)
const IFSC_REGEX = /^[A-Z]{4}0[A-Z0-9]{6}$/;

// URL validation
const URL_REGEX = /^https?:\/\/.+/;

// Common weak passwords to reject
const COMMON_PASSWORDS = [
  "password", "12345678", "qwerty", "abc123", "password123",
  "admin", "welcome", "monkey", "dragon", "master",
  "letmein", "shadow", "sunshine", "princess", "football"
];

/**
 * Schema for initial vendor signup
 */
export const vendorSignupSchema = z.object({
  email: z.string()
    .trim()
    .toLowerCase()
    .min(1, "Email is required")
    .max(254, "Email is too long")
    .email("Invalid email address"),
  password: z.string()
    .min(PASSWORD_MIN_LENGTH, `Password must be at least ${PASSWORD_MIN_LENGTH} characters`)
    .max(PASSWORD_MAX_LENGTH, `Password must be at most ${PASSWORD_MAX_LENGTH} characters`)
    .refine(
      (val) => /[A-Z]/.test(val),
      { message: "Password must contain at least one uppercase letter" }
    )
    .refine(
      (val) => /[a-z]/.test(val),
      { message: "Password must contain at least one lowercase letter" }
    )
    .refine(
      (val) => /[0-9]/.test(val),
      { message: "Password must contain at least one number" }
    )
    .refine(
      (val) => /[!@#$%^&*(),.?":{}|<>]/.test(val),
      { message: "Password must contain at least one special character" }
    )
    .refine(
      (val) => !COMMON_PASSWORDS.includes(val.toLowerCase()),
      { message: "Password is too common. Please choose a stronger password." }
    ),
  brandName: z.string()
    .trim()
    .min(2, "Brand name must be at least 2 characters")
    .max(100, "Brand name must be at most 100 characters")
    .refine(
      (val) => !/^\d+$/.test(val),
      { message: "Brand name cannot be numbers only" }
    )
    .refine(
      (val) => !/^\s*$/.test(val),
      { message: "Brand name cannot be empty or whitespace only" }
    ),
});

export type VendorSignupInput = z.infer<typeof vendorSignupSchema>;

/**
 * Schema for vendor profile update
 */
export const vendorProfileSchema = z.object({
  brandName: z.string()
    .trim()
    .min(2, "Brand name must be at least 2 characters")
    .max(100, "Brand name must be at most 100 characters")
    .refine(
      (val) => !/^\d+$/.test(val),
      { message: "Brand name cannot be numbers only" }
    )
    .optional(),
  brandStory: z.string()
    .trim()
    .max(2000, "Brand story must be at most 2000 characters")
    .optional(),
  about: z.string()
    .trim()
    .max(500, "About must be at most 500 characters")
    .optional(),
  socialLinks: z.object({
    website: z.string()
      .trim()
      .max(255, "Website URL must be at most 255 characters")
      .refine(
        (val) => val === "" || URL_REGEX.test(val),
        { message: "Website must be a valid URL (e.g., https://example.com)" }
      )
      .optional(),
    instagram: z.string()
      .trim()
      .max(255, "Instagram URL must be at most 255 characters")
      .optional(),
    facebook: z.string()
      .trim()
      .max(255, "Facebook URL must be at most 255 characters")
      .optional(),
    youtube: z.string()
      .trim()
      .max(255, "YouTube URL must be at most 255 characters")
      .optional(),
    twitter: z.string()
      .trim()
      .max(255, "Twitter URL must be at most 255 characters")
      .optional(),
  }).optional(),
});

export type VendorProfileInput = z.infer<typeof vendorProfileSchema>;

/**
 * Schema for KYC details (GSTIN, PAN)
 */
export const vendorKycSchema = z.object({
  gstNumber: z.string()
    .trim()
    .toUpperCase()
    .max(15, "GSTIN must be exactly 15 characters")
    .refine(
      (val) => val === "" || GSTIN_REGEX.test(val),
      { message: "Invalid GSTIN format. Format: 22AAAAA0000A1Z5" }
    )
    .optional(),
  panNumber: z.string()
    .trim()
    .toUpperCase()
    .max(10, "PAN must be exactly 10 characters")
    .refine(
      (val) => val === "" || PAN_REGEX.test(val),
      { message: "Invalid PAN format. Format: ABCDE1234F" }
    )
    .optional(),
});

export type VendorKycInput = z.infer<typeof vendorKycSchema>;

/**
 * Schema for bank details
 */
export const vendorBankSchema = z.object({
  accountHolder: z.string()
    .trim()
    .min(2, "Account holder name must be at least 2 characters")
    .max(100, "Account holder name must be at most 100 characters")
    .refine(
      (val) => NAME_REGEX.test(val),
      { message: "Account holder name contains invalid characters" }
    )
    .refine(
      (val) => !/^\d+$/.test(val),
      { message: "Account holder name cannot be numbers only" }
    )
    .optional(),
  accountNumber: z.string()
    .trim()
    .min(9, "Account number must be at least 9 digits")
    .max(18, "Account number must be at most 18 digits")
    .refine(
      (val) => /^\d+$/.test(val),
      { message: "Account number must contain only digits" }
    )
    .optional(),
  ifsc: z.string()
    .trim()
    .toUpperCase()
    .length(11, "IFSC code must be exactly 11 characters")
    .refine(
      (val) => IFSC_REGEX.test(val),
      { message: "Invalid IFSC code format. Format: SBIN0001234" }
    )
    .optional(),
  bankName: z.string()
    .trim()
    .min(2, "Bank name must be at least 2 characters")
    .max(100, "Bank name must be at most 100 characters")
    .optional(),
});

export type VendorBankInput = z.infer<typeof vendorBankSchema>;

/**
 * Schema for pickup address
 */
export const vendorAddressSchema = z.object({
  line1: z.string()
    .trim()
    .min(5, "Address line 1 must be at least 5 characters")
    .max(200, "Address line 1 must be at most 200 characters")
    .refine(
      (val) => !/^\s*$/.test(val),
      { message: "Address line 1 cannot be empty or whitespace only" }
    )
    .optional(),
  line2: z.string()
    .trim()
    .max(200, "Address line 2 must be at most 200 characters")
    .optional(),
  city: z.string()
    .trim()
    .min(2, "City must be at least 2 characters")
    .max(50, "City must be at most 50 characters")
    .refine(
      (val) => /^[a-zA-Z\s]+$/.test(val),
      { message: "City must contain only letters and spaces" }
    )
    .optional(),
  state: z.string()
    .trim()
    .min(2, "State must be at least 2 characters")
    .max(50, "State must be at most 50 characters")
    .refine(
      (val) => /^[a-zA-Z\s]+$/.test(val),
      { message: "State must contain only letters and spaces" }
    )
    .optional(),
  pincode: z.string()
    .trim()
    .length(6, "PIN code must be exactly 6 digits")
    .refine(
      (val) => PINCODE_REGEX.test(val),
      { message: "Invalid PIN code. Must be a valid 6-digit Indian PIN code" }
    )
    .optional(),
  phone: z.string()
    .trim()
    .min(10, "Phone number must be at least 10 digits")
    .max(15, "Phone number must be at most 15 digits")
    .refine(
      (val) => /^\d+$/.test(val),
      { message: "Phone number must contain only digits" }
    )
    .refine(
      (val) => val.length === 10 || val.length === 12,
      { message: "Phone number must be 10 or 12 digits" }
    )
    .optional(),
});

export type VendorAddressInput = z.infer<typeof vendorAddressSchema>;

/**
 * Helper function to format Zod errors for API responses
 */
export function formatZodError(error: z.ZodError): string {
  const issues = error.issues.map((issue) => {
    const path = issue.path.join(".");
    const message = issue.message;
    return `${path}: ${message}`;
  });
  return issues.join("; ");
}
