"use client";

import { useEffect, useState } from "react";
import { useAccount } from "../lib/account";
import { L } from "../lib/lang";
import { answerPush, followPushes, keepPush, turnOnPush, usePush, usePushAsked } from "../lib/push";
import css from "./PushAsk.module.css";

/** Once, in a schedule with other people in it: get a notification when they add something? (Later: 계정과 공유.) */
export default function PushAsk({ quiet }: { quiet?: boolean }) {
  const acct = useAccount();
  const state = usePush();
  const asked = usePushAsked();
  const [busy, setBusy] = useState(false);
  const key = acct.status === "ready" ? acct.pushKey : undefined;
  const me = acct.userId;
  useEffect(followPushes, []);
  useEffect(() => {
    if (key && me) keepPush(key, me);
  }, [key, me]);

  const shared = (acct.calendars.find((c) => c.id === acct.calendarId)?.members.length ?? 0) > 1;
  if (quiet || !key || !me || !shared || asked || state !== "off") return null;
  return (
    <div className={css.ask} role="status" data-ui>
      <p>{L("함께 쓰는 사람이 새 일정을 쓰면 알려드릴까요?", "Get a notification when someone adds to this schedule?")}</p>
      <div>
        <button type="button" onClick={answerPush}>
          {L("괜찮아요", "No thanks")}
        </button>
        <button
          type="button"
          className={css.yes}
          disabled={busy}
          onClick={() => {
            setBusy(true);
            turnOnPush(key, me)
              .catch(() => {})
              .finally(() => {
                setBusy(false);
                answerPush();
              });
          }}
        >
          {L("알림 받기", "Notify me")}
        </button>
      </div>
    </div>
  );
}
