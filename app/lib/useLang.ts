import { useSyncExternalStore } from "react";
import { currentLang, onLang, type Lang } from "./lang";

/** The page's language; LangRoot draws everything again when it changes. */
export const useLang = (): Lang => useSyncExternalStore(onLang, currentLang, () => "ko");
