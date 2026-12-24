"use client";

import { useIsPhone } from "../lib/device";
import { SAMPLE, TEXT_SIZES, setTextSize, useTextSize } from "../lib/textSize";
import css from "./TextSizePicker.module.css";

/**
 * 1번 기본 / 2번 크게: each a little day cell with "1" and "생일" at the real sizes.
 * `dark`: sits on the tutorial's dark card.
 */
export default function TextSizePicker({ dark = false }: { dark?: boolean }) {
  const size = useTextSize();
  const phone = useIsPhone();
  return (
    <div className={`${css.options} ${dark ? css.dark : ""}`} role="radiogroup" aria-label="달력 글씨 크기">
      {TEXT_SIZES.map((s) => {
        const [num, text] = SAMPLE[s.id][phone ? "phone" : "wide"];
        return (
          <button
            key={s.id}
            type="button"
            role="radio"
            aria-checked={size === s.id}
            className={`${css.option} ${size === s.id ? css.on : ""}`}
            onClick={() => setTextSize(s.id)}
          >
            <span className={css.cell} aria-hidden>
              <span className={css.num} style={{ fontSize: num }}>
                1
              </span>
              <span className={css.text} style={{ fontSize: text }}>
                생일
              </span>
              <span className={css.text} style={{ fontSize: text }}>
                3시 병원
              </span>
            </span>
            <b>{s.name}</b>
            <small>{s.desc}</small>
          </button>
        );
      })}
    </div>
  );
}
