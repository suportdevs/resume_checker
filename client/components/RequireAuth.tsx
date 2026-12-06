"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loader2, ShieldAlert } from "lucide-react";
import Link from "next/link";
import { useAuth } from "@/lib/auth";
import { useT } from "@/lib/i18n";

// Client-side guard. The API enforces auth too; this only handles the UX (redirect to login).
export default function RequireAuth({ children, admin = false }: { children: React.ReactNode; admin?: boolean }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const { t } = useT();

  useEffect(() => {
    if (!loading && !user) router.replace(`/login?next=${encodeURIComponent(window.location.pathname)}`);
  }, [loading, user, router]);

  if (loading || !user) return <div className="flex justify-center py-40"><Loader2 className="animate-spin text-lime" size={32} /></div>;
  if (admin && user.role !== "admin") {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center px-5 py-32 text-center">
        <ShieldAlert size={40} className="mb-4 text-coral" />
        <h1 className="font-display text-2xl font-bold">{t("auth.adminsOnly")}</h1>
        <p className="mt-2 text-mist">{t("auth.noPermission")}</p>
        <Link href="/dashboard" className="mt-6 rounded-xl bg-lime px-5 py-2.5 font-semibold text-ink-950">{t("common.goDashboard")}</Link>
      </div>
    );
  }
  return <>{children}</>;
}
