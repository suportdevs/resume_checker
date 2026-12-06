"use client";

import { useState } from "react";
import { Check, Loader2, Shield } from "lucide-react";
import RequireAuth from "@/components/RequireAuth";
import { useAuth } from "@/lib/auth";
import { updateMe } from "@/lib/api";
import { useT, type Lang } from "@/lib/i18n";

const input = "w-full rounded-xl border border-white/10 bg-ink-800/60 px-3.5 py-2.5 text-sm outline-none focus:border-lime/50";

function Account() {
  const { user, setUser } = useAuth();
  const { t, lang, setLang } = useT();
  const [name, setName] = useState(user!.name);
  const [pw, setPw] = useState({ currentPassword: "", newPassword: "" });
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string; form: "profile" | "password" } | null>(null);
  const [busy, setBusy] = useState<"" | "profile" | "password">("");

  async function save(form: "profile" | "password") {
    setBusy(form);
    setMsg(null);
    try {
      const r = await updateMe(form === "profile" ? { name } : pw);
      setUser(r.user);
      if (form === "password") setPw({ currentPassword: "", newPassword: "" });
      setMsg({ kind: "ok", text: form === "profile" ? t("acc.profileUpdated") : t("acc.passwordChanged"), form });
    } catch (e) {
      setMsg({ kind: "err", text: (e as Error).message, form });
    } finally {
      setBusy("");
    }
  }

  const note = (form: "profile" | "password") =>
    msg?.form === form && <p className={`text-sm ${msg.kind === "ok" ? "text-lime" : "text-coral"}`}>{msg.text}</p>;

  return (
    <div className="mx-auto max-w-2xl px-5 py-12">
      <p className="mb-2 font-mono text-xs uppercase tracking-[.2em] text-lime">{t("acc.eyebrow")}</p>
      <h1 className="mb-8 font-display text-4xl font-bold tracking-tight">{t("acc.title")}</h1>

      <div className="card mb-4 p-6">
        <div className="mb-5 flex items-center gap-4">
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-violet font-display text-2xl font-bold">{user!.name[0]?.toUpperCase()}</span>
          <div>
            <p className="font-semibold">{user!.email}</p>
            <p className="flex items-center gap-1.5 text-xs text-mist">
              {user!.role === "admin" && <Shield size={12} className="text-lime" />}
              {user!.role === "admin" ? t("acc.admin") : t("acc.member")} · {t("acc.joined", { date: new Date(user!.createdAt).toLocaleDateString() })}
            </p>
          </div>
        </div>
        <form onSubmit={(e) => { e.preventDefault(); save("profile"); }} className="space-y-3">
          <label className="block"><span className="mb-1 block text-xs text-mist">{t("acc.displayName")}</span>
            <input required value={name} onChange={(e) => setName(e.target.value)} className={input} />
          </label>
          {note("profile")}
          <button disabled={busy !== ""} className="inline-flex items-center gap-2 rounded-xl bg-lime px-4 py-2.5 text-sm font-semibold text-ink-950 disabled:opacity-60">
            {busy === "profile" ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />} {t("acc.saveProfile")}
          </button>
        </form>
      </div>

      <div className="card mb-4 p-6">
        <h2 className="mb-4 font-semibold">{t("acc.language")}</h2>
        <select value={lang} onChange={(e) => setLang(e.target.value as Lang)} className={input}>
          <option value="en">English</option>
          <option value="bn">বাংলা</option>
        </select>
      </div>

      <div className="card p-6">
        <h2 className="mb-4 font-semibold">{t("acc.changePassword")}</h2>
        <form onSubmit={(e) => { e.preventDefault(); save("password"); }} className="space-y-3">
          <input required type="password" autoComplete="current-password" placeholder={t("acc.currentPassword")} value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} className={input} />
          <input required type="password" minLength={8} autoComplete="new-password" placeholder={t("acc.newPassword")} value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} className={input} />
          {note("password")}
          <button disabled={busy !== ""} className="inline-flex items-center gap-2 rounded-xl border border-white/10 px-4 py-2.5 text-sm font-semibold hover:bg-white/5 disabled:opacity-60">
            {busy === "password" && <Loader2 size={16} className="animate-spin" />} {t("acc.updatePassword")}
          </button>
        </form>
      </div>
    </div>
  );
}

export default function AccountPage() {
  return <RequireAuth><Account /></RequireAuth>;
}
