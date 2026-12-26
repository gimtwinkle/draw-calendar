"use client";

import { Fragment, useEffect, type ReactNode } from "react";
import { speak } from "../lib/lang";
import { useLang } from "../lib/useLang";

/** Sets the language before anything inside is drawn, and starts it over when the language changes. */
export default function LangRoot({ children }: { children: ReactNode }) {
  const lang = useLang();
  speak(lang);
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  return <Fragment key={lang}>{children}</Fragment>;
}
