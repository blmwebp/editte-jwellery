// Auth pages (login, 2FA) — no sidebar, no topbar
export const dynamic = "force-dynamic";
export default function AdminAuthLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
