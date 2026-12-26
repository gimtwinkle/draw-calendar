"use client";

import { useEffect, useRef, useState } from "react";
import { errText, useIsShared } from "../lib/account";
import { clearFound, describe, findMine, isEmpty, type Cleared, type Found } from "../lib/clear";
import picker from "./StylePicker.module.css";
import ann from "./AnniversarySheet.module.css";
import css from "./ClearSheet.module.css";

/** Clear a day or a whole month: says what would go, and asks. */
export default function ClearSheet({
  title,
  days,
  button,
  onPeriod,
  onCleared,
  onClose,
}: {
  title: string;
  days: string[];
  button: string;
  /** a single day: a period schedule can start here too */
  onPeriod?: () => void;
  onCleared: (c: Cleared) => void;
  onClose: () => void;
}) {
  const shared = useIsShared();
  const [found, setFound] = useState<Found | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** pressed since it opened: the finger that held the day down lifts over this sheet, maybe right on a button */
  const pressed = useRef(false);
  const [asked] = useState(days);

  useEffect(() => {
    let alive = true;
    findMine(asked)
      .then((f) => alive && setFound(f))
      .catch((e) => alive && setError(errText(e)));
    return () => {
      alive = false;
    };
  }, [asked]);

  const close = () => !busy && onClose();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !busy && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, onClose]);

  const clear = async () => {
    if (!found) return;
    setBusy(true);
    setError(null);
    try {
      onCleared(await clearFound(found));
    } catch (e) {
      setError(`다 지우지 못했어요. 다시 해 보세요. (${errText(e)})`);
      setBusy(false);
      findMine(asked).then(setFound, () => {});
    }
  };

  const nothing = !!found && isEmpty(found);
  return (
    <div
      className={picker.backdrop}
      onPointerDownCapture={() => (pressed.current = true)}
      onClickCapture={(e) => {
        if (pressed.current || e.detail === 0) return; // (0: from the keyboard)
        e.preventDefault();
        e.stopPropagation();
      }}
      onClick={close}
      data-nogesture
    >
      <div className={picker.sheet} role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className={picker.grip} />
        <div className={picker.head}>
          <strong>{title}</strong>
        </div>
        <p className={css.what}>
          {!found ? (error ? "" : "확인하는 중…") : nothing ? `${shared ? "내가 쓴 " : ""}지울 내용이 없어요.` : describe(found)}
        </p>
        {found && !nothing && (
          <p className={picker.subtitle}>
            {shared && "내가 쓴 것만 지워요. "}기념일{asked.length > 1 ? "과 다른 달로 이어지는 기간 일정" : "과 여러 날에 걸친 기간 일정"}은 남아요.
          </p>
        )}
        {error && <p className={css.error}>{error}</p>}
        <button type="button" className={css.clear} disabled={!found || nothing || busy} onClick={clear}>
          {busy ? "지우는 중…" : button}
        </button>
        {onPeriod && (
          <button type="button" className={css.period} disabled={busy} onClick={onPeriod}>
            기간 일정 넣기
          </button>
        )}
        <button type="button" className={ann.close} disabled={busy} onClick={close}>
          닫기
        </button>
      </div>
    </div>
  );
}
