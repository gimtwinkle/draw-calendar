"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { acceptInvite, errText, forgetInvite, rememberInvite, useAccount } from "../lib/account";
import AccountSheet from "./AccountSheet";
import NameSetup from "./NameSetup";
import { L } from "../lib/lang";
import { useVisibleArea } from "../lib/viewport";
import css from "./NameSetup.module.css";

/** /invite/<token>: sign in (if needed), join the schedule, then open it. */
export default function InviteView() {
  const { token } = useParams<{ token: string }>();
  const acct = useAccount();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  useVisibleArea(); // typing a name must not leave the sheet pushed up

  useEffect(() => rememberInvite(token), [token]);

  useEffect(() => {
    if (acct.status !== "ready" || !acct.userId) return;
    let alive = true;
    acceptInvite(token)
      .then(() => {
        forgetInvite();
        if (alive) router.replace("/");
      })
      .catch((e) => {
        forgetInvite();
        if (alive) setError(errText(e));
      });
    return () => {
      alive = false;
    };
  }, [acct.status, acct.userId, token, router]);

  if (acct.status === "signedOut") {
    return (
      <>
        <AccountSheet returnTo={typeof window === "undefined" ? undefined : window.location.href} />
        <NameSetup force />
      </>
    );
  }

  return (
    <div className={css.backdrop}>
      <div className={css.card}>
        <strong className={css.title}>{L("스케줄 초대", "Schedule invitation")}</strong>
        <p className={css.body}>
          {acct.status === "off"
            ? L("아직 서버가 연결되지 않아 초대를 받을 수 없어요.", "There's no server connected yet, so invitations don't work.")
            : error
              ? error.includes("expired")
                ? L("초대 링크가 만료됐거나 잘못된 링크예요. 새 링크를 받아 주세요.", "This invitation has expired or isn't valid. Please ask for a new one.")
                : L(`초대를 받지 못했어요. (${error})`, `Couldn't accept the invitation. (${error})`)
              : L("함께 쓰는 스케줄에 들어가는 중…", "Joining the shared schedule…")}
        </p>
      </div>
      <NameSetup force />
    </div>
  );
}
