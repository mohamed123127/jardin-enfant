"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useSyncExternalStore,
  type ReactNode,
} from "react";

import { dicts } from "@/data/translations";
import type { Dict } from "@/data/translations";

export type Lang = "fr" | "ar";

const KEY = "je-lang";
const listeners = new Set<() => void>();

function readLang(): Lang {
  try {
    return localStorage.getItem(KEY) === "ar" ? "ar" : "fr";
  } catch {
    return "fr";
  }
}

const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => listeners.delete(cb);
};

const LangContext = createContext<{
  lang: Lang;
  t: Dict;
  setLang: (lang: Lang) => void;
}>({ lang: "fr", t: dicts.fr, setLang: () => {} });

export function LangProvider({ children }: { children: ReactNode }) {
  const lang = useSyncExternalStore<Lang>(subscribe, readLang, () => "fr");

  const setLang = useCallback((next: Lang) => {
    try {
      localStorage.setItem(KEY, next);
    } catch {}
    listeners.forEach((cb) => cb());
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  }, [lang]);

  return (
    <LangContext value={{ lang, t: dicts[lang], setLang }}>
      {children}
    </LangContext>
  );
}

export const useLang = () => useContext(LangContext);
