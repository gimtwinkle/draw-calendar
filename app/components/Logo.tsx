import { Caveat } from "next/font/google";
import css from "./Logo.module.css";

/* The whatev wordmark: loose handwriting with a coral underline stroke. */
const hand = Caveat({ subsets: ["latin"], weight: "700", display: "swap" });

export default function Logo({ size = 40 }: { size?: number }) {
  return (
    <span className={css.logo} style={{ fontSize: size }} role="img" aria-label="whatev">
      <span className={`${hand.className} ${css.word}`} aria-hidden>
        whatev
      </span>
      <svg className={css.under} viewBox="0 0 120 12" aria-hidden>
        <path d="M4 9C38 4 76 2 116 3" />
      </svg>
    </span>
  );
}
