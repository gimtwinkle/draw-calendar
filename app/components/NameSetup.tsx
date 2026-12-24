"use client";

import { useState } from "react";
import { authorColor, myId, setMyName, useMyName } from "../lib/me";
import css from "./NameSetup.module.css";

/** First visit: choose the name shown before every line you write. */
export default function NameSetup() {
  const name = useMyName();
  const [draft, setDraft] = useState("");
  if (name !== null) return null; // already chosen (or still unknown on the server)

  const v = draft.trim().slice(0, 10);
  const color = authorColor(myId());
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (v) setMyName(v);
  };

  return (
    <div className={css.backdrop} data-nogesture>
      <form className={css.card} onSubmit={submit} data-ui>
        <strong className={css.title}>표시될 이름 정하기</strong>
        <p className={css.body}>
          내가 쓴 줄 앞에 이 이름이 붙어요. 같이 쓰는 사람마다 이름표 색이 달라서 누가 썼는지 바로 보여요.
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
