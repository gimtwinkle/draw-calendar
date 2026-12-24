"use client";

import { useEffect, useState } from "react";
import {
  ANN_KINDS,
  ANN_PER_YEAR,
  annEmoji,
  anniversariesOn,
  countInYear,
  solarToLunar,
  type AnnKind,
  type Anniversary,
} from "../lib/anniversary";
import { newId } from "../lib/types";
import picker from "./StylePicker.module.css";
import css from "./AnniversarySheet.module.css";

interface Props {
  date: string;
  list: Anniversary[];
  me: string;
  onChange: (list: Anniversary[]) => void;
  onClose: () => void;
}

/** Put an anniversary sticker on this day: 생일·결혼기념일 come back every year. */
export default function AnniversarySheet({ date, list, me, onChange, onClose }: Props) {
  const [kind, setKind] = useState<AnnKind>("birthday");
  const [title, setTitle] = useState("");
  const [calendar, setCalendar] = useState<"solar" | "lunar">("solar");
  const [repeatSpecial, setRepeatSpecial] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const [y, m, d] = date.split("-").map(Number);
  const lunar = solarToLunar(date);
  const used = countInYear(list, y);
  const full = used >= ANN_PER_YEAR;
  const today = anniversariesOn(list, date);
  const repeat = kind === "special" ? repeatSpecial : true;
  const label = ANN_KINDS.find((k) => k.kind === kind)!;

  const add = () => {
    if (full || (calendar === "lunar" && !lunar)) return;
    const a: Anniversary = {
      id: newId(),
      title: title.trim() || label.label,
      kind,
      calendar,
      month: calendar === "solar" ? m : lunar!.month,
      day: calendar === "solar" ? d : lunar!.day,
      year: calendar === "solar" ? y : lunar!.year,
      repeat,
      createdBy: me,
    };
    onChange([...list, a]);
    setTitle("");
  };

  return (
    <div className={picker.backdrop} onClick={onClose} data-nogesture>
      <div className={picker.sheet} role="dialog" aria-modal="true" aria-label="기념일 스티커" onClick={(e) => e.stopPropagation()}>
        <div className={picker.grip} />
        <div className={picker.head}>
          <strong>기념일 스티커</strong>
          <span className={picker.count}>
            {y}년 {used}/{ANN_PER_YEAR}개
          </span>
        </div>
        <p className={picker.subtitle}>1년에 {ANN_PER_YEAR}번만 붙일 수 있어요. 생일과 결혼기념일은 한 번만 넣으면 매년 나와요.</p>

        {today.length > 0 && (
          <ul className={css.existing}>
            {today.map((a) => (
              <li key={a.id}>
                <span>
                  {annEmoji(a.kind)} {a.title}
                  <small>
                    {a.calendar === "lunar" ? ` 음력 ${a.month}.${a.day}` : ` 양력 ${a.month}.${a.day}`}
                    {a.repeat ? " · 매년" : ""}
                  </small>
                </span>
                <button type="button" onClick={() => onChange(list.filter((x) => x.id !== a.id))} aria-label="지우기">
                  ✕
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className={css.kinds}>
          {ANN_KINDS.map((k) => (
            <button
              key={k.kind}
              type="button"
              className={kind === k.kind ? css.kindOn : ""}
              onClick={() => setKind(k.kind)}
            >
              <span className={css.kindEmoji}>{k.emoji}</span>
              {k.label}
            </button>
          ))}
        </div>

        <input
          className={css.title}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={kind === "birthday" ? "예: 엄마 생일" : kind === "wedding" ? "예: 우리 결혼기념일" : "예: 첫 만남"}
          maxLength={20}
          aria-label="기념일 이름"
        />

        <div className={css.basis} role="radiogroup" aria-label="날짜 기준">
          <button
            type="button"
            role="radio"
            aria-checked={calendar === "solar"}
            className={calendar === "solar" ? css.basisOn : ""}
            onClick={() => setCalendar("solar")}
          >
            양력 <b>{m}월 {d}일</b>
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={calendar === "lunar"}
            className={calendar === "lunar" ? css.basisOn : ""}
            onClick={() => setCalendar("lunar")}
            disabled={!lunar}
          >
            음력 <b>{lunar ? `${lunar.month}월 ${lunar.day}일` : "-"}</b>
          </button>
        </div>
        <p className={css.basisNote}>
          {repeat
            ? calendar === "lunar"
              ? `매년 음력 ${lunar?.month}월 ${lunar?.day}일에 붙어요 (양력 날짜는 해마다 달라요).`
              : `매년 ${m}월 ${d}일에 붙어요.`
            : "올해 이 날에만 붙어요."}
        </p>

        {kind === "special" && (
          <label className={`${picker.row} ${css.repeatRow}`}>
            <span>매년 반복</span>
            <input type="checkbox" checked={repeatSpecial} onChange={() => setRepeatSpecial((v) => !v)} />
            <span className={picker.check} aria-hidden>
              ✓
            </span>
          </label>
        )}

        <button type="button" className={picker.done} onClick={add} disabled={full}>
          {full ? `올해 ${ANN_PER_YEAR}개를 다 붙였어요` : `${label.emoji} 붙이기`}
        </button>
        <button type="button" className={css.close} onClick={onClose}>
          닫기
        </button>
      </div>
    </div>
  );
}
