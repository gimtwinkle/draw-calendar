"use client";

import { useState } from "react";
import { dayTitle, fromKey } from "../lib/dates";
import { PERIOD_COLORS, periodBg, type Period, type PeriodColor } from "../lib/period";
import { newId } from "../lib/types";
import picker from "./StylePicker.module.css";
import ann from "./AnniversarySheet.module.css";
import { L } from "../lib/lang";
import css from "./PeriodSheet.module.css";

/**
 * Name a period schedule (just dragged across the days), or change or remove one.
 * `start`/`end`: the days, for a new one; `period`: the one tapped, to change.
 */
export default function PeriodSheet({
  start,
  end,
  period,
  onSave,
  onRemove,
  onClose,
}: {
  start: string;
  end: string;
  period?: Period;
  onSave: (p: Period) => void;
  onRemove?: (id: string) => void;
  onClose: () => void;
}) {
  const [title, setTitle] = useState(period?.title ?? "");
  const [color, setColor] = useState<PeriodColor>(period?.color ?? "peach");
  const from = period?.start ?? start;
  const to = period?.end ?? end;
  const days = Math.round((fromKey(to)!.getTime() - fromKey(from)!.getTime()) / 86_400_000) + 1;

  const save = () => {
    const t = title.trim();
    if (!t) return;
    onSave({ id: period?.id ?? newId(), title: t, start: from, end: to, color, createdBy: period?.createdBy });
  };

  return (
    <div className={picker.backdrop} onClick={onClose} data-nogesture>
      <div
        className={picker.sheet}
        role="dialog"
        aria-modal="true"
        aria-label={L("기간 일정", "Multi-day event")}
        onClick={(e) => e.stopPropagation()}
      >
        <div className={picker.grip} />
        <div className={picker.head}>
          <strong>{period ? L("기간 일정 고치기", "Edit event") : L("기간 일정", "Multi-day event")}</strong>
          <span className={picker.count}>{L(`${days}일`, `${days} ${days === 1 ? "day" : "days"}`)}</span>
        </div>
        <p className={picker.subtitle}>
          {dayTitle(from)}
          {from !== to && ` – ${dayTitle(to)}`}
        </p>

        <input
          className={ann.title}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && !e.nativeEvent.isComposing && save()}
          placeholder={L("예: 겨울방학, 제주 여행", "e.g. Winter break, Jeju trip")}
          maxLength={24}
          aria-label={L("기간 일정 이름", "Event name")}
          autoFocus
        />

        <div className={css.colors} role="radiogroup" aria-label={L("색", "Color")}>
          {PERIOD_COLORS.map((c) => (
            <button
              key={c.key}
              type="button"
              role="radio"
              aria-checked={color === c.key}
              aria-label={c.label}
              className={`${css.color} ${color === c.key ? css.colorOn : ""}`}
              style={{ background: periodBg(c.key) }}
              onClick={() => setColor(c.key)}
            />
          ))}
        </div>

        <div className={css.preview} style={{ background: periodBg(color) }} aria-hidden>
          {title.trim() || L("미리보기", "Preview")}
        </div>

        <button type="button" className={picker.done} onClick={save} disabled={!title.trim()}>
          {period ? L("저장", "Save") : L("기간 일정 넣기", "Add event")}
        </button>
        {period && onRemove && (
          <button type="button" className={css.remove} onClick={() => onRemove(period.id)}>
            {L("지우기", "Delete")}
          </button>
        )}
        <button type="button" className={ann.close} onClick={onClose}>
          {L("닫기", "Close")}
        </button>
      </div>
    </div>
  );
}
