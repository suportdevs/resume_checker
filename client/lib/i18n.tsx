"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { bn, en, type MessageKey } from "./messages";

export type Lang = "en" | "bn";
const DICTS: Record<Lang, Record<MessageKey, string>> = { en, bn };
const STORAGE_KEY = "lang";

type Vars = Record<string, string | number>;
interface I18nState {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (key: MessageKey, vars?: Vars) => string;
}

const I18nContext = createContext<I18nState | null>(null);

export function LangProvider({ children }: { children: React.ReactNode }) {
  // Always start with "en" so server HTML and first client render match (no hydration
  // mismatch); the saved choice is applied right after mount.
  const [lang, setLangState] = useState<Lang>("en");

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "bn" || saved === "en") Promise.resolve().then(() => setLangState(saved));
  }, []);

  useEffect(() => { document.documentElement.lang = lang; }, [lang]);

  const setLang = useCallback((l: Lang) => {
    localStorage.setItem(STORAGE_KEY, l);
    setLangState(l);
  }, []);

  const t = useCallback((key: MessageKey, vars?: Vars) => {
    let s = DICTS[lang][key] ?? en[key] ?? key;
    if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
    return s;
  }, [lang]);

  return <I18nContext.Provider value={{ lang, setLang, t }}>{children}</I18nContext.Provider>;
}

export function useT() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useT must be used inside <LangProvider>");
  return ctx;
}
