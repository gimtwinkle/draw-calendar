"use client";

import { useState } from "react";
import type { SharedCalendar } from "../lib/account";
import { L } from "../lib/lang";
import css from "./NameSetup.module.css";

const same = (a: string, b: string) => a.normalize("NFC").trim() === b.normalize("NFC").trim();

/** Really delete, or leave, this group? Deleting what others wrote too asks for its name first. */
export default function GroupRemove({
  cal,
  how,
  onDone,
  onCancel,
}: {
  cal: SharedCalendar;
  how: "delete" | "leave";
  onDone: () => void;
  onCancel: () => void;
}) {
  const [typed, setTyped] = useState("");
  const others = cal.members.length - 1;
  const askName = how === "delete" && others > 0;
  const ok = !askName || same(typed, cal.name);
  return (
    <div className={css.backdrop} data-nogesture>
      <form
        className={css.card}
        data-ui
        role="alertdialog"
        aria-labelledby="group-remove"
        onSubmit={(e) => {
          e.preventDefault();
          if (ok) onDone();
        }}
      >
        <strong className={css.title} id="group-remove">
          {how === "delete" ? L(`‘${cal.name}’ 그룹을 삭제할까요?`, `Delete “${cal.name}”?`) : L(`‘${cal.name}’ 그룹에서 나갈까요?`, `Leave “${cal.name}”?`)}
        </strong>
        <p className={css.body}>
          {how === "leave"
            ? L(
                "이 그룹의 달력을 더는 볼 수 없어요. 내가 쓴 일정은 그룹에 남고, 오늘 이후의 내 근무 표시는 지워져요. 다시 들어오려면 초대를 받아야 해요.",
                "You won't see this calendar any more. What you wrote stays in the group; your shifts from today on are taken off. To come back you need an invitation.",
              )
            : others
              ? L(
                  `함께 쓰는 ${others}명의 화면에서도 사라지고, 모두가 쓴 일정·손글씨·사진이 전부 지워져요. 되돌릴 수 없어요.`,
                  `It disappears for the other ${others} too, with every plan, drawing and photo in it. This can't be undone.`,
                )
              : L("이 그룹에 쓴 일정·손글씨·사진이 전부 지워져요. 되돌릴 수 없어요.", "Every plan, drawing and photo in it is deleted. This can't be undone.")}
        </p>
        {askName && (
          <input
            className={css.input}
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder={cal.name}
            aria-label={L(`확인을 위해 그룹 이름 ‘${cal.name}’ 입력`, `Type the group's name, “${cal.name}”, to confirm`)}
          />
        )}
        {askName && <p className={css.body}>{L("확인을 위해 그룹 이름을 그대로 입력해 주세요.", "Type the group's name to confirm.")}</p>}
        <button type="submit" className={`${css.ok} ${css.danger}`} disabled={!ok}>
          {how === "delete" ? L("삭제하기", "Delete") : L("나가기", "Leave")}
        </button>
        <button type="button" className={css.cancel} onClick={onCancel}>
          {L("취소", "Cancel")}
        </button>
      </form>
    </div>
  );
}
