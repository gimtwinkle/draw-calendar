"use client";

import { useEffect, useRef, useState } from "react";
import Logo from "./Logo";
import {
  bringLocal,
  createInviteLink,
  errText,
  leaveLocal,
  sendLoginLink,
  signInWith,
  signOut,
  switchCalendar,
  useAccount,
} from "../lib/account";
import { inviteByKakao, readyKakao, type Invited } from "../lib/kakao";
import { installOn } from "../lib/install";
import { authorColor, myName, useMyName } from "../lib/me";
import NameSetup from "./NameSetup";
import picker from "./StylePicker.module.css";
import css from "./AccountSheet.module.css";

/** Sign-in buttons that may show (comma list in NEXT_PUBLIC_AUTH_PROVIDERS; default all); only those the server has set up do. */
const ALLOWED = (process.env.NEXT_PUBLIC_AUTH_PROVIDERS ?? "kakao,google,email").split(",").map((p) => p.trim());

/** Sign in with an account, then invite people with a link to write in the same schedule. */
export default function AccountSheet({ onClose, returnTo }: { onClose?: () => void; returnTo?: string }) {
  const acct = useAccount();
  const name = useMyName();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [made, setMade] = useState<{ cal: string; url: string } | null>(null);
  const [invited, setInvited] = useState<Invited | null>(null);
  const [copied, setCopied] = useState(false);
  const [askName, setAskName] = useState(false);
  /** what goes on once a name is set */
  const afterName = useRef<() => void>(() => {});
  // Sharing starts here, so this is when a name is needed.
  const named = (f: () => void) => {
    if (name) return f();
    afterName.current = f;
    setAskName(true);
  };

  // A link belongs to one schedule: switching to another one needs a new link.
  const link = made && made.cal === acct.calendarId ? made.url : null;
  const getLink = async () => {
    if (link) return link;
    const url = await createInviteLink();
    setMade({ cal: acct.calendarId!, url });
    setCopied(false);
    return url;
  };
  const makeLink = () => run(async () => void (await getLink()));
  const kakaoInvite = () =>
    run(async () => {
      setInvited(null);
      setInvited(await inviteByKakao(await getLink(), myName() || "친구", acct.kakaoJs));
    });
  const kakaoJs = acct.status === "ready" ? acct.kakaoJs : undefined;
  useEffect(() => {
    if (kakaoJs) readyKakao(kakaoJs).catch(() => {});
  }, [kakaoJs]);

  useEffect(() => {
    if (!onClose) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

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
          아직 서버가 연결되지 않았어요. 연결되면 여기서 로그인하고 링크로 초대할 수 있어요. 지금은 이 기기에만 저장돼요.
        </p>
      );
    }
    if (acct.status === "loading") return <p className={picker.subtitle}>확인하는 중…</p>;
    if (acct.status === "signedOut") {
      return (
        <>
          <div className={css.logo}>
            <Logo size={36} />
          </div>
          <p className={picker.subtitle}>
            계정을 연결하면 폰·패드·컴퓨터 어디서든 같은 스케줄을 이어서 쓰고, 가족·친구를 초대해 함께 쓸 수도 있어요.
            이 기기에 쓴 내용은 그대로 가져갈 수 있어요.
          </p>
          <div className={css.logins}>
            {providers.includes("kakao") && (
              <button type="button" className={css.kakao} disabled={busy} onClick={() => run(() => signInWith("kakao", returnTo))}>
                카카오로 계속하기
              </button>
            )}
            {providers.includes("google") && (
              <button type="button" className={css.google} disabled={busy} onClick={() => run(() => signInWith("google", returnTo))}>
                Google로 계속하기
              </button>
            )}
            {providers.includes("email") &&
              (sent ? (
                <p className={css.sent}>📮 {email}로 로그인 링크를 보냈어요. 메일의 링크를 누르면 연결돼요.</p>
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
                    placeholder="이메일로 로그인 링크 받기"
                    aria-label="이메일"
                  />
                  <button type="submit" disabled={busy || !email.includes("@")}>
                    받기
                  </button>
                </form>
              ))}
          </div>
          {inApp && (
            <p className={picker.subtitle}>Google로 로그인하려면 메뉴에서 ‘다른 브라우저로 열기’를 눌러 Safari나 Chrome으로 열어 주세요.</p>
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
          <span className={css.email}>{acct.email ?? "로그인됨"}</span>
        </div>

        {!!acct.left && cal && (
          <section className={`${css.section} ${css.left}`}>
            <h3>이 기기에만 있는 내용이 있어요</h3>
            <p className={picker.subtitle}>
              로그인하기 전에 이 기기에 쓴 내용({acct.left}개)을 ‘{cal.name}’에 합칠까요? 이미 있는 내용은 그대로 두고 더하기만
              해요.{cal.members.length > 1 && " 함께 쓰는 사람에게도 보여요."}
            </p>
            <div className={css.leftRow}>
              <button type="button" className={css.leave} disabled={busy} onClick={() => run(leaveLocal)}>
                합치지 않기
              </button>
              <button type="button" className={css.bring} disabled={busy} onClick={() => run(bringLocal)}>
                {busy ? "합치는 중…" : "합치기"}
              </button>
            </div>
          </section>
        )}

        <section className={css.section}>
          <h3>다른 기기에서 이어 쓰기</h3>
          <p className={picker.subtitle}>
            다른 폰·패드·컴퓨터에서 whatev를 열고 <b>지금과 같은 계정</b>으로 로그인하면 이 스케줄이 그대로 보여요. 한쪽에서
            쓰면 다른 쪽에도 바로 나타나요.
          </p>
        </section>

        {acct.calendars.length > 1 && (
          <div className={css.calendars}>
            {acct.calendars.map((c) => (
              <button
                key={c.id}
                type="button"
                className={c.id === acct.calendarId ? css.calOn : ""}
                onClick={() => switchCalendar(c.id)}
              >
                {c.name} · {c.members.length}명
              </button>
            ))}
          </div>
        )}

        {cal && (
          <section className={css.section}>
            <h3>{cal.name} · 함께 쓰는 사람</h3>
            <div className={css.members}>
              {cal.members.map((m) => (
                <span key={m.userId} className={css.chip} style={{ background: authorColor(m.userId) }}>
                  {m.name === "?" && m.userId === acct.userId ? "나" : m.name}
                </span>
              ))}
            </div>
          </section>
        )}

        <section className={css.section}>
          <h3>초대하기</h3>
          <p className={picker.subtitle}>초대를 받은 사람이 로그인하면 이 스케줄을 같이 쓸 수 있어요. 초대 링크는 14일 동안 쓸 수 있어요.</p>
          <button type="button" className={css.kakaoInvite} disabled={busy || !cal} onClick={() => named(kakaoInvite)}>
            {/* a speech bubble */}
            <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden>
              <path d="M12 3.5c-5.2 0-9.4 3.3-9.4 7.4 0 2.6 1.7 4.9 4.3 6.2l-.9 3.3c-.1.3.3.6.6.4l3.9-2.6c.5.1 1 .1 1.5.1 5.2 0 9.4-3.3 9.4-7.4S17.2 3.5 12 3.5Z" />
            </svg>
            카카오톡으로 초대하기
          </button>
          {(invited === "copied" || invited === "again") && (
            <p className={css.invited} role="status">
              {invited === "copied"
                ? "초대 메시지를 복사했어요. 카카오톡 대화방에 붙여넣어 보내세요."
                : "초대 링크가 준비됐어요. 버튼을 한 번 더 눌러 주세요."}
            </p>
          )}
          {link ? (
            <div className={css.linkBox}>
              <input readOnly value={link} onFocus={(e) => e.target.select()} aria-label="초대 링크" />
              <button
                type="button"
                onClick={async () => {
                  await navigator.clipboard?.writeText(link);
                  setCopied(true);
                }}
              >
                {copied ? "복사됨" : "복사"}
              </button>
              {typeof navigator !== "undefined" && "share" in navigator && (
                <button type="button" onClick={() => {
                    void navigator.share({ title: "whatev 초대", url: link }).catch(() => {});
                  }}>
                  공유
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
              링크만 만들기
            </button>
          )}
        </section>

        <button type="button" className={css.logout} onClick={() => run(signOut)}>
          로그아웃
        </button>
      </>
    );
  })();

  return (
    <div className={picker.backdrop} onClick={onClose} data-nogesture>
      <div className={picker.sheet} role="dialog" aria-modal="true" aria-label="계정과 공유" onClick={(e) => e.stopPropagation()}>
        <div className={picker.grip} />
        <div className={picker.head}>
          <strong>계정과 공유</strong>
        </div>
        {body}
        {(error || acct.error) && <p className={css.error}>{error ?? acct.error}</p>}
        {askName && (
          <NameSetup
            force
            onDone={() => {
              setAskName(false);
              afterName.current();
            }}
          />
        )}
        {onClose && (
          <button type="button" className={css.close} onClick={onClose}>
            닫기
          </button>
        )}
      </div>
    </div>
  );
}
