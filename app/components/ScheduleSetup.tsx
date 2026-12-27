"use client";

import { useState } from "react";
import { L } from "../lib/lang";
import css from "./NameSetup.module.css";

/** A name for a new schedule (to people: a group), or another one for this. */
export default function ScheduleSetup({ name = "", onDone, onCancel }: { name?: string; onDone: (name: string) => void; onCancel: () => void }) {
  const [draft, setDraft] = useState(name);
  const v = draft.trim();
  return (
    <div className={css.backdrop} data-nogesture>
      <form
        className={css.card}
        data-ui
        onSubmit={(e) => {
          e.preventDefault();
          if (v) onDone(v);
        }}
      >
        <strong className={css.title}>{name ? L("그룹 이름 바꾸기", "Rename the group") : L("새 그룹 만들기", "New group")}</strong>
        <p className={css.body}>
          {name
            ? L("함께 쓰는 사람에게도 새 이름으로 보여요.", "Everyone you share it with sees the new name.")
            : L("가족, 회사처럼 함께 쓰는 사람들마다 따로 만들어요. 그룹마다 달력이 따로라 일정이 섞이지 않아요.", "Make one for family, one for work. Each group has its own calendar.")}
        </p>
        <input
          className={css.input}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onFocus={(e) => e.target.select()}
          placeholder={L("예: 가족, 독서 모임", "e.g. Family, Book club")}
          maxLength={20}
          autoFocus
          aria-label={L("그룹 이름", "Group name")}
        />
        <button type="submit" className={css.ok} disabled={!v}>
          {name ? L("저장", "Save") : L("만들기", "Create")}
        </button>
        <button type="button" className={css.cancel} onClick={onCancel}>
          {L("취소", "Cancel")}
        </button>
      </form>
    </div>
  );
}
