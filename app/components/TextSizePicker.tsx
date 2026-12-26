"use client";

import { useIsPhone } from "../lib/device";
import { SAMPLE, TEXT_SIZES, setTextSize, useTextSize } from "../lib/textSize";
import { L } from "../lib/lang";
import css from "./TextSizePicker.module.css";

/** 1번 기본 / 2번 크게: each a little day cell with "1" and L("생일", "Party") at the real sizes. */
export default function TextSizePicker() {
  const size = useTextSize();
  const phone = useIsPhone();
  return (
    <div className={css.options} role="radiogroup" aria-label={L("달력 글씨 크기", "Calendar text size")}>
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
                {L("생일", "Party")}
              </span>
              <span className={css.text} style={{ fontSize: text }}>
                {L("3시 병원", "3pm Dentist")}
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
