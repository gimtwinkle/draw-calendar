"use client";

import { useEffect, useRef, useState } from "react";
import Logo from "./Logo";
import {
  bringLocal,
  createInviteLink,
  errText,
  leaveLocal,
  makeCalendar,
  removeCalendar,
  renameCalendar,
  sendLoginLink,
  signInWith,
  signOut,
  switchCalendar,
  useAccount,
} from "../lib/account";
import { inviteByKakao, readyKakao, type Invited } from "../lib/kakao";
import { installOn } from "../lib/install";
import { turnOffPush, turnOnPush, usePush } from "../lib/push";
import { authorColor, myName, useMyName } from "../lib/me";
import GroupRemove from "./GroupRemove";
import NameSetup from "./NameSetup";
import ScheduleSetup from "./ScheduleSetup";
import picker from "./StylePicker.module.css";
import { L } from "../lib/lang";
import css from "./AccountSheet.module.css";

/** Sign-in buttons that may show (comma list in NEXT_PUBLIC_AUTH_PROVIDERS; default all); only those the server has set up do. */
const ALLOWED = (process.env.NEXT_PUBLIC_AUTH_PROVIDERS ?? "kakao,google,email").split(",").map((p) => p.trim());

/** Sign in with an account, then invite people with a link to write in the same schedule. */
export default function AccountSheet({ onClose, returnTo }: { onClose?: () => void; returnTo?: string }) {
  const acct = useAccount();
  const name = useMyName();
  const push = usePush();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [made, setMade] = useState<{ cal: string; url: string } | null>(null);
  const [invited, setInvited] = useState<Invited | null>(null);
  const [copied, setCopied] = useState(false);
  const [askName, setAskName] = useState<"rename" | "invite" | null>(null);
  const [schedule, setSchedule] = useState<"new" | "rename" | null>(null);
  const [removing, setRemoving] = useState(false);
  const [full, setFull] = useState(false);
  /** what goes on once a name is set */
  const afterName = useRef<() => void>(() => {});
  /** the name was looked at for this invitation */
  const [nameOk, setNameOk] = useState(false);
  // Sharing starts here, so this is when the name is chosen (or looked at once more).
  const named = (f: () => void) => {
    if (name && nameOk) return f();
    afterName.current = f;
    setAskName("invite");
  };

  // Which group people are invited to: the open one, until another is picked here.
  const [picked, setPicked] = useState<string | null>(null);
  const inviteTo = acct.calendars.find((c) => c.id === picked) ?? acct.calendars.find((c) => c.id === acct.calendarId);
  // A link belongs to one group: inviting to another one needs a new link.
  const link = made && made.cal === inviteTo?.id ? made.url : null;
  const getLink = async () => {
    if (link) return link;
    if (!inviteTo) throw new Error(L("로그인이 필요해요", "Please sign in"));
    const url = await createInviteLink(inviteTo.id);
    setMade({ cal: inviteTo.id, url });
    setCopied(false);
    return url;
  };
  const makeLink = () => run(async () => void (await getLink()));
  const kakaoInvite = () =>
    run(async () => {
      setInvited(null);
      setInvited(await inviteByKakao(await getLink(), myName() || L("친구", "A friend"), inviteTo?.name ?? "", acct.kakaoJs));
    });
  const kakaoJs = acct.status === "ready" ? acct.kakaoJs : undefined;
  useEffect(() => {
    if (kakaoJs) readyKakao(kakaoJs).catch(() => {});
  }, [kakaoJs]);

  useEffect(() => {
    if (!onClose) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && (askName || schedule || removing ? (setAskName(null), setSchedule(null), setRemoving(false)) : onClose());
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, askName, schedule, removing]);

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

  const cal = acct.calendars.find((c) => c.id === acct.calendarId);
  // Google doesn't let people sign in from a browser inside another app (KakaoTalk, Instagram …).
  const inApp = acct.status === "signedOut" && installOn() === "inapp";
  const providers = ALLOWED.filter((p) => (acct.providers?.includes(p) ?? true) && !(inApp && p === "google"));

  const body = (() => {
    if (acct.status === "off") {
      return (
        <p className={picker.subtitle}>
          {L("아직 서버가 연결되지 않았어요. 연결되면 여기서 로그인하고 링크로 초대할 수 있어요. 지금은 이 기기에만 저장돼요.", "There's no server connected yet. Once there is, you can sign in and invite people here. For now everything is saved on this device only.")}
        </p>
      );
    }
    if (acct.status === "loading") return <p className={picker.subtitle}>{L("확인하는 중…", "Checking…")}</p>;
    if (acct.status === "signedOut") {
      return (
        <>
          <div className={css.logo}>
            <Logo size={36} />
          </div>
          <p className={picker.subtitle}>
            {L(
              "계정을 연결하면 폰·패드·컴퓨터 어디서든 같은 스케줄을 이어서 쓰고, 가족·친구를 초대해 함께 쓸 수도 있어요. 이 기기에 쓴 내용은 그대로 가져갈 수 있어요.",
              "Sign in to use the same schedule on your phone, tablet and computer, and to share it with family and friends. What you wrote on this device can come along.",
            )}
          </p>
          <div className={css.logins}>
            {providers.includes("kakao") && (
              <button type="button" className={css.kakao} disabled={busy} onClick={() => run(() => signInWith("kakao", returnTo))}>
                {L("카카오로 계속하기", "Continue with Kakao")}
              </button>
            )}
            {providers.includes("google") && (
              <button type="button" className={css.google} disabled={busy} onClick={() => run(() => signInWith("google", returnTo))}>
                {L("Google로 계속하기", "Continue with Google")}
              </button>
            )}
            {providers.includes("email") &&
              (sent ? (
                <p className={css.sent}>{L(`📮 ${email}로 로그인 링크를 보냈어요. 메일의 링크를 누르면 연결돼요.`, `📮 We sent a sign-in link to ${email}. Open it to sign in.`)}</p>
              ) : (
                <form
                  className={css.emailRow}
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (email.includes("@")) void run(async () => (await sendLoginLink(email, returnTo), setSent(true)));
                  }}
                >
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={L("이메일로 로그인 링크 받기", "Get a sign-in link by email")}
                    aria-label={L("이메일", "Email")}
                  />
                  <button type="submit" disabled={busy || !email.includes("@")}>
                    {L("받기", "Send")}
                  </button>
                </form>
              ))}
          </div>
          {inApp && (
            <p className={css.inAppNote}>{L("Google로 로그인하려면 메뉴에서 ‘다른 브라우저로 열기’를 눌러 Safari나 Chrome으로 열어 주세요.", "To sign in with Google, choose “Open in another browser” from the menu and use Safari or Chrome.")}</p>
          )}
        </>
      );
    }
    // signed in
    return (
      <>
        <div className={css.me}>
          {acct.userId && name && (
            <span className={css.chip} style={{ background: authorColor(acct.userId) }}>
              {name}
            </span>
          )}
          <span className={css.email}>{acct.email ?? L("로그인됨", "Signed in")}</span>
          <button type="button" className={css.rename} onClick={() => setAskName("rename")}>
            {name ? L("이름 바꾸기", "Change name") : L("이름 정하기", "Choose a name")}
          </button>
        </div>

        {!!acct.left && cal && (
          <section className={`${css.section} ${css.left}`}>
            <h3>{L("이 기기에만 있는 내용이 있어요", "Some things are only on this device")}</h3>
            <p className={picker.subtitle}>
              {L(
                `로그인하기 전에 이 기기에 쓴 내용(${acct.left}개)을 ‘${cal.name}’에 합칠까요? 이미 있는 내용은 그대로 두고 더하기만 해요.`,
                `Add what you wrote here before signing in (${acct.left}) to “${cal.name}”? Nothing already there changes.`,
              )}
              {cal.members.length > 1 && L(" 함께 쓰는 사람에게도 보여요.", " The people you share it with will see it too.")}
            </p>
            <div className={css.leftRow}>
              <button type="button" className={css.leave} disabled={busy} onClick={() => run(leaveLocal)}>
                {L("합치지 않기", "Don't add")}
              </button>
              <button type="button" className={css.bring} disabled={busy} onClick={() => run(bringLocal)}>
                {busy ? L("합치는 중…", "Adding…") : L("합치기", "Add them")}
              </button>
            </div>
          </section>
        )}

        <section className={css.section}>
          <h3>{L("다른 기기에서 이어 쓰기", "Carry on from another device")}</h3>
          <p className={picker.subtitle}>
            {L(
              <>
                다른 폰·패드·컴퓨터에서 whatev를 열고 <b>지금과 같은 계정</b>으로 로그인하면 이 스케줄이 그대로 보여요. 한쪽에서
                쓰면 다른 쪽에도 바로 나타나요.
              </>,
              <>
                Open whatev on another phone, tablet or computer and sign in with <b>this same account</b>. What you write on one
                shows up on the other right away.
              </>,
            )}
          </p>
        </section>

        <section className={css.section}>
          <h3>{L("그룹", "Groups")}</h3>
          <div className={css.calendars}>
            {acct.calendars.map((c) => (
              <button
                key={c.id}
                type="button"
                className={c.id === acct.calendarId ? css.calOn : ""}
                onClick={() => {
                  switchCalendar(c.id);
                  setPicked(null);
                  setInvited(null);
                }}
              >
                {c.name} · {L(`${c.members.length}명`, `${c.members.length}`)}
              </button>
            ))}
            <button type="button" className={css.calNew} disabled={busy} onClick={() => (acct.canMake === false ? setFull(true) : setSchedule("new"))}>
              {L("+ 새 그룹", "+ New group")}
            </button>
          </div>
          {full && acct.canMake === false && (
            <p className={css.invited} role="status">
              {L("지금 만들 수 있는 그룹을 모두 만들었어요. 더 만들 수 있는 이용권을 준비하고 있어요.", "You've made all the groups you can for now. A pass for more is on its way.")}
            </p>
          )}
        </section>

        {cal && (
          <section className={css.section}>
            <div className={css.pushRow}>
              <h3>{cal.name} · {L("함께 쓰는 사람", "People")}</h3>
              {cal.owner === acct.userId && (
                <button type="button" className={css.rename} disabled={busy} onClick={() => setSchedule("rename")}>
                  {L("그룹 이름", "Rename")}
                </button>
              )}
            </div>
            <div className={css.members}>
              {cal.members.map((m) => (
                <span key={m.userId} className={css.chip} style={{ background: authorColor(m.userId) }}>
                  {m.name === "?" && m.userId === acct.userId ? L("나", "Me") : m.name}
                </span>
              ))}
            </div>
          </section>
        )}

        {cal && acct.pushKey && acct.userId && (
          <section className={css.section}>
            <div className={css.pushRow}>
              <h3 id="push-title">{L("새 일정 알림", "New plan notifications")}</h3>
              {(push === "on" || push === "off") && (
                <button
                  type="button"
                  role="switch"
                  aria-checked={push === "on"}
                  aria-labelledby="push-title"
                  className={css.switch}
                  disabled={busy}
                  onClick={() => run(() => (push === "on" ? turnOffPush() : turnOnPush(acct.pushKey!, acct.userId!)))}
                />
              )}
            </div>
            <p className={picker.subtitle}>
              {push === "install"
                ? L("아이폰·아이패드에서는 앱으로 설치한 뒤에 켤 수 있어요. 메뉴의 ‘앱으로 설치’를 눌러 보세요.", "On iPhone and iPad this works once whatev is installed. See “Install the app” in the menu.")
                : push === "blocked"
                  ? L("이 기기의 설정에서 whatev 알림이 꺼져 있어요. 설정에서 알림을 허용해 주세요.", "Notifications for whatev are off in this device's settings. Allow them there first.")
                  : push === "unsupported"
                    ? L("이 브라우저에서는 알림을 받을 수 없어요.", "This browser can't show notifications.")
                    : L("함께 쓰는 사람이 새 일정을 쓰면 이 기기로 알려줘요.", "This device tells you when someone else adds to the schedule.")}
            </p>
          </section>
        )}

        <section className={css.section}>
          <h3>{inviteTo && acct.calendars.length > 1 ? L(`‘${inviteTo.name}’에 초대하기`, `Invite to “${inviteTo.name}”`) : L("초대하기", "Invite")}</h3>
          <p className={picker.subtitle}>{L("초대를 받은 사람이 로그인하면 이 그룹만 같이 쓸 수 있어요. 내 다른 그룹은 보이지 않아요. 초대 링크는 14일 동안 쓸 수 있어요.", "Anyone you invite can write in this group once they sign in. They don't see your other groups. An invitation link works for 14 days.")}</p>
          {acct.calendars.length > 1 && (
            <div className={css.calendars} role="group" aria-label={L("초대할 그룹", "Group to invite to")}>
              {acct.calendars.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  aria-pressed={c.id === inviteTo?.id}
                  className={c.id === inviteTo?.id ? css.calOn : ""}
                  disabled={busy}
                  onClick={() => {
                    setPicked(c.id);
                    setInvited(null);
                    setCopied(false);
                  }}
                >
                  {c.name}
                </button>
              ))}
            </div>
          )}
          <button type="button" className={css.kakaoInvite} disabled={busy || !cal} onClick={() => named(kakaoInvite)}>
            {/* a speech bubble */}
            <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden>
              <path d="M12 3.5c-5.2 0-9.4 3.3-9.4 7.4 0 2.6 1.7 4.9 4.3 6.2l-.9 3.3c-.1.3.3.6.6.4l3.9-2.6c.5.1 1 .1 1.5.1 5.2 0 9.4-3.3 9.4-7.4S17.2 3.5 12 3.5Z" />
            </svg>
            {L("카카오톡으로 초대하기", "Invite with KakaoTalk")}
          </button>
          {(invited === "copied" || invited === "again") && (
            <p className={css.invited} role="status">
              {invited === "copied"
                ? L("초대 메시지를 복사했어요. 카카오톡 대화방에 붙여넣어 보내세요.", "The invitation is copied. Paste it into a KakaoTalk chat.")
                : L("초대 링크가 준비됐어요. 버튼을 한 번 더 눌러 주세요.", "The invitation is ready. Please press the button once more.")}
            </p>
          )}
          {link ? (
            <div className={css.linkBox}>
              <input readOnly value={link} onFocus={(e) => e.target.select()} aria-label={L("초대 링크", "Invitation link")} />
              <button
                type="button"
                onClick={async () => {
                  await navigator.clipboard?.writeText(link);
                  setCopied(true);
                }}
              >
                {copied ? L("복사됨", "Copied") : L("복사", "Copy")}
              </button>
              {typeof navigator !== "undefined" && "share" in navigator && (
                <button type="button" onClick={() => {
                    void navigator.share({ title: L("whatev 초대", "whatev invitation"), url: link }).catch(() => {});
                  }}>
                  {L("공유", "Share")}
                </button>
              )}
            </div>
          ) : (
            <button
              type="button"
              className={css.linkOnly}
              disabled={busy || !cal}
              onClick={() => named(makeLink)}
            >
              {L("링크만 만들기", "Just make a link")}
            </button>
          )}
        </section>

        {/* the only one stays: there is always one to write in */}
        {cal && acct.calendars.length > 1 && (
          <button type="button" className={css.removeGroup} disabled={busy} onClick={() => setRemoving(true)}>
            {cal.owner === acct.userId ? L(`‘${cal.name}’ 그룹 삭제`, `Delete “${cal.name}”`) : L(`‘${cal.name}’ 그룹 나가기`, `Leave “${cal.name}”`)}
          </button>
        )}

        <button type="button" className={css.logout} onClick={() => run(signOut)}>
          {L("로그아웃", "Sign out")}
        </button>
      </>
    );
  })();

  return (
    <div className={picker.backdrop} onClick={onClose} data-nogesture>
      <div className={picker.sheet} role="dialog" aria-modal="true" aria-label={L("계정과 공유", "Account & sharing")} onClick={(e) => e.stopPropagation()}>
        <div className={picker.grip} />
        <div className={picker.head}>
          <strong>{L("계정과 공유", "Account & sharing")}</strong>
        </div>
        {body}
        {(error || acct.error) && <p className={css.error}>{error ?? acct.error}</p>}
        {removing && cal && (
          <GroupRemove
            cal={cal}
            how={cal.owner === acct.userId ? "delete" : "leave"}
            onCancel={() => setRemoving(false)}
            onDone={() => {
              setRemoving(false);
              void run(() => removeCalendar(cal.id, cal.owner === acct.userId ? "delete" : "leave"));
            }}
          />
        )}
        {schedule && (
          <ScheduleSetup
            name={schedule === "rename" ? cal?.name : undefined}
            onCancel={() => setSchedule(null)}
            onDone={(n) => {
              setSchedule(null);
              void run(() => (schedule === "new" ? makeCalendar(n) : renameCalendar(cal!.id, n)));
            }}
          />
        )}
        {askName && (
          <NameSetup
            change={askName}
            onCancel={() => setAskName(null)}
            onDone={(saved) => {
              setAskName(null);
              if (askName === "rename") return void run(() => saved);
              setNameOk(true);
              saved.catch((e) => setError(errText(e)));
              afterName.current();
            }}
          />
        )}
        {onClose && (
          <button type="button" className={css.close} onClick={onClose}>
            {L("닫기", "Close")}
          </button>
        )}
      </div>
    </div>
  );
}
