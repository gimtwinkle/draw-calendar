"use client";

import { useState } from "react";
import { useIsShared } from "../lib/account";
import { authorColor, myId, setMyName, useMyName } from "../lib/me";
import css from "./NameSetup.module.css";

/**
 * Choose the name shown before every line you write.
 * Writing alone needs no name, so this only comes up once the schedule is shared
 * (or `force`: inviting someone, joining someone's schedule).
 */
export default function NameSetup({ force = false, onDone }: { force?: boolean; onDone?: () => void }) {
  const name = useMyName();
  const shared = useIsShared();
  const [draft, setDraft] = useState("");
  if (name !== null || !(force || shared)) return null; // already chosen, still unknown, or not needed yet

  const v = draft.trim().slice(0, 10);
  const color = authorColor(myId());
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!v) return;
    setMyName(v);
    onDone?.();
  };

  return (
    <div className={css.backdrop} data-nogesture>
      <form className={css.card} onSubmit={submit} data-ui>
        <strong className={css.title}>표시될 이름 정하기</strong>
        <p className={css.body}>
          함께 쓰는 스케줄에서 내가 쓴 줄 앞에 이 이름이 붙어요. 사람마다 이름표 색이 달라서 누가 썼는지 바로 보여요.
        </p>
        <input
          className={css.input}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="예: 엄마, 지수"
          maxLength={10}
          autoFocus
          aria-label="표시될 이름"
        />
        <div className={css.preview}>
          <span className={css.chip} style={{ background: color }}>
            {v || "이름"}
          </span>
          3시 병원
        </div>
        <button type="submit" className={css.ok} disabled={!v}>
          이 이름으로 시작
        </button>
      </form>
    </div>
  );
}
