"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowRight, Eye, EyeOff, Loader2, ScanLine } from "lucide-react";
import { login, register } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useT } from "@/lib/i18n";

export default function AuthForm({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const { user, signIn } = useAuth();
  const { t } = useT();
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // Only allow same-site relative redirects (avoid open redirects via ?next=https://evil).
  const nextPath = () => {
    const n = new URLSearchParams(window.location.search).get("next");
    return n && n.startsWith("/") && !n.startsWith("//") ? n : "/dashboard";
  };

  useEffect(() => { if (user) router.replace(nextPath()); }, [user, router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const r = mode === "login" ? await login(form) : await register(form);
      signIn(r.token, r.user);
      router.replace(nextPath());
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  const input = "w-full rounded-xl border border-white/10 bg-ink-800/60 px-3.5 py-3 text-sm outline-none placeholder:text-white/30 focus:border-lime/50";

  return (
    <div className="flex min-h-[calc(100vh-10rem)] items-center justify-center px-5 py-12">
      <div className="card w-full max-w-md p-8 fade-up">
        <span className="mb-6 grid h-11 w-11 place-items-center rounded-xl bg-lime text-ink-950"><ScanLine size={22} strokeWidth={2.5} /></span>
        <h1 className="font-display text-3xl font-bold tracking-tight">{mode === "login" ? t("auth.welcome") : t("auth.create")}</h1>
        <p className="mt-1.5 text-sm text-mist">
          {mode === "login" ? t("auth.loginSub") : t("auth.registerSub")}
        </p>
        <form onSubmit={submit} className="mt-7 space-y-3">
          {mode === "register" && (
            <input required autoComplete="name" placeholder={t("auth.name")} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={input} />
          )}
          <input required type="email" autoComplete="email" placeholder={t("auth.email")} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className={input} />
          <div className="relative">
            <input required type={show ? "text" : "password"} minLength={mode === "register" ? 8 : undefined}
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              placeholder={mode === "register" ? t("auth.passwordNew") : t("auth.password")}
              value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className={`${input} pr-11`} />
            <button type="button" onClick={() => setShow(!show)} aria-label={show ? t("auth.hide") : t("auth.show")} className="absolute right-3 top-1/2 -translate-y-1/2 text-white/40 hover:text-white">
              {show ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>
          {error && <p className="flex items-center gap-2 rounded-xl border border-coral/30 bg-coral/10 px-3.5 py-2.5 text-sm text-coral"><AlertCircle size={16} /> {error}</p>}
          <button disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-xl bg-lime py-3 font-semibold text-ink-950 transition hover:bg-lime-soft disabled:opacity-60">
            {busy ? <Loader2 size={18} className="animate-spin" /> : <>{mode === "login" ? t("auth.login") : t("auth.register")} <ArrowRight size={17} /></>}
          </button>
        </form>
        <p className="mt-6 text-center text-sm text-mist">
          {mode === "login" ? <>{t("auth.noAccount")} <Link href="/register" className="text-lime hover:underline">{t("nav.signup")}</Link></> : <>{t("auth.haveAccount")} <Link href="/login" className="text-lime hover:underline">{t("nav.login")}</Link></>}
        </p>
      </div>
    </div>
  );
}
