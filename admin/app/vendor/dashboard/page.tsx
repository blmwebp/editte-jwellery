"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import DevAutofill from "./dev-autofill";
import ProductsPanel from "./products-panel";
import InventoryPanel from "./inventory-panel";
import SalesPanel from "./sales-panel";
import OrdersPanel from "./orders-panel";
import DashboardShell, { type ShellNavItem } from "@/app/components/dashboard-shell";
import {
  banner as bannerClass,
  buttonChipActive,
  buttonChipInactive,
  buttonDanger,
  buttonOutline,
  buttonPrimary,
  chipBase,
  input,
  label as labelClass,
  linkMuted,
  panel,
  sidebarButton,
  statusBanner,
  subheading,
  textarea,
} from "@/app/theme";

type SocialLinks = {
  website?: string;
  instagram?: string;
  facebook?: string;
  youtube?: string;
  twitter?: string;
};

type VendorDoc = {
  id: string;
  name: string;
  contentType: string;
  uploadedAt: string;
  url: string;
};

type Vendor = {
  vendorId: string;
  email: string;
  emailVerified: boolean;
  status: "incomplete" | "pending" | "under_review" | "approved" | "rejected";
  rejectionReason: string | null;
  completeness: { complete: boolean; missing: string[] };
  profile: {
    brandName: string;
    brandStory: string;
    about: string;
    logoUrl: string;
    socialLinks: SocialLinks;
  };
  kyc: { gstNumber: string; panNumber: string; documents: VendorDoc[] };
  bankDetails: {
    accountHolder: string;
    accountNumber: string;
    ifsc: string;
    bankName: string;
  };
  pickupAddress: {
    line1: string;
    line2: string;
    city: string;
    state: string;
    pincode: string;
    phone: string;
  };
  commission: { accepted: boolean; acceptedAt: string | null };
};

const MAX_DOCUMENTS = 10;

const TABS = [
  { id: "profile", label: "Brand Profile" },
  { id: "kyc", label: "KYC & Documents" },
  { id: "bank", label: "Bank Details" },
  { id: "address", label: "Pickup Address" },
  { id: "commission", label: "Part of money" },
  { id: "account", label: "Account" },
] as const;

type TabId = (typeof TABS)[number]["id"];

const inputClass = input;
const primaryBtn = buttonPrimary;
const outlineBtn = buttonOutline;

export default function VendorDashboardPage() {
  const router = useRouter();

  const [vendor, setVendor] = useState<Vendor | null>(null);
  const [loading, setLoading] = useState(true);
  const [section, setSection] = useState<"account" | "products" | "inventory" | "orders" | "sales">("account");
  const [uploadQueueCount, setUploadQueueCount] = useState(0);
  const [tab, setTab] = useState<TabId>("profile");
  const [banner, setBanner] = useState<{ text: string; error: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // Section-local form state
  const [profileForm, setProfileForm] = useState({
    brandName: "",
    brandStory: "",
    about: "",
    social: {} as SocialLinks,
  });
  const [kycForm, setKycForm] = useState({ gstNumber: "", panNumber: "" });
  const [bankForm, setBankForm] = useState({
    accountHolder: "",
    accountNumber: "",
    ifsc: "",
    bankName: "",
  });
  const [addressForm, setAddressForm] = useState({
    line1: "",
    line2: "",
    city: "",
    state: "",
    pincode: "",
    phone: "",
  });
  const [docName, setDocName] = useState("");
  
  // Form error states
  const [profileErrors, setProfileErrors] = useState<Record<string, string | undefined>>({});
  const [kycErrors, setKycErrors] = useState<Record<string, string | undefined>>({});
  const [bankErrors, setBankErrors] = useState<Record<string, string | undefined>>({});
  const [addressErrors, setAddressErrors] = useState<Record<string, string | undefined>>({});

  const logoInputRef = useRef<HTMLInputElement>(null);
  const docInputRef = useRef<HTMLInputElement>(null);

  const hydrate = useCallback((v: Vendor) => {
    setVendor(v);
    setProfileForm({
      brandName: v.profile.brandName,
      brandStory: v.profile.brandStory,
      about: v.profile.about,
      social: v.profile.socialLinks ?? {},
    });
    setKycForm({ gstNumber: v.kyc.gstNumber, panNumber: v.kyc.panNumber });
    setBankForm({ ...v.bankDetails });
    setAddressForm({ ...v.pickupAddress });
  }, []);

  const loadVendor = useCallback(async () => {
    try {
      const res = await fetch("/api/vendor/me", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok || !data.authenticated) {
        router.replace("/vendor/login");
        return;
      }
      hydrate(data.vendor as Vendor);
    } catch {
      router.replace("/vendor/login");
    } finally {
      setLoading(false);
    }
  }, [router, hydrate]);

  useEffect(() => {
    void loadVendor();
  }, [loadVendor]);

  const notify = (text: string, error = false) => setBanner({ text, error });

  const request = async (
    url: string,
    options: RequestInit,
    successMsg: string
  ) => {
    setBusy(true);
    setBanner(null);
    try {
      const res = await fetch(url, options);
      const data = await res.json();
      if (!res.ok) {
        notify(data.message || "Something went wrong.", true);
        return false;
      }
      if (data.vendor) hydrate(data.vendor as Vendor);
      notify(data.message || successMsg);
      return true;
    } catch {
      notify("Request failed. Please try again.", true);
      return false;
    } finally {
      setBusy(false);
    }
  };

  const saveJson = (url: string, method: string, body: unknown, msg: string) =>
    request(
      url,
      {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      },
      msg
    );

  // Validation helpers
  const clearFormErrors = (setter: (errors: Record<string, string | undefined>) => void) => {
    setter({});
  };

  const validateProfile = (): boolean => {
    const errors: Record<string, string> = {};
    
    if (!profileForm.brandName.trim()) {
      errors.brandName = "Brand name is required";
    } else if (profileForm.brandName.trim().length < 2) {
      errors.brandName = "Brand name must be at least 2 characters";
    } else if (profileForm.brandName.trim().length > 100) {
      errors.brandName = "Brand name must be at most 100 characters";
    } else if (/^\d+$/.test(profileForm.brandName.trim())) {
      errors.brandName = "Brand name cannot be numbers only";
    }
    
    if (profileForm.brandStory && profileForm.brandStory.trim().length > 2000) {
      errors.brandStory = "Brand story must be at most 2000 characters";
    }
    
    if (profileForm.about && profileForm.about.trim().length > 500) {
      errors.about = "About must be at most 500 characters";
    }
    
    if (profileForm.social.website && profileForm.social.website.trim()) {
      const urlRegex = /^https?:\/\/.+/;
      if (!urlRegex.test(profileForm.social.website.trim())) {
        errors.website = "Website must be a valid URL (e.g., https://example.com)";
      }
    }
    
    setProfileErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const validateKyc = (): boolean => {
    const errors: Record<string, string> = {};
    
    if (kycForm.gstNumber && kycForm.gstNumber.trim()) {
      const gstRegex = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}[Z]{1}[0-9A-Z]{1}$/;
      if (kycForm.gstNumber.trim().length !== 15) {
        errors.gstNumber = "GSTIN must be exactly 15 characters";
      } else if (!gstRegex.test(kycForm.gstNumber.trim().toUpperCase())) {
        errors.gstNumber = "Invalid GSTIN format. Format: 22AAAAA0000A1Z5";
      }
    }
    
    if (kycForm.panNumber && kycForm.panNumber.trim()) {
      const panRegex = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/;
      if (kycForm.panNumber.trim().length !== 10) {
        errors.panNumber = "PAN must be exactly 10 characters";
      } else if (!panRegex.test(kycForm.panNumber.trim().toUpperCase())) {
        errors.panNumber = "Invalid PAN format. Format: ABCDE1234F";
      }
    }
    
    setKycErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const validateBank = (): boolean => {
    const errors: Record<string, string> = {};
    
    if (bankForm.accountHolder && bankForm.accountHolder.trim()) {
      const nameRegex = /^[a-zA-Z\u00C0-\u017F\u0400-\u04FF][a-zA-Z\u00C0-\u017F\u0400-\u04FF\s'\-\.]*[a-zA-Z\u00C0-\u017F\u0400-\u04FF]$/;
      if (bankForm.accountHolder.trim().length < 2) {
        errors.accountHolder = "Account holder name must be at least 2 characters";
      } else if (bankForm.accountHolder.trim().length > 100) {
        errors.accountHolder = "Account holder name must be at most 100 characters";
      } else if (!nameRegex.test(bankForm.accountHolder.trim())) {
        errors.accountHolder = "Account holder name contains invalid characters";
      } else if (/^\d+$/.test(bankForm.accountHolder.trim())) {
        errors.accountHolder = "Account holder name cannot be numbers only";
      }
    }
    
    if (bankForm.accountNumber && bankForm.accountNumber.trim()) {
      if (!/^\d+$/.test(bankForm.accountNumber.trim())) {
        errors.accountNumber = "Account number must contain only digits";
      } else if (bankForm.accountNumber.trim().length < 9) {
        errors.accountNumber = "Account number must be at least 9 digits";
      } else if (bankForm.accountNumber.trim().length > 18) {
        errors.accountNumber = "Account number must be at most 18 digits";
      }
    }
    
    if (bankForm.ifsc && bankForm.ifsc.trim()) {
      const ifscRegex = /^[A-Z]{4}0[A-Z0-9]{6}$/;
      if (bankForm.ifsc.trim().length !== 11) {
        errors.ifsc = "IFSC code must be exactly 11 characters";
      } else if (!ifscRegex.test(bankForm.ifsc.trim().toUpperCase())) {
        errors.ifsc = "Invalid IFSC code format. Format: SBIN0001234";
      }
    }
    
    if (bankForm.bankName && bankForm.bankName.trim()) {
      if (bankForm.bankName.trim().length < 2) {
        errors.bankName = "Bank name must be at least 2 characters";
      } else if (bankForm.bankName.trim().length > 100) {
        errors.bankName = "Bank name must be at most 100 characters";
      }
    }
    
    setBankErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const validateAddress = (): boolean => {
    const errors: Record<string, string> = {};
    
    if (addressForm.line1 && addressForm.line1.trim()) {
      if (addressForm.line1.trim().length < 5) {
        errors.line1 = "Address line 1 must be at least 5 characters";
      } else if (addressForm.line1.trim().length > 200) {
        errors.line1 = "Address line 1 must be at most 200 characters";
      } else if (/^\s*$/.test(addressForm.line1.trim())) {
        errors.line1 = "Address line 1 cannot be empty or whitespace only";
      }
    }
    
    if (addressForm.line2 && addressForm.line2.trim().length > 200) {
      errors.line2 = "Address line 2 must be at most 200 characters";
    }
    
    if (addressForm.city && addressForm.city.trim()) {
      if (addressForm.city.trim().length < 2) {
        errors.city = "City must be at least 2 characters";
      } else if (addressForm.city.trim().length > 50) {
        errors.city = "City must be at most 50 characters";
      } else if (!/^[a-zA-Z\s]+$/.test(addressForm.city.trim())) {
        errors.city = "City must contain only letters and spaces";
      }
    }
    
    if (addressForm.state && addressForm.state.trim()) {
      if (addressForm.state.trim().length < 2) {
        errors.state = "State must be at least 2 characters";
      } else if (addressForm.state.trim().length > 50) {
        errors.state = "State must be at most 50 characters";
      } else if (!/^[a-zA-Z\s]+$/.test(addressForm.state.trim())) {
        errors.state = "State must contain only letters and spaces";
      }
    }
    
    if (addressForm.pincode && addressForm.pincode.trim()) {
      const pincodeRegex = /^[1-9][0-9]{5}$/;
      if (addressForm.pincode.trim().length !== 6) {
        errors.pincode = "PIN code must be exactly 6 digits";
      } else if (!pincodeRegex.test(addressForm.pincode.trim())) {
        errors.pincode = "Invalid PIN code. Must be a valid 6-digit Indian PIN code";
      }
    }
    
    if (addressForm.phone && addressForm.phone.trim()) {
      if (!/^\d+$/.test(addressForm.phone.trim())) {
        errors.phone = "Phone number must contain only digits";
      } else if (addressForm.phone.trim().length < 10 || addressForm.phone.trim().length > 15) {
        errors.phone = "Phone number must be 10 or 12 digits";
      }
    }
    
    setAddressErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadVendor();
    setRefreshing(false);
  };

  const handleLogout = async () => {
    await fetch("/api/vendor/logout", { method: "POST" });
    router.replace("/vendor/login");
    router.refresh();
  };

  const handleLogoUpload = async (file: File) => {
    const form = new FormData();
    form.append("logo", file);
    await request("/api/vendor/logo", { method: "POST", body: form }, "Logo uploaded.");
    if (logoInputRef.current) logoInputRef.current.value = "";
  };

  const handleDocUpload = async (file: File) => {
    const form = new FormData();
    form.append("file", file);
    form.append("name", docName || file.name);
    const ok = await request(
      "/api/vendor/documents",
      { method: "POST", body: form },
      "Document uploaded."
    );
    if (ok) setDocName("");
    if (docInputRef.current) docInputRef.current.value = "";
  };

  const handleSubmit = async () => {
    await request(
      "/api/vendor/submit",
      { method: "POST" },
      "Profile submitted for approval."
    );
  };

  const handleDeleteAccount = async () => {
    if (!confirm("Delete your account permanently? This cannot be undone.")) return;
    setBusy(true);
    try {
      const res = await fetch("/api/vendor/account", { method: "DELETE" });
      if (res.ok) {
        router.replace("/vendor/signup");
        router.refresh();
      } else {
        notify("Failed to delete account.", true);
      }
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background">
        <p className="text-sm text-muted">Loading your dashboard...</p>
      </main>
    );
  }

  if (!vendor) return null;

  const statusStyles: Record<Vendor["status"], string> = statusBanner;
  const statusText: Record<Vendor["status"], string> = {
    incomplete:
      "Complete every section below, then submit your profile for admin approval.",
    pending:
      "Your profile has been submitted and is awaiting admin approval.",
    under_review:
      "Your profile is under review. We'll notify you once a decision is made.",
    approved: "Your account has been approved. You're all set!",
    rejected: `Your account was rejected. ${vendor.rejectionReason ?? ""}`,
  };

  const canSubmit =
    (vendor.status === "incomplete" || vendor.status === "rejected") &&
    vendor.completeness.complete;
  const showSubmitCard =
    vendor.status === "incomplete" || vendor.status === "rejected";

  const navItems: readonly ShellNavItem[] = [
    { id: "account", label: "Account & Details", icon: "⚙" },
    { id: "products", label: "Products", icon: "◻", badge: uploadQueueCount },
    { id: "inventory", label: "Inventory", icon: "⊙" },
    { id: "orders", label: "Orders", icon: "▣" },
    { id: "sales", label: "Sales", icon: "◈" },
  ];

  return (
    <DashboardShell
      subtitle="Vendor Portal"
      items={navItems}
      active={section}
      onSelect={(id) =>
        setSection(id as "account" | "products" | "inventory" | "orders" | "sales")
      }
      meta={
        <>
          <p className="truncate font-heading text-sm text-white/90">
            {vendor.profile.brandName || "Vendor"}
          </p>
          <p className="mt-0.5 truncate text-xs text-white/40">{vendor.email}</p>
        </>
      }
      headerAction={
        <button
          type="button"
          onClick={handleRefresh}
          disabled={refreshing}
          className="shrink-0 text-white/40 transition-colors hover:text-white disabled:opacity-40"
          title="Refresh data"
        >
          <span className={refreshing ? "inline-block animate-spin" : ""}>↻</span>
        </button>
      }
      footer={
        <button
          type="button"
          onClick={handleLogout}
          className={sidebarButton}
        >
          <span className="w-5 text-center text-base">→</span>
          {busy ? "Signing out…" : "Sign out"}
        </button>
      }
    >
      {/* Both panels stay mounted so the upload queue survives section switches. */}
          <div className={section !== "products" ? "hidden" : ""}>
            <ProductsPanel
              vendorStatus={vendor.status}
              brandName={vendor.profile.brandName}
              onQueueChange={setUploadQueueCount}
            />
          </div>
          <div className={section !== "inventory" ? "hidden" : ""}>
            <InventoryPanel />
          </div>
          <div className={section !== "orders" ? "hidden" : ""}>
            {section === "orders" ? <OrdersPanel /> : null}
          </div>
          <div className={section !== "sales" ? "hidden" : ""}>
            <SalesPanel />
          </div>
          <div
            className={
              section === "products" ||
              section === "inventory" ||
              section === "orders" ||
              section === "sales"
                ? "hidden"
                : ""
            }
          >
              <div className={`mb-6 ${statusStyles[vendor.status]}`}>
          <span className="uppercase tracking-[0.15em]">{vendor.status.replace("_", " ")}</span> — {statusText[vendor.status]}
        </div>

        {process.env.NODE_ENV !== "production" ? (
          <DevAutofill onDone={loadVendor} />
        ) : null}

        {showSubmitCard ? (
          <div className="mb-6 rounded-xl border border-border bg-surface p-5">
            {vendor.completeness.complete ? (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-foreground">
                  All required sections are complete. Submit your profile for admin
                  approval.
                </p>
                <button
                  type="button"
                  disabled={busy || !canSubmit}
                  onClick={handleSubmit}
                  className={buttonPrimary}
                >
                  {busy ? "Submitting..." : "Submit for approval"}
                </button>
              </div>
            ) : (
              <div>
                <p className="mb-2 text-xs uppercase tracking-[0.15em] text-heading">
                  Complete these {vendor.completeness.missing.length} item(s) to submit
                  for approval:
                </p>
                <ul className="list-inside list-disc space-y-1 text-sm text-muted">
                  {vendor.completeness.missing.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        ) : null}

        <nav className="mb-6 flex flex-wrap gap-2">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTab(t.id);
                setBanner(null);
              }}
              className={`${chipBase} ${
                tab === t.id ? buttonChipActive : buttonChipInactive
              }`}
            >
              {t.label}
            </button>
          ))}
        </nav>

        {banner ? (
          <p className={`mb-6 ${bannerClass(banner.error)}`}>
            {banner.text}
          </p>
        ) : null}

        <section className={panel}>
          {tab === "profile" ? (
            <div className="space-y-6">
              <div className="flex items-center gap-4">
                {vendor.profile.logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={vendor.profile.logoUrl}
                    alt="Brand logo"
                    className="h-16 w-16 rounded-full border border-border object-cover"
                  />
                ) : (
                  <div className="flex h-16 w-16 items-center justify-center rounded-full border border-dashed border-input text-xs text-muted">
                    Logo
                  </div>
                )}
                <div>
                  <input
                    ref={logoInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleLogoUpload(f);
                    }}
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => logoInputRef.current?.click()}
                    className={outlineBtn}
                  >
                    Upload logo
                  </button>
                  <p className="mt-1 text-xs text-muted">
                    PNG, JPEG, WebP or SVG, up to 5 MB.
                  </p>
                </div>
              </div>

              <div>
                <label className={labelClass}>Brand name</label>
                <input
                  className={inputClass}
                  value={profileForm.brandName}
                  onChange={(e) => {
                    setProfileForm((p) => ({ ...p, brandName: e.target.value }));
                    setProfileErrors((prev) => ({ ...prev, brandName: undefined }));
                  }}
                />
                {profileErrors.brandName && (
                  <p className="mt-1 text-xs text-red-500">{profileErrors.brandName}</p>
                )}
              </div>
              <div>
                <label className={labelClass}>Brand story</label>
                <textarea
                  className={textarea}
                  value={profileForm.brandStory}
                  onChange={(e) => {
                    setProfileForm((p) => ({ ...p, brandStory: e.target.value }));
                    setProfileErrors((prev) => ({ ...prev, brandStory: undefined }));
                  }}
                  placeholder="Tell customers the story behind your brand."
                />
                {profileErrors.brandStory && (
                  <p className="mt-1 text-xs text-red-500">{profileErrors.brandStory}</p>
                )}
              </div>
              <div>
                <label className={labelClass}>About</label>
                <textarea
                  className={textarea}
                  value={profileForm.about}
                  onChange={(e) => {
                    setProfileForm((p) => ({ ...p, about: e.target.value }));
                    setProfileErrors((prev) => ({ ...prev, about: undefined }));
                  }}
                  placeholder="A short description about your brand."
                />
                {profileErrors.about && (
                  <p className="mt-1 text-xs text-red-500">{profileErrors.about}</p>
                )}
              </div>

              <div className="grid gap-x-5 gap-y-6 sm:grid-cols-2">
                {(["website", "instagram", "facebook", "youtube", "twitter"] as const).map(
                  (key) => (
                    <div key={key}>
                      <label className={`${labelClass} capitalize`}>
                        {key}
                        {key === "website" ? " *" : " (optional)"}
                      </label>
                      <input
                        className={inputClass}
                        value={profileForm.social[key] ?? ""}
                        required={key === "website"}
                        onChange={(e) => {
                          setProfileForm((p) => ({
                            ...p,
                            social: { ...p.social, [key]: e.target.value },
                          }));
                          setProfileErrors((prev) => ({ ...prev, [key]: undefined }));
                        }}
                        placeholder={`https://...`}
                      />
                      {profileErrors[key] && (
                        <p className="mt-1 text-xs text-red-500">{profileErrors[key]}</p>
                      )}
                    </div>
                  )
                )}
              </div>

              <button
                type="button"
                disabled={busy}
                className={primaryBtn}
                onClick={() => {
                  clearFormErrors(setProfileErrors);
                  if (validateProfile()) {
                    saveJson(
                      "/api/vendor/profile",
                      "PUT",
                      {
                        brandName: profileForm.brandName,
                        brandStory: profileForm.brandStory,
                        about: profileForm.about,
                        socialLinks: profileForm.social,
                      },
                      "Profile saved."
                    );
                  } else {
                    notify("Please fix the errors above.", true);
                  }
                }}
              >
                {busy ? "Saving..." : "Save profile"}
              </button>
            </div>
          ) : null}

          {tab === "kyc" ? (
            <div className="space-y-6">
              <div className="grid gap-x-5 gap-y-6 sm:grid-cols-2">
                <div>
                  <label className={labelClass}>GST number</label>
                  <input
                    className={inputClass}
                    value={kycForm.gstNumber}
                    onChange={(e) => {
                      setKycForm((k) => ({ ...k, gstNumber: e.target.value }));
                      setKycErrors((prev) => ({ ...prev, gstNumber: undefined }));
                    }}
                    placeholder="22AAAAA0000A1Z5"
                  />
                  {kycErrors.gstNumber && (
                    <p className="mt-1 text-xs text-red-500">{kycErrors.gstNumber}</p>
                  )}
                </div>
                <div>
                  <label className={labelClass}>PAN number</label>
                  <input
                    className={inputClass}
                    value={kycForm.panNumber}
                    onChange={(e) => {
                      setKycForm((k) => ({ ...k, panNumber: e.target.value }));
                      setKycErrors((prev) => ({ ...prev, panNumber: undefined }));
                    }}
                    placeholder="AAAAA0000A"
                  />
                  {kycErrors.panNumber && (
                    <p className="mt-1 text-xs text-red-500">{kycErrors.panNumber}</p>
                  )}
                </div>
              </div>
              <button
                type="button"
                disabled={busy}
                className={primaryBtn}
                onClick={() => {
                  clearFormErrors(setKycErrors);
                  if (validateKyc()) {
                    saveJson("/api/vendor/documents", "PUT", kycForm, "KYC saved.");
                  } else {
                    notify("Please fix the errors above.", true);
                  }
                }}
              >
                {busy ? "Saving..." : "Save KYC details"}
              </button>

              <hr className="border-border" />

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <h3 className={subheading}>
                    Business documents
                  </h3>
                  <span className="text-[10px] uppercase tracking-[0.12em] text-muted">
                    {vendor.kyc.documents.length}/{MAX_DOCUMENTS} uploaded
                  </span>
                </div>

                {vendor.kyc.documents.length ? (
                  <ul className="mb-4 space-y-2">
                    {vendor.kyc.documents.map((doc) => (
                      <li
                        key={doc.id}
                        className="flex items-center justify-between rounded-lg border border-border px-4 py-2.5 text-sm"
                      >
                        <a
                          href={doc.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`truncate ${linkMuted}`}
                        >
                          {doc.name}
                        </a>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            saveJson(
                              "/api/vendor/documents",
                              "DELETE",
                              { documentId: doc.id },
                              "Document removed."
                            )
                          }
                          className="ml-3 shrink-0 text-[10px] uppercase tracking-[0.15em] text-danger transition-colors hover:opacity-70"
                        >
                          Remove
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mb-4 text-sm text-muted">
                    No documents uploaded yet. Upload GST, PAN, or other business proof.
                  </p>
                )}

                {vendor.kyc.documents.length < MAX_DOCUMENTS ? (
                  <div className="space-y-2">
                    <input
                      className={inputClass}
                      value={docName}
                      onChange={(e) => setDocName(e.target.value)}
                      placeholder="Document label (e.g. GST Certificate)"
                    />
                    <input
                      ref={docInputRef}
                      type="file"
                      accept=".pdf,.doc,.docx,.png,.jpg,.jpeg,.webp,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleDocUpload(f);
                      }}
                    />
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => docInputRef.current?.click()}
                      className={outlineBtn}
                    >
                      Upload document
                    </button>
                    <p className="text-xs text-muted">
                      PDF, Word (.doc/.docx), PNG, JPEG or WebP, up to 10 MB each.
                    </p>
                  </div>
                ) : null}
              </div>
            </div>
          ) : null}

          {tab === "bank" ? (
            <div className="space-y-6">
              <div>
                <label className={labelClass}>Account holder name</label>
                <input
                  className={inputClass}
                  value={bankForm.accountHolder}
                  onChange={(e) => {
                    setBankForm((b) => ({ ...b, accountHolder: e.target.value }));
                    setBankErrors((prev) => ({ ...prev, accountHolder: undefined }));
                  }}
                />
                {bankErrors.accountHolder && (
                  <p className="mt-1 text-xs text-red-500">{bankErrors.accountHolder}</p>
                )}
              </div>
              <div className="grid gap-x-5 gap-y-6 sm:grid-cols-2">
                <div>
                  <label className={labelClass}>Account number</label>
                  <input
                    className={inputClass}
                    value={bankForm.accountNumber}
                    onChange={(e) => {
                      setBankForm((b) => ({ ...b, accountNumber: e.target.value }));
                      setBankErrors((prev) => ({ ...prev, accountNumber: undefined }));
                    }}
                  />
                  {bankErrors.accountNumber && (
                    <p className="mt-1 text-xs text-red-500">{bankErrors.accountNumber}</p>
                  )}
                </div>
                <div>
                  <label className={labelClass}>IFSC code</label>
                  <input
                    className={inputClass}
                    value={bankForm.ifsc}
                    onChange={(e) => {
                      setBankForm((b) => ({ ...b, ifsc: e.target.value }));
                      setBankErrors((prev) => ({ ...prev, ifsc: undefined }));
                    }}
                  />
                  {bankErrors.ifsc && (
                    <p className="mt-1 text-xs text-red-500">{bankErrors.ifsc}</p>
                  )}
                </div>
              </div>
              <div>
                <label className={labelClass}>Bank name</label>
                <input
                  className={inputClass}
                  value={bankForm.bankName}
                  onChange={(e) => {
                    setBankForm((b) => ({ ...b, bankName: e.target.value }));
                    setBankErrors((prev) => ({ ...prev, bankName: undefined }));
                  }}
                />
                {bankErrors.bankName && (
                  <p className="mt-1 text-xs text-red-500">{bankErrors.bankName}</p>
                )}
              </div>
              <button
                type="button"
                disabled={busy}
                className={primaryBtn}
                onClick={() => {
                  clearFormErrors(setBankErrors);
                  if (validateBank()) {
                    saveJson("/api/vendor/bank", "PUT", bankForm, "Bank details saved.");
                  } else {
                    notify("Please fix the errors above.", true);
                  }
                }}
              >
                {busy ? "Saving..." : "Save bank details"}
              </button>
            </div>
          ) : null}

          {tab === "address" ? (
            <div className="space-y-6">
              <div>
                <label className={labelClass}>Address line 1</label>
                <input
                  className={inputClass}
                  value={addressForm.line1}
                  onChange={(e) => {
                    setAddressForm((a) => ({ ...a, line1: e.target.value }));
                    setAddressErrors((prev) => ({ ...prev, line1: undefined }));
                  }}
                />
                {addressErrors.line1 && (
                  <p className="mt-1 text-xs text-red-500">{addressErrors.line1}</p>
                )}
              </div>
              <div>
                <label className={labelClass}>Address line 2</label>
                <input
                  className={inputClass}
                  value={addressForm.line2}
                  onChange={(e) => {
                    setAddressForm((a) => ({ ...a, line2: e.target.value }));
                    setAddressErrors((prev) => ({ ...prev, line2: undefined }));
                  }}
                />
                {addressErrors.line2 && (
                  <p className="mt-1 text-xs text-red-500">{addressErrors.line2}</p>
                )}
              </div>
              <div className="grid gap-x-5 gap-y-6 sm:grid-cols-2">
                <div>
                  <label className={labelClass}>City</label>
                  <input
                    className={inputClass}
                    value={addressForm.city}
                    onChange={(e) => {
                      setAddressForm((a) => ({ ...a, city: e.target.value }));
                      setAddressErrors((prev) => ({ ...prev, city: undefined }));
                    }}
                  />
                  {addressErrors.city && (
                    <p className="mt-1 text-xs text-red-500">{addressErrors.city}</p>
                  )}
                </div>
                <div>
                  <label className={labelClass}>State</label>
                  <input
                    className={inputClass}
                    value={addressForm.state}
                    onChange={(e) => {
                      setAddressForm((a) => ({ ...a, state: e.target.value }));
                      setAddressErrors((prev) => ({ ...prev, state: undefined }));
                    }}
                  />
                  {addressErrors.state && (
                    <p className="mt-1 text-xs text-red-500">{addressErrors.state}</p>
                  )}
                </div>
                <div>
                  <label className={labelClass}>Pincode</label>
                  <input
                    className={inputClass}
                    value={addressForm.pincode}
                    onChange={(e) => {
                      setAddressForm((a) => ({ ...a, pincode: e.target.value }));
                      setAddressErrors((prev) => ({ ...prev, pincode: undefined }));
                    }}
                  />
                  {addressErrors.pincode && (
                    <p className="mt-1 text-xs text-red-500">{addressErrors.pincode}</p>
                  )}
                </div>
                <div>
                  <label className={labelClass}>Phone</label>
                  <input
                    className={inputClass}
                    value={addressForm.phone}
                    onChange={(e) => {
                      setAddressForm((a) => ({ ...a, phone: e.target.value }));
                      setAddressErrors((prev) => ({ ...prev, phone: undefined }));
                    }}
                  />
                  {addressErrors.phone && (
                    <p className="mt-1 text-xs text-red-500">{addressErrors.phone}</p>
                  )}
                </div>
              </div>
              <button
                type="button"
                disabled={busy}
                className={primaryBtn}
                onClick={() => {
                  clearFormErrors(setAddressErrors);
                  if (validateAddress()) {
                    saveJson(
                      "/api/vendor/address",
                      "PUT",
                      addressForm,
                      "Pickup address saved."
                    );
                  } else {
                    notify("Please fix the errors above.", true);
                  }
                }}
              >
                {busy ? "Saving..." : "Save pickup address"}
              </button>
            </div>
          ) : null}

          {tab === "commission" ? (
            <div className="space-y-6">
              <h3 className={subheading}>
                Part of money agreement
              </h3>
              <div className="max-h-64 overflow-y-auto rounded-lg border border-border bg-surface-hover p-5 text-sm text-muted">
                <p className="mb-2">
                  By listing your products on this platform, you agree that a
                  part of money will be deducted from each successful sale as per the
                  platform&apos;s prevailing part of money schedule.
                </p>
                <p className="mb-2">
                  You agree to fulfil orders promptly, maintain accurate product
                  information, and comply with all applicable laws and platform
                  policies. The platform reserves the right to update the part of money
                  rate with prior notice.
                </p>
                <p>
                  Payouts will be settled to your registered bank account after
                  deduction of applicable part of money and fees.
                </p>
              </div>

              {vendor.commission.accepted ? (
                <p className={statusBanner.approved}>
                  You accepted the part of money agreement
                  {vendor.commission.acceptedAt
                    ? ` on ${new Date(vendor.commission.acceptedAt).toLocaleDateString()}`
                    : ""}
                  .
                </p>
              ) : (
                <button
                  type="button"
                  disabled={busy}
                  className={primaryBtn}
                  onClick={() =>
                    saveJson(
                      "/api/vendor/commission",
                      "POST",
                      { accepted: true },
                      "Part of money agreement accepted."
                    )
                  }
                >
                  {busy ? "Submitting..." : "I accept the part of money agreement"}
                </button>
              )}
            </div>
          ) : null}

          {tab === "account" ? (
            <div className="space-y-6">
              <h3 className="font-heading text-xl text-danger">
                Delete account
              </h3>
              <p className="text-sm text-muted">
                Permanently delete your vendor account, profile, uploaded documents,
                and all associated data. This action cannot be undone.
              </p>
              <button
                type="button"
                disabled={busy}
                onClick={handleDeleteAccount}
                className={buttonDanger}
              >
                Delete my account
              </button>
            </div>
          ) : null}
        </section>
      </div>
    </DashboardShell>
  );
}
