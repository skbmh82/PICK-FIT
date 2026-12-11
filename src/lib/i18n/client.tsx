"use client";

import { createContext, useContext, useMemo } from "react";
import { makeT, type Lang, type TFunc } from "./messages";

const I18nContext = createContext<{ lang: Lang; t: TFunc }>({ lang: "ko", t: makeT("ko") });

export function I18nProvider({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  const value = useMemo(() => ({ lang, t: makeT(lang) }), [lang]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useT() {
  return useContext(I18nContext);
}
