"use client";

import { useEffect, useState } from "react";
import { getTouch, useIsPhone } from "../lib/device";
import { useAccount, useIsShared } from "../lib/account";
import { useMyName } from "../lib/me";
import { useVisibleArea } from "../lib/viewport";
import { setLayout } from "../lib/theme";
import {
  GUIDES,
  STEPS,
  countedSteps,
  guidesToOffer,
  nextStep,
  skipTutorial,
  startGuide,
  tutorialEvent,
  useTutorial,
  type Page,
} from "../lib/tutorial";
import css from "./Tutorial.module.css";
import Logo from "./Logo";
import TextSizePicker from "./TextSizePicker";

/** The first of these selectors that finds something visible. */
function findTarget(selectors: string[]): HTMLElement | null {
  for (const sel of selectors) {
    const el = document.querySelector<HTMLElement>(sel);
    if (el && el.getBoundingClientRect().width > 0) return el;
  }
  return null;
}

/**
 * The tutorial's coach card, shown on top of the month or day page.
 * `overSheet`: a bottom sheet is open, so the card moves up out of its way.
 */
export default function Tutorial({ page, overSheet = false }: { page: Page; overSheet?: boolean }) {
  const t = useTutorial();
  const phone = useIsPhone();
  const acct = useAccount();
  // A shared schedule asks for a name first; the tutorial waits for it.
  const name = useMyName();
  const askingName = useIsShared() && name === null;
  const step = t.active && name !== undefined && !askingName ? STEPS[t.i] : null;
  const here = step?.page === page;
  /** what the step points at is in the lower half of the screen */
  const [low, setLow] = useState(false);
  useVisibleArea();

  useEffect(() => {
    tutorialEvent(`enter-${page}`);
  }, [page]);

  // Back from Kakao/Google (a fresh page): the login step is done.
  const waitLogin = step?.wait === "signed-in";
  useEffect(() => {
    if (waitLogin && acct.status === "ready") tutorialEvent("signed-in");
  }, [waitLogin, acct.status]);

  // A ring on whatever the step points at. The element wears it itself ([data-coach] in globals.css), so the
  // two can't come apart when the keyboard opens or closes, or the page scrolls.
  const target = here && !t.cheer ? step?.target?.join("|") : undefined;
  useEffect(() => {
    if (!target) return;
    let on: HTMLElement | null = null;
    const tick = () => {
      const el = findTarget(target.split("|"));
      if (el !== on) {
        on?.removeAttribute("data-coach");
        el?.setAttribute("data-coach", "");
        on = el;
      }
      const r = el?.getBoundingClientRect();
      setLow(!!r && r.y + r.height / 2 > window.innerHeight / 2);
    };
    tick();
    const id = window.setInterval(tick, 150);
    return () => {
      window.clearInterval(id);
      on?.removeAttribute("data-coach");
      setLow(false);
    };
  }, [target]);

  if (t.menu && page === "month" && !askingName) {
    const done = GUIDES.find((g) => g.id === t.menu?.done);
    return (
      <>
        {!overSheet && <div className={css.dim} onClick={skipTutorial} aria-hidden />}
        <div className={`${css.card} ${overSheet ? css.topmost : css.center}`} role="dialog" aria-label="사용법" data-ui>
          <div className={css.head}>
            <strong>{done ? "다 됐어요! 🎉" : "사용법"}</strong>
          </div>
          <p className={css.body}>
            {done ? `${done.end} 더 볼 사용법을 골라 보세요.` : "어떤 사용법을 볼까요?"}
          </p>
          <div className={css.guides}>
            {guidesToOffer(t.menu.done).map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => {
                  if (g.id === "use") setLayout("grid"); // it walks through the month grid
                  startGuide(g.id);
                }}
              >
                <b>{g.name}</b>
                <span>{g.about}</span>
              </button>
            ))}
          </div>
          <p className={css.later}>{phone ? "오른쪽 위 ⋯의 ‘사용법 보기’" : "오른쪽 위 ?"}에서 언제든 다시 볼 수 있어요.</p>
          <div className={css.actions}>
            <button type="button" className={css.skip} onClick={skipTutorial}>
              닫기
            </button>
          </div>
        </div>
      </>
    );
  }
  if (!step) return null;

  // Number only the steps this device and account get.
  const shown = countedSteps(step.guide);
  const total = shown.length;
  const num = shown.indexOf(t.i) + 1;
  const welcome = t.i === 0;
  // On the wrong page (e.g. went back to the month mid-way): say how to get back on track.
  const body =
    here || t.cheer
      ? (phone && step.phoneBody) || (!getTouch() && step.pcBody) || step.body
      : step.page === "day"
        ? "이어서 하려면 날짜를 하나 눌러 들어가세요."
        : "이어서 하려면 왼쪽 위를 눌러 달력으로 돌아가세요.";

  // Out of the way: above an open sheet, and on the month away from what it points at.
  const place =
    page === "day"
      ? overSheet
        ? css.topmost
        : css.top
      : overSheet
        ? css.topmost
        : low
          ? css.top
          : css.bottom;

  return (
    <>
      {welcome && here && <div className={css.dim} aria-hidden />}
      <div className={`${css.card} ${place} ${welcome ? css.center : ""}`} role="status" aria-live="polite" data-ui>
        {/* Done: the quest stays where it was, dimmed, with "잘했어요" on top of it. */}
        {t.cheer && (
          <div className={css.cheer}>
            <p className={css.cheerText}>잘했어요! 👍</p>
          </div>
        )}
        {/* the keyboard is up: one thin line, so what is being typed stays in sight */}
        <p className={css.brief}>
          <span className={css.count}>
            {num}/{total}
          </span>
          <span>{here ? (step.brief ?? step.title) : step.title}</span>
        </p>
        <div className={`${css.full} ${t.cheer ? css.done : ""}`} aria-hidden={t.cheer || undefined}>
          {welcome && (
            <div className={css.logo}>
              <Logo size={44} />
            </div>
          )}
          <div className={css.head}>
            {!welcome && (
              <span className={css.count}>
                {num}/{total}
              </span>
            )}
            <strong>{step.title}</strong>
          </div>
          <p className={css.body}>{body}</p>
          {/* first start: how big the calendar's writing is */}
          {welcome && here && <TextSizePicker dark />}
          <div className={css.actions}>
            <button type="button" className={css.skip} onClick={skipTutorial}>
              건너뛰기
            </button>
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
