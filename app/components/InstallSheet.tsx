"use client";

import { useEffect, useState, type ReactNode } from "react";
import { installOn, promptInstall, useCanPrompt, type InstallOn } from "../lib/install";
import picker from "./StylePicker.module.css";
import css from "./InstallSheet.module.css";

const ShareIcon = () => (
  <svg className={css.icon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M12 14.5v-11M8.5 6.5L12 3l3.5 3.5M8 10H6.5A1.5 1.5 0 0 0 5 11.5v8A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5v-8a1.5 1.5 0 0 0-1.5-1.5H16" />
  </svg>
);

const appleSteps = (where: string): ReactNode[] => [
  <>
    {where} <b>공유</b> <ShareIcon /> 버튼을 눌러요. 안 보이면 <b>⋯</b> 버튼 안에 있어요.
  </>,
  <>
    목록을 내려서 <b>홈 화면에 추가</b>를 눌러요.
  </>,
  <>
    <b>추가</b>를 누르면 끝이에요. ‘웹 앱으로 열기’가 보이면 켜 두세요.
  </>,
];

const STEPS: Record<InstallOn, ReactNode[]> = {
  inapp: [
    <>지금은 다른 앱 안에서 열려 있어서 설치할 수 없어요.</>,
    <>
      메뉴에서 <b>다른 브라우저로 열기</b>를 골라 Safari나 Chrome으로 열어 주세요.
    </>,
    <>
      거기서 <b>앱으로 설치</b>를 다시 눌러요.
    </>,
  ],
  ipad: appleSteps("화면 위쪽의"),
  iphone: appleSteps("브라우저의"),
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

/** 앱으로 설치: the browser's own install window where there is one, else how to do it by hand. */
export default function InstallSheet({ signedIn, onClose }: { signedIn: boolean; onClose: () => void }) {
  const canPrompt = useCanPrompt();
  const [on] = useState(installOn);
  const apple = on === "ipad" || on === "iphone" || on === "mac-safari";

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className={picker.backdrop} onClick={onClose} data-nogesture>
      <div
        className={picker.sheet}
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
            <p>주소창 없이 넓은 화면으로, 아이콘을 눌러 바로 열어요.</p>
          </div>
        </div>

        {!canPrompt && (
          <ol className={css.steps}>
            {STEPS[on].map((s, i) => (
              <li key={i}>
                <span>{s}</span>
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
        ) : (
          <button type="button" className={picker.done} onClick={onClose}>
            알겠어요
          </button>
        )}
      </div>
    </div>
  );
}
