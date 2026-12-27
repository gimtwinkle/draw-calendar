"use client";

import { useEffect, useState } from "react";
import { bringLocal, closeAsk, endWelcome, errText, leaveLocal, useAccount } from "../lib/account";
import { L } from "../lib/lang";
import { authorColor, myId, setMyName, useMyName } from "../lib/me";
import { answerPush, followPushes, keepPush, turnOnPush, usePush, usePushAsked } from "../lib/push";
import { useVisibleArea } from "../lib/viewport";
import picker from "./StylePicker.module.css";
import css from "./StartSteps.module.css";

/**
 * After signing in or joining a group: one question per sheet, one after another, and only those that apply.
 * 1. add what was written on this device?  2. keep this name?  3. notifications of new plans?
 */
export default function StartSteps({ quiet }: { quiet?: boolean }) {
  const acct = useAccount();
  const name = useMyName();
  const push = usePush();
  const pushAsked = usePushAsked();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useVisibleArea();

  const key = acct.status === "ready" ? acct.pushKey : undefined;
  const me = acct.userId;
  useEffect(followPushes, []);
  useEffect(() => {
    if (key && me) keepPush(key, me);
  }, [key, me]);

  const cal = acct.calendars.find((c) => c.id === acct.calendarId);
  const shared = (cal?.members.length ?? 0) > 1;
  // (what's on this device is counted last: until then it isn't known which question is first)
  if (quiet || acct.status !== "ready" || !cal || acct.left === undefined || name === undefined) return null;
  const step =
    acct.askLeft && acct.left > 0
      ? "left"
      : (shared && name === null) || (acct.welcome && name !== null)
        ? "name"
        : shared && key && me && !pushAsked && push === "off"
          ? "push"
          : null;
  if (!step) return null;

  const run = async (f: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await f();
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  };
  const typed = draft.trim().slice(0, 10);
  const typing = editing || name === null;
  const saveName = () => {
    if (!typed) return;
    void setMyName(typed).catch(() => {});
    setEditing(false);
    endWelcome();
  };
  // Tapping outside: not now. Without a name there's nothing to go on with.
  const skip = () => {
    if (busy) return;
    setError(null);
    if (step === "left") closeAsk();
    else if (step === "push") answerPush();
    else if (name !== null) {
      setEditing(false);
      endWelcome();
    }
  };

  const page = {
    left: () => (
      <>
        <strong className={css.title}>{L("이 기기에만 있는 내용이 있어요. 합칠까요?", "Some things are only on this device. Add them?")}</strong>
        <p className={css.body}>
          {L(`로그인하기 전에 쓴 내용(${acct.left}개)을 ‘${cal.name}’에 더해요.`, `What you wrote before signing in (${acct.left}) goes into “${cal.name}”.`)}
          {shared && L(" 함께 쓰는 사람에게도 보여요.", " The people you share it with will see it too.")}
        </p>
        <div className={css.buttons}>
          <button type="button" disabled={busy} onClick={() => run(leaveLocal)}>
            {L("합치지 않기", "Don't add")}
          </button>
          <button type="button" className={css.yes} disabled={busy} onClick={() => run(bringLocal)}>
            {busy ? L("잠시만요…", "One moment…") : L("합치기", "Add them")}
          </button>
        </div>
      </>
    ),
    name: () =>
      typing ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveName();
          }}
        >
          <strong className={css.title}>{L("어떤 이름으로 보일까요?", "What name should people see?")}</strong>
          <p className={css.body}>{L("함께 쓰는 스케줄에서 내가 쓴 줄 앞에 붙어요.", "It goes in front of the lines you write on a shared schedule.")}</p>
          <input
            className={css.input}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={L("예: 엄마, 지수", "e.g. Mom, Alex")}
            maxLength={10}
            autoFocus={editing}
            aria-label={L("표시될 이름", "Your name")}
          />
          <div className={css.buttons}>
            {name !== null && (
              <button type="button" onClick={() => setEditing(false)}>
                {L("취소", "Cancel")}
              </button>
            )}
            <button type="submit" className={css.yes} disabled={!typed}>
              {L("저장", "Save")}
            </button>
          </div>
        </form>
      ) : (
        <>
          <strong className={css.title}>{L("이름은 그대로 사용할까요?", "Keep using this name?")}</strong>
          <p className={css.body}>
            <span className={css.chip} style={{ background: authorColor(myId()) }}>
              {name}
            </span>
          </p>
          <div className={css.buttons}>
            <button
              type="button"
              onClick={() => {
                setDraft(name ?? "");
                setEditing(true);
              }}
            >
              {L("수정하기", "Change")}
            </button>
            <button type="button" className={css.yes} onClick={endWelcome}>
              {L("사용하기", "Keep it")}
            </button>
          </div>
        </>
      ),
    push: () => (
      <>
        <strong className={css.title}>{L("새 일정이 등록되면 알려드릴까요?", "Get a notification for new plans?")}</strong>
        <p className={css.body}>{L("함께 쓰는 사람이 새 일정을 쓰면 이 기기로 알려드려요.", "This device tells you when someone else adds to the schedule.")}</p>
        <div className={css.buttons}>
          <button type="button" disabled={busy} onClick={answerPush}>
            {L("괜찮아요", "No thanks")}
          </button>
          <button
            type="button"
            className={css.yes}
            disabled={busy}
            onClick={() => run(() => turnOnPush(key!, me!).catch(() => {}).finally(answerPush))}
          >
            {L("알림 받기", "Notify me")}
          </button>
        </div>
      </>
    ),
  }[step];

  return (
    <div className={`${picker.backdrop} ${css.backdrop}`} onClick={skip} data-nogesture data-ui>
      {/* a new sheet for each question: it slides up again */}
      <div key={step} className={picker.sheet} role="dialog" aria-modal="true" aria-label={L("시작하기", "Getting started")} onClick={(e) => e.stopPropagation()}>
        <div className={picker.grip} />
        {page()}
        {error && (
          <p className={css.error} role="alert">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
