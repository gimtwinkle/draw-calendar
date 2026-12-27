"use client";

import { useEffect, useState } from "react";
import Logo from "./Logo";
import {
  createInviteLink,
  errText,
  sendLoginLink,
  signInWith,
  signOut,
  switchCalendar,
  useAccount,
} from "../lib/account";
import { authorColor, useMyName } from "../lib/me";
import { tutorialEvent } from "../lib/tutorial";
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
  const [link, setLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [askName, setAskName] = useState(false);
  const makeLink = () =>
    run(async () => {
      setLink(await createInviteLink());
      tutorialEvent("invite-link");
    });

  useEffect(() => {
    tutorialEvent("account-open");
  }, []);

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
  const providers = ALLOWED.filter((p) => acct.providers?.includes(p) ?? true);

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
            계정을 연결하면 링크로 가족·친구를 초대해서 같은 스케줄을 함께 쓸 수 있어요. 이 기기에 쓴 내용은 처음
            연결할 때 나만의 캘린더로 그대로 옮겨져요.
          </p>
          <div className={css.logins} data-tut="login">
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

        {acct.calendars.length > 1 && (
          <div className={css.calendars}>
            {acct.calendars.map((c) => (
              <button
                key={c.id}
                type="button"
                className={c.id === acct.calendarId ? css.calOn : ""}
                aria-pressed={c.id === acct.calendarId}
                data-tut={c.kind === "shared" ? "pick-shared" : undefined}
                onClick={() => {
                  switchCalendar(c.id);
                  // the link made before was for the other calendar
                  setLink(null);
                  setCopied(false);
                }}
              >
                {c.kind === "private" ? `🔒 ${c.name}` : `${c.name} · ${c.members.length}명`}
              </button>
            ))}
          </div>
        )}

        {cal?.kind === "private" && (
          <section className={css.section}>
            <h3>🔒 {cal.name}</h3>
            <p className={picker.subtitle}>
              나만 볼 수 있어요. 함께 쓰거나 초대하려면 위에서 공유 캘린더를 골라 주세요.
            </p>
          </section>
        )}

        {cal?.kind === "shared" && (
          <section className={css.section}>
            <h3>{cal.name} · 함께 쓰는 사람</h3>
            <div className={css.members}>
              {cal.members.map((m) => (
                <span key={m.userId} className={css.chip} style={{ background: authorColor(m.userId) }}>
                  {m.name}
                </span>
              ))}
            </div>
          </section>
        )}

        {cal?.kind === "shared" && (
          <section className={css.section}>
            <h3>링크로 초대하기</h3>
            <p className={picker.subtitle}>링크를 받은 사람이 로그인하면 이 스케줄을 같이 쓸 수 있어요. 링크는 14일 동안 쓸 수 있어요.</p>
            {link ? (
              <div className={css.linkBox} data-tut="invite-send">
                <input readOnly value={link} onFocus={(e) => e.target.select()} aria-label="초대 링크" />
                <button
                  type="button"
                  onClick={async () => {
                    await navigator.clipboard?.writeText(link);
                    setCopied(true);
                    tutorialEvent("invite-sent");
                  }}
                >
                  {copied ? "복사됨" : "복사"}
                </button>
                {typeof navigator !== "undefined" && "share" in navigator && (
                  <button type="button" onClick={() => {
                      tutorialEvent("invite-sent");
                      void navigator.share({ title: "whatev 초대", url: link }).catch(() => {});
                    }}>
                    공유
                  </button>
                )}
              </div>
            ) : (
              <button
                type="button"
                className={picker.done}
                disabled={busy}
                data-tut="invite"
                // Sharing starts here, so this is when a name is needed.
                onClick={() => (name ? makeLink() : setAskName(true))}
              >
                초대 링크 만들기
              </button>
            )}
          </section>
        )}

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
              void makeLink();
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
