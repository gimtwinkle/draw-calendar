"use client";

import { useEffect, useState } from "react";
import { useIsPad } from "../lib/device";
import { useIsShared } from "../lib/account";
import { useMyName } from "../lib/me";
import { STEPS, nextStep, skipTutorial, tutorialEvent, useTutorial, type Page } from "../lib/tutorial";
import css from "./Tutorial.module.css";

type Rect = { x: number; y: number; w: number; h: number };

/** The tutorial's coach card, shown on top of the month or day page. */
/** `overSheet`: a bottom sheet is open, so the card moves up out of its way. */
export default function Tutorial({ page, overSheet = false }: { page: Page; overSheet?: boolean }) {
  const t = useTutorial();
  const pad = useIsPad();
  // A shared schedule asks for a name first; the tutorial waits for it.
  const name = useMyName();
  const askingName = useIsShared() && name === null;
  const step = t.active && name !== undefined && !askingName ? STEPS[t.i] : null;
  const here = step?.page === page;
  const [ring, setRing] = useState<Rect | null>(null);

  useEffect(() => {
    tutorialEvent(`enter-${page}`);
  }, [page]);

  // Keep a ring around whatever the step points at.
  const target = here && !t.cheer ? step?.target : undefined;
  useEffect(() => {
    if (!target) return;
    const tick = () => {
      const el = document.querySelector(target);
      const r = el?.getBoundingClientRect();
      setRing((old) => {
        if (!r || r.width === 0) return null;
        if (old && old.x === r.x && old.y === r.y && old.w === r.width && old.h === r.height) return old;
        return { x: r.x, y: r.y, w: r.width, h: r.height };
      });
    };
    tick();
    const id = window.setInterval(tick, 250);
    return () => {
      window.clearInterval(id);
      setRing(null);
    };
  }, [target]);

  if (!step) return null;

  // Number only the steps this device gets (the pen steps are for tablets).
  const shown = STEPS.map((st, i) => i).filter((i) => i > 0 && (pad || !STEPS[i].padOnly));
  const total = shown.length;
  const num = shown.indexOf(t.i) + 1;
  const welcome = t.i === 0;
  // On the wrong page (e.g. went back to the month mid-way): say how to get back on track.
  const body =
    here || t.cheer
      ? step.body
      : step.page === "day"
        ? "이어서 하려면 날짜를 하나 눌러 들어가세요."
        : "이어서 하려면 왼쪽 위를 눌러 달력으로 돌아가세요.";

  return (
    <>
      {ring && target && (
        <div
          className={css.ring}
          style={{ left: ring.x - 5, top: ring.y - 5, width: ring.w + 10, height: ring.h + 10 }}
          aria-hidden
        />
      )}
      {welcome && here && <div className={css.dim} aria-hidden />}
      <div
        className={`${css.card} ${page === "day" ? (overSheet ? css.topmost : css.top) : css.bottom} ${welcome ? css.center : ""}`}
        role="status"
        aria-live="polite"
        data-ui
      >
        {/* Done: the quest stays where it was, dimmed, with "잘했어요" on top of it. */}
        {t.cheer && (
          <div className={css.cheer}>
            <p className={css.cheerText}>잘했어요! 👍</p>
          </div>
        )}
        <div className={t.cheer ? css.done : undefined} aria-hidden={t.cheer || undefined}>
          <div className={css.head}>
            {!welcome && (
              <span className={css.count}>
                {num}/{total}
              </span>
            )}
            <strong>{step.title}</strong>
          </div>
          <p className={css.body}>{body}</p>
          <div className={css.actions}>
            {step.button !== "완료" && (
              <button type="button" className={css.skip} onClick={skipTutorial}>
                건너뛰기
              </button>
            )}
            {step.button && here && (
              <button type="button" className={css.primary} onClick={nextStep}>
                {step.button}
              </button>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
