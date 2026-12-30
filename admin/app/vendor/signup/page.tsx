"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  pageCentered,
  authWordmark,
  authWordmarkSub,
  card,
  heading,
  muted,
  label,
  input,
  otpInput,
  buttonPrimaryBlock,
  banner,
  linkMuted,
  linkStrong,
} from "@/app/theme";

type FormErrors = {
  brandName?: string;
  email?: string;
  password?: string;
};

export default function VendorSignupPage() {
  const router = useRouter();

  const [step, setStep] = useState<"form" | "otp">("form");
  const [brandName, setBrandName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [errors, setErrors] = useState<FormErrors>({});

  const notify = (msg: string, error = false) => {
    setMessage(msg);
    setIsError(error);
  };

  // Clear field error when user starts typing
  const clearFieldError = (field: keyof FormErrors) => {
    setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  // Validate brand name
  const validateBrandName = (value: string): string | null => {
    const trimmed = value.trim();
    if (!trimmed) return "Brand name is required";
    if (trimmed.length < 2) return "Brand name must be at least 2 characters";
    if (trimmed.length > 100) return "Brand name must be at most 100 characters";
    if (/^\d+$/.test(trimmed)) return "Brand name cannot be numbers only";
    if (/^\s*$/.test(trimmed)) return "Brand name cannot be empty or whitespace only";
    return null;
  };

  // Validate email
  const validateEmail = (value: string): string | null => {
    const trimmed = value.trim().toLowerCase();
    if (!trimmed) return "Email is required";
    if (trimmed.length > 254) return "Email is too long";
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmed)) return "Invalid email address";
    return null;
  };

  // Validate password
  const validatePassword = (value: string): string | null => {
    if (!value) return "Password is required";
    if (value.length < 8) return "Password must be at least 8 characters";
    if (value.length > 128) return "Password must be at most 128 characters";
    if (!/[A-Z]/.test(value)) return "Password must contain at least one uppercase letter";
    if (!/[a-z]/.test(value)) return "Password must contain at least one lowercase letter";
    if (!/[0-9]/.test(value)) return "Password must contain at least one number";
    if (!/[!@#$%^&*(),.?":{}|<>]/.test(value)) return "Password must contain at least one special character";
    const commonPasswords = [
      "password", "12345678", "qwerty", "abc123", "password123",
      "admin", "welcome", "monkey", "dragon", "master",
      "letmein", "shadow", "sunshine", "princess", "football"
    ];
    if (commonPasswords.includes(value.toLowerCase())) {
      return "Password is too common. Please choose a stronger password.";
    }
    return null;
  };

  const handleSignup = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    
    // Clear previous errors
    setErrors({});
    
    // Validate all fields
    const brandNameError = validateBrandName(brandName);
    const emailError = validateEmail(email);
    const passwordError = validatePassword(password);

    if (brandNameError) setErrors((prev) => ({ ...prev, brandName: brandNameError }));
    if (emailError) setErrors((prev) => ({ ...prev, email: emailError }));
    if (passwordError) setErrors((prev) => ({ ...prev, password: passwordError }));

    if (brandNameError || emailError || passwordError) {
      notify("Please fix the errors above.", true);
      return;
    }

    setLoading(true);
    notify("");

    try {
      const res = await fetch("/api/vendor/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          email: email.trim().toLowerCase(), 
          password, 
          brandName: brandName.trim() 
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        notify(data.message || "Sign up failed.", true);
        return;
      }

      setStep("otp");
      notify("We sent a 6-digit code to your email.");
    } catch {
      notify("Unable to sign up right now. Please try again.", true);
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    notify("");

    try {
      const res = await fetch("/api/vendor/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim().toLowerCase(), otp, purpose: "signup" }),
      });
      const data = await res.json();

      if (!res.ok || !data.authenticated) {
        notify(data.message || "Invalid code.", true);
        return;
      }

      notify("Email verified. Redirecting to your dashboard...");
      router.push("/vendor/dashboard");
      router.refresh();
    } catch {
      notify("Verification failed. Please try again.", true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className={pageCentered}>
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <p className={`${authWordmark} text-heading`}>editte</p>
          <p className={`${authWordmarkSub} text-muted`}>Vendor Portal</p>
        </div>

        <section className={card}>
        <h1 className={`mb-2 ${heading}`}>
          Vendor Sign Up
        </h1>
        <p className={`mb-6 ${muted}`}>
          {step === "form"
            ? "Create your vendor account to list your brand."
            : "Enter the verification code sent to your email."}
        </p>

        {step === "form" ? (
          <form onSubmit={handleSignup} className="space-y-5">
            <div>
              <label className={label}>
                Brand name
              </label>
              <input
                type="text"
                value={brandName}
                onChange={(e) => {
                  setBrandName(e.target.value);
                  clearFieldError("brandName");
                }}
                className={input}
                placeholder="Your brand name"
              />
              {errors.brandName && (
                <p className="mt-1 text-xs text-red-500">{errors.brandName}</p>
              )}
            </div>
            <div>
              <label className={label}>
                Email
              </label>
              <input
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  clearFieldError("email");
                }}
                required
                className={input}
                placeholder="you@example.com"
              />
              {errors.email && (
                <p className="mt-1 text-xs text-red-500">{errors.email}</p>
              )}
            </div>
            <div>
              <label className={label}>
                Password
              </label>
              <input
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  clearFieldError("password");
                }}
                required
                className={input}
                placeholder="Min 8 chars, 1 uppercase, 1 lowercase, 1 number, 1 special char"
              />
              {errors.password && (
                <p className="mt-1 text-xs text-red-500">{errors.password}</p>
              )}
            </div>
            <button type="submit" disabled={loading} className={buttonPrimaryBlock}>
              {loading ? "Creating account..." : "Create account"}
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerify} className="space-y-5">
            <div>
              <label className={label}>
                Verification code
              </label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                required
                className={otpInput}
                placeholder="000000"
              />
            </div>
            <button
              type="submit"
              disabled={loading || otp.length !== 6}
              className={buttonPrimaryBlock}
            >
              {loading ? "Verifying..." : "Verify & continue"}
            </button>
            <button
              type="button"
              onClick={() => {
                setStep("form");
                setOtp("");
                notify("");
              }}
              className={`w-full text-center text-sm ${linkMuted}`}
            >
              Back
            </button>
          </form>
        )}

        {message ? (
          <p className={`mt-4 ${banner(isError)}`}>
            {message}
          </p>
        ) : null}

        <p className="mt-6 text-center text-sm text-muted">
          Already have an account?{" "}
          <Link href="/vendor/login" className={linkStrong}>
            Log in
          </Link>
        </p>
        </section>
      </div>
    </main>
  );
}
