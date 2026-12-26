"use client";

import { useAccount } from "../lib/account";
import { authorColor } from "../lib/me";
import { viewMember } from "../lib/memberView";
import css from "./MemberBar.module.css";

/** Everyone writing in the open schedule, along the bottom: tap one to see only their schedule. */
export default function MemberBar({ who }: { who: string | null }) {
  const acct = useAccount();
  const members = acct.calendars.find((c) => c.id === acct.calendarId)?.members ?? [];
  if (members.length < 2) return null;
  // me first
  const list = [...members].sort((a, b) => Number(b.userId === acct.userId) - Number(a.userId === acct.userId));
  return (
    <nav className={css.bar} aria-label="멤버별로 보기" data-ui data-nogesture>
      <button type="button" className={who ? "" : css.all} aria-pressed={!who} onClick={() => viewMember(null)}>
        전체
      </button>
      {list.map((m) => {
        const on = who === m.userId;
        const mine = m.userId === acct.userId;
        const color = authorColor(m.userId);
        const name = m.name === "?" ? (mine ? "나" : "이름 없음") : mine ? `${m.name} (나)` : m.name;
        return (
          <button
            key={m.userId}
            type="button"
            aria-pressed={on}
            style={on ? { background: color, borderColor: color, color: "#fff" } : undefined}
            onClick={() => viewMember(on ? null : m.userId)}
          >
            <span className={css.dot} style={{ background: on ? "#fff" : color }} aria-hidden />
            {name}
          </button>
        );
      })}
    </nav>
  );
}
