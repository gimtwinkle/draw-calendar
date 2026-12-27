"use client";

import { useEffect, useState } from "react";
import { PERIOD_COLORS } from "../lib/period";
import { MAX_SHIFT_LABEL, MAX_SHIFT_TYPES, shiftBg, type ShiftType } from "../lib/shift";
import { newId } from "../lib/types";
import picker from "./StylePicker.module.css";
import ann from "./AnniversarySheet.module.css";
import colors from "./PeriodSheet.module.css";
import { L } from "../lib/lang";
import css from "./ShiftSheet.module.css";

/** Name and color the shift marks, add more, or take some off. */
export default function ShiftSheet({
  types,
  onSave,
  onClose,
}: {
  types: ShiftType[];
  onSave: (types: ShiftType[]) => void;
  onClose: () => void;
}) {
  const [list, setList] = useState(types);
  /** whose colors are showing */
  const [open, setOpen] = useState<string | null>(null);
  const [added, setAdded] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !e.isComposing && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const change = (kind: string, to: Partial<ShiftType>) =>
    setList((l) => l.map((t) => (t.kind === kind ? { ...t, ...to } : t)));
  const add = () => {
    const kind = newId();
    // a color no one has yet, if there is one
    const color = PERIOD_COLORS.find((c) => !list.some((t) => t.color === c.key))?.key ?? "blue";
    setList([...list, { kind, label: "", color }]);
    setAdded(kind);
  };
  const named = list.map((t) => ({ ...t, label: t.label.trim() })).filter((t) => t.label);

  return (
    <div className={picker.backdrop} onClick={onClose} data-nogesture>
      <div
        className={picker.sheet}
        role="dialog"
        aria-modal="true"
        aria-label={L("근무 라벨 편집", "Edit shift labels")}
        onClick={(e) => e.stopPropagation()}
      >
        <div className={picker.grip} />
        <div className={picker.head}>
          <strong>{L("근무 라벨 편집", "Edit shift labels")}</strong>
        </div>
        <p className={picker.subtitle}>
          {L("이름을 바꾸면 이미 표시한 날짜도 함께 바뀌어요. 라벨을 지워도 표시해 둔 날짜는 그대로 남아요.", "Renaming a label changes the days already marked. Removing one leaves those days as they are.")}
        </p>

        <ul className={css.list}>
          {list.map((t) => (
            <li key={t.kind}>
              <div className={css.row}>
                <button
                  type="button"
                  className={css.color}
                  style={{ background: shiftBg(t) }}
                  aria-label={L(`${t.label || "새 라벨"} 색 고르기`, `Color of ${t.label || "new label"}`)}
                  aria-expanded={open === t.kind}
                  onClick={() => setOpen(open === t.kind ? null : t.kind)}
                />
                <input
                  value={t.label}
                  onChange={(e) => change(t.kind, { label: e.target.value })}
                  maxLength={MAX_SHIFT_LABEL}
                  placeholder={L("예: 오전, 당직, 휴무", "e.g. Early, On call")}
                  aria-label={L("라벨 이름", "Label name")}
                  autoFocus={t.kind === added}
                />
                <button
                  type="button"
                  className={css.remove}
                  aria-label={L(`${t.label || "새 라벨"} 지우기`, `Remove ${t.label || "new label"}`)}
                  onClick={() => setList(list.filter((x) => x.kind !== t.kind))}
                >
                  ✕
                </button>
              </div>
              {open === t.kind && (
                <div className={`${colors.colors} ${css.colors}`} role="radiogroup" aria-label={L("색", "Color")}>
                  {PERIOD_COLORS.map((c) => (
                    <button
                      key={c.key}
                      type="button"
                      role="radio"
                      aria-checked={t.color === c.key}
                      aria-label={c.label}
                      className={`${colors.color} ${t.color === c.key ? colors.colorOn : ""}`}
                      style={{ background: `var(--tag-${c.key})` }}
                      onClick={() => {
                        change(t.kind, { color: c.key });
                        setOpen(null);
                      }}
                    />
                  ))}
                </div>
              )}
            </li>
          ))}
        </ul>
        {list.length < MAX_SHIFT_TYPES && (
          <button type="button" className={css.add} onClick={add}>
            {L("+ 라벨 추가", "+ Add a label")}
          </button>
        )}

        <button type="button" className={picker.done} onClick={() => onSave(named)} disabled={!named.length}>
          {L("저장", "Save")}
        </button>
        <button type="button" className={ann.close} onClick={onClose}>
          {L("닫기", "Close")}
        </button>
      </div>
    </div>
  );
}
