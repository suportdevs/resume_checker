"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, ChevronDown, FileText, Globe, History, LayoutDashboard, LogOut, ScanLine, Shield, UserCog } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useT } from "@/lib/i18n";

export default function Nav() {
  const { user, loading, signOut } = useAuth();
  const router = useRouter();
  const { t, lang, setLang } = useT();
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const [langOpen, setLangOpen] = useState(false);
  const langRef = useRef<HTMLDivElement>(null);

  // close the account and language menus on outside click
  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setOpen(false);
      if (!langRef.current?.contains(e.target as Node)) setLangOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  const items = [
    { href: "/dashboard", label: t("nav.dashboard"), icon: LayoutDashboard },
    { href: "/history", label: t("nav.history"), icon: History },
    { href: "/account", label: t("nav.account"), icon: UserCog },
    ...(user?.role === "admin" ? [{ href: "/admin", label: t("nav.admin"), icon: Shield }] : []),
  ];

  return (
    <nav className="sticky top-0 z-40 border-b border-white/5 bg-ink-950/70 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
        <Link href="/" className="flex items-center gap-2.5 font-display text-lg font-bold tracking-tight">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-lime text-ink-950"><ScanLine size={18} strokeWidth={2.5} /></span>
          ResuScan
        </Link>
        <div className="flex items-center gap-1 text-sm">
          <Link href="/#check" className="hidden rounded-lg px-3 py-2 text-mist hover:text-white sm:block">{t("nav.atsCheck")}</Link>
          <Link href={user ? "/dashboard" : "/register"} className="hidden rounded-lg px-3 py-2 text-mist hover:text-white sm:flex sm:items-center sm:gap-1.5">
            <FileText size={15} /> {t("nav.builder")}
          </Link>
          <Link href="/docs" className="rounded-lg px-2 py-2 text-mist hover:text-white sm:px-3">{t("nav.docs")}</Link>
          {/* language dropdown */}
          <div ref={langRef} className="relative ml-1">
            <button onClick={() => setLangOpen(!langOpen)} aria-haspopup="listbox" aria-expanded={langOpen} aria-label="Language"
              className="flex items-center gap-1.5 rounded-lg border border-white/10 px-2.5 py-1.5 text-xs text-mist hover:bg-white/5 hover:text-white">
              <Globe size={14} />
              <span className="font-medium">{lang === "en" ? "EN" : "বাংলা"}</span>
              <ChevronDown size={13} className={`transition ${langOpen ? "rotate-180" : ""}`} />
            </button>
            {langOpen && (
              <div role="listbox" className="card menu-solid absolute right-0 mt-2 w-40 overflow-hidden p-1.5 shadow-2xl fade-up" style={{ animationDuration: ".2s" }}>
                {([["en", "English"], ["bn", "বাংলা"]] as const).map(([l, name]) => (
                  <button key={l} role="option" aria-selected={lang === l} onClick={() => { setLang(l); setLangOpen(false); }}
                    className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left hover:bg-white/5 ${lang === l ? "text-lime" : ""}`}>
                    {name}
                    {lang === l && <Check size={15} />}
                  </button>
                ))}
              </div>
            )}
          </div>
          {loading ? (
            <span className="ml-2 h-9 w-24 animate-pulse rounded-lg bg-white/5" />
          ) : user ? (
            <div ref={menuRef} className="relative ml-2">
              <button onClick={() => setOpen(!open)} className="flex items-center gap-2 rounded-xl border border-white/10 py-1.5 pl-1.5 pr-2.5 hover:bg-white/5">
                <span className="grid h-7 w-7 place-items-center rounded-lg bg-violet font-semibold text-white">{user.name[0]?.toUpperCase()}</span>
                <span className="hidden max-w-28 truncate md:block">{user.name}</span>
                <ChevronDown size={15} className="text-mist" />
              </button>
              {open && (
                <div className="card menu-solid absolute right-0 mt-2 w-56 overflow-hidden p-1.5 shadow-2xl fade-up" style={{ animationDuration: ".2s" }}>
                  <div className="px-3 py-2 text-xs text-mist">
                    <p className="truncate text-sm text-white">{user.name}</p>
                    <p className="truncate">{user.email}</p>
                  </div>
                  {items.map(({ href, label, icon: Icon }) => (
                    <Link key={href} href={href} onClick={() => setOpen(false)} className="flex items-center gap-2.5 rounded-lg px-3 py-2 hover:bg-white/5">
                      <Icon size={16} className="text-mist" /> {label}
                    </Link>
                  ))}
                  <button onClick={() => { signOut(); setOpen(false); router.push("/"); }} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-coral hover:bg-coral/10">
                    <LogOut size={16} /> {t("nav.logout")}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <>
              <Link href="/login" className="rounded-lg px-2 py-2 text-mist hover:text-white sm:ml-2 sm:px-3">{t("nav.login")}</Link>
              <Link href="/register" className="whitespace-nowrap rounded-lg bg-white px-2.5 py-2 font-medium text-ink-950 hover:bg-lime sm:px-4">{t("nav.signup")}</Link>
            </>
          )}
        </div>
      </div>
    </nav>
  );
}
