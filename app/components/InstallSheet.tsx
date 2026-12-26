"use client";

import { useEffect, useState, type ReactNode } from "react";
import { appleBrowser, installOn, outOfKakao, promptInstall, useCanPrompt, type AppleBrowser, type InstallOn } from "../lib/install";
import { AddButton, AddRow, BottomShare, MoreButton, SHARE, ShareRow, TopShare } from "./InstallShots";
import picker from "./StylePicker.module.css";
import css from "./InstallSheet.module.css";

const ShareIcon = () => (
  <svg className={css.icon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d={SHARE} />
  </svg>
);

type Step = { shot?: ReactNode; text: ReactNode };

const ADD: Step[] = [
  {
    shot: <AddRow />,
    text: (
      <>
        목록을 위로 밀어 <b>홈 화면에 추가</b>를 눌러요.
        <small>안 보이면 ‘더 보기’를 먼저 눌러요.</small>
      </>
    ),
  },
  {
    shot: <AddButton />,
    text: (
      <>
        오른쪽 위 <b>추가</b>를 누르면 끝!
        <small>‘웹 앱으로 열기’가 보이면 켜 두세요.</small>
      </>
    ),
  },
];
const share = (where: string) => (
  <>
    {where} <b>공유</b> <ShareIcon /> 버튼을 눌러요.
    <small>안 보이면 ⋯ 버튼 안에 있어요.</small>
  </>
);

/** iPhone and iPad: by hand, with pictures of each step. `at`: where the first button is, for the arrow. */
const APPLE: Record<AppleBrowser, { at?: "bottomRight" | "bottom" | "topRight"; steps: Step[] }> = {
  safari26: {
    at: "bottomRight",
    steps: [
      {
        shot: <MoreButton />,
        text: (
          <>
            오른쪽 아래 <b>⋯</b> 버튼을 눌러요.
            <small>공유 버튼이 바로 보이면 그걸 눌러요.</small>
          </>
        ),
      },
      {
        shot: <ShareRow />,
        text: (
          <>
            <b>공유</b> <ShareIcon /> 버튼을 눌러요.
          </>
        ),
      },
      ...ADD,
    ],
  },
  safari: { at: "bottom", steps: [{ shot: <BottomShare />, text: share("화면 아래 가운데") }, ...ADD] },
  top: { at: "topRight", steps: [{ shot: <TopShare />, text: share("오른쪽 위") }, ...ADD] },
  other: { steps: [{ text: share("브라우저의") }, ...ADD] },
};

const STEPS: Record<Exclude<InstallOn, "iphone" | "ipad">, ReactNode[]> = {
  inapp: [
    <>지금은 다른 앱 안에서 열려 있어서 설치할 수 없어요.</>,
    <>
      메뉴에서 <b>다른 브라우저로 열기</b>를 골라 Safari나 Chrome으로 열어 주세요.
    </>,
    <>
      거기서 <b>앱으로 설치</b>를 다시 눌러요.
    </>,
  ],
  android: [
    <>
      브라우저의 <b>⋮</b> 메뉴를 열어요.
    </>,
    <>
      <b>앱 설치</b> 또는 <b>홈 화면에 추가</b>를 눌러요.
    </>,
  ],
  "mac-safari": [
    <>
      화면 맨 위 메뉴에서 <b>파일</b>을 열어요.
    </>,
    <>
      <b>Dock에 추가</b>를 눌러요.
    </>,
  ],
  desktop: [
    <>Chrome이나 Edge로 이 페이지를 열어요.</>,
    <>
      주소창 오른쪽의 <b>설치</b> 아이콘을 눌러요.
    </>,
  ],
};

/** says it's the browser's button that is meant, not this label */
const ARROW = { bottomRight: "이 아래 ⋯ 버튼", bottom: "이 아래 공유 버튼", topRight: "이 위 공유 버튼" };

/** 앱으로 설치: the browser's own install window where there is one, else how to do it by hand. */
export default function InstallSheet({ signedIn, onClose }: { signedIn: boolean; onClose: () => void }) {
  const canPrompt = useCanPrompt();
  const [on] = useState(installOn);
  const [byHand] = useState(() => (on === "iphone" || on === "ipad" ? APPLE[appleBrowser()] : null));
  const [kakaoOut] = useState(() => outOfKakao(window.location.origin));
  const steps: Step[] = byHand ? byHand.steps : on === "iphone" || on === "ipad" ? [] : STEPS[on].map((text) => ({ text }));
  const apple = on === "ipad" || on === "iphone" || on === "mac-safari";

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className={`${picker.backdrop} ${byHand?.at ? css[byHand.at] : ""}`} onClick={onClose} data-nogesture>
      {/* points at the browser's own button, just past the edge of the page */}
      {byHand?.at && (
        <div className={css.arrow} onClick={(e) => e.stopPropagation()} aria-hidden>
          <span>{ARROW[byHand.at]}</span>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 3v17M5 13.5l7 7 7-7" />
          </svg>
        </div>
      )}
      <div
        className={`${picker.sheet} ${css.sheet}`}
        role="dialog"
        aria-modal="true"
        aria-label="앱으로 설치"
        onClick={(e) => e.stopPropagation()}
      >
        <div className={picker.grip} />
        <div className={css.intro}>
          {/* eslint-disable-next-line @next/next/no-img-element -- a small static icon */}
          <img src="/icon-192.png" alt="" width={56} height={56} />
          <div>
            <strong>앱으로 설치</strong>
            <p>주소창 없이 넓게, 아이콘을 눌러 바로 열어요.</p>
          </div>
        </div>

        {!canPrompt && (
          <ol className={`${css.steps} ${byHand ? css.pictured : ""}`}>
            {steps.map((s, i) => (
              <li key={i}>
                {s.shot}
                <span>{s.text}</span>
              </li>
            ))}
          </ol>
        )}

        {/* On Apple devices the installed app keeps its own storage, apart from Safari's. */}
        {apple && (
          <p className={css.note}>
            {signedIn
              ? "설치한 앱에서 처음 한 번 다시 로그인해야 할 수 있어요. 일정은 계정에 있으니 그대로 보여요."
              : "지금 쓴 일정은 이 브라우저에만 있어서 설치한 앱에서는 안 보여요. 이어서 쓰려면 먼저 로그인해 주세요."}
          </p>
        )}

        {canPrompt ? (
          <button type="button" className={picker.done} onClick={() => void promptInstall().then((ok) => ok && onClose())}>
            설치
          </button>
        ) : on === "inapp" && kakaoOut ? (
          <a className={`${picker.done} ${css.out}`} href={kakaoOut}>
            다른 브라우저로 열기
          </a>
        ) : (
          <button type="button" className={picker.done} onClick={onClose}>
            알겠어요
          </button>
        )}
      </div>
    </div>
  );
}
