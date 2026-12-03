import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";

export type Lang = "en" | "fa";
/** An [English, Persian] pair: every user-visible string is written in both, so nothing can go untranslated. */
export type Txt = readonly [string, string];
const STORAGE_KEY = "dsalab.lang";

interface LangCtx {
  lang: Lang;
  isFa: boolean;
  setLang: (l: Lang) => void;
  /** Pick the variant for the current language. Works for strings and JSX alike. */
  L: <T>(en: T, fa: T) => T;
  /** Same, for a stored pair. */
  tx: (p: Txt) => string;
}

const Ctx = createContext<LangCtx | null>(null);

function readStored(): Lang {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    if (v === "fa" || v === "en") return v;
  } catch {
    /* private mode */
  }
  return "en";
}

function applyDocLang(l: Lang) {
  document.documentElement.lang = l;
  document.documentElement.dir = l === "fa" ? "rtl" : "ltr";
}

/** The block the reader is looking at, and where it sits on screen. */
function readingAnchor(): { el: Element; top: number } | null {
  const main = document.querySelector("main");
  if (!main) return null;
  const r = main.getBoundingClientRect();
  const hit = document.elementFromPoint(r.left + r.width / 2, Math.min(window.innerHeight * 0.3, 240));
  const el = hit?.closest("section, header, main > div > *") ?? null;
  return el ? { el, top: el.getBoundingClientRect().top } : null;
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(readStored);
  const current = useRef(lang);

  useEffect(() => {
    applyDocLang(lang);
    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      /* ignore */
    }
  }, [lang]);

  // Swap in one commit and keep the reader's place (text reflows when the direction flips).
  const setLang = useCallback((l: Lang) => {
    if (l === current.current) return;
    current.current = l;
    const anchor = readingAnchor();
    const swap = () => {
      flushSync(() => setLangState(l));
      applyDocLang(l);
      if (anchor?.el.isConnected) {
        const dy = anchor.el.getBoundingClientRect().top - anchor.top;
        if (Math.abs(dy) > 1) window.scrollTo({ top: window.scrollY + dy, behavior: "instant" });
      }
    };
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!document.startViewTransition || reduce) swap();
    else document.startViewTransition(swap);
  }, []);

  const L = useCallback(<T,>(en: T, fa: T): T => (lang === "fa" ? fa : en), [lang]);
  const tx = useCallback((p: Txt) => (lang === "fa" ? p[1] : p[0]), [lang]);
  const value = useMemo(() => ({ lang, isFa: lang === "fa", setLang, L, tx }), [lang, setLang, L, tx]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useLang(): LangCtx {
  const c = useContext(Ctx);
  if (!c) throw new Error("useLang must be used inside <LanguageProvider>");
  return c;
}
