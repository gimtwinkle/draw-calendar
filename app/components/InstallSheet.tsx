"use client";

import { useEffect, useState, type ReactNode } from "react";
import {
  appleBrowser,
  installOn,
  outOfKakao,
  promptInstall,
  useCanPrompt,
  type AppleBrowser,
  type InstallOn,
} from "../lib/install";
import { L } from "../lib/lang";
import { AddButton, AddRow, BottomShare, LeftShare, LINES, PageMenuButton, SHARE, ShareRow, TopShare, ViewMore } from "./InstallShots";
import picker from "./StylePicker.module.css";
import css from "./InstallSheet.module.css";

const Icon = ({ d }: { d: string }) => (
  <svg
    className={css.icon}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden
  >
    <path d={d} />
  </svg>
);
const ShareIcon = () => <Icon d={SHARE} />;
const LinesIcon = () => <Icon d={LINES} />;

type Step = { shot?: ReactNode; text: ReactNode };

/** `opened`: the whole list is already showing (더 보기 was a step of its own) */
const add = (opened = false): Step[] => [
  {
    shot: <AddRow />,
    text: (
      <>
        {L(
          <>
            목록을 위로 밀어 <b>홈 화면에 추가</b>를 눌러요.
          </>,
          <>
            Swipe the list up and tap <b>Add to Home Screen</b>.
          </>,
        )}
        {!opened && <small>{L("안 보이면 ‘더 보기’를 먼저 눌러요.", "Not there? Tap “View More” first.")}</small>}
      </>
    ),
  },
  {
    shot: <AddButton />,
    text: (
      <>
        {L(
          <>
            오른쪽 위 <b>추가</b>를 누르면 끝!
          </>,
          <>
            Tap <b>Add</b> at the top right. Done!
          </>,
        )}
        <small>{L("‘웹 앱으로 열기’가 보이면 켜 두세요.", "If you see “Open as Web App”, leave it on.")}</small>
      </>
    ),
  },
];
const share = (where: string) => (
  <>
    {L(
      <>
        {where} <b>공유</b> <ShareIcon /> 버튼을 눌러요.
      </>,
      <>
        Tap the <b>Share</b> <ShareIcon /> button {where}.
      </>,
    )}
    <small>{L("안 보이면 ⋯ 버튼 안에 있어요.", "Not there? Look inside the ⋯ button.")}</small>
  </>
);

/** iPhone and iPad: by hand, with pictures of each step. `at`: where the first button is, for the arrow. */
const apples = (): Record<AppleBrowser, { at?: "bottomLeft" | "bottom" | "topLeft" | "topRight"; steps: Step[] }> => ({
  safari26: {
    at: "bottomLeft",
    steps: [
      {
        shot: <PageMenuButton />,
        text: (
          <>
            {L(
              <>
                화면 아래 주소 왼쪽의 <b>세 줄</b> <LinesIcon /> 버튼을 눌러요.
              </>,
              <>
                Tap the <b>lines</b> <LinesIcon /> button, left of the address at the bottom.
              </>,
            )}
            <small>{L("안 보이면 오른쪽 ⋯ 버튼을 눌러요.", "Not there? Tap the ⋯ button on the right.")}</small>
          </>
        ),
      },
      {
        shot: <ShareRow />,
        text: (
          <>
            {L(
              <>
                <b>공유</b> <ShareIcon /> 버튼을 눌러요.
              </>,
              <>
                Tap <b>Share</b> <ShareIcon />.
              </>,
            )}
          </>
        ),
      },
      {
        shot: <ViewMore />,
        text: (
          <>
            {L(
              <>
                <b>더 보기</b>를 눌러요.
              </>,
              <>
                Tap <b>View More</b>.
              </>,
            )}
          </>
        ),
      },
      ...add(true),
    ],
  },
  safari: {
    at: "bottom",
    steps: [{ shot: <BottomShare />, text: share(L("화면 아래 가운데", "in the middle at the bottom")) }, ...add()],
  },
  chrome: {
    at: "topLeft",
    steps: [{ shot: <LeftShare />, text: share(L("주소 왼쪽의", "left of the address")) }, ...add()],
  },
  top: { at: "topRight", steps: [{ shot: <TopShare />, text: share(L("오른쪽 위", "at the top right")) }, ...add()] },
  other: { steps: [{ text: share(L("브라우저의", "of your browser")) }, ...add()] },
});

const byMenu = (): Record<Exclude<InstallOn, "iphone" | "ipad">, ReactNode[]> => ({
  inapp: [
    L(
      "지금은 다른 앱 안에서 열려 있어서 설치할 수 없어요.",
      "This is open inside another app, so it can't be installed from here.",
    ),
    <>
      {L(
        <>
          메뉴에서 <b>다른 브라우저로 열기</b>를 골라 Safari나 Chrome으로 열어 주세요.
        </>,
        <>
          Choose <b>Open in another browser</b> from the menu and use Safari or Chrome.
        </>,
      )}
    </>,
    <>
      {L(
        <>
          거기서 <b>앱으로 설치</b>를 다시 눌러요.
        </>,
        <>
          Then choose <b>Install the app</b> again there.
        </>,
      )}
    </>,
  ],
  android: [
    <>
      {L(
        <>
          브라우저의 <b>⋮</b> 메뉴를 열어요.
        </>,
        <>
          Open the browser&apos;s <b>⋮</b> menu.
        </>,
      )}
    </>,
    <>
      {L(
        <>
          <b>앱 설치</b> 또는 <b>홈 화면에 추가</b>를 눌러요.
        </>,
        <>
          Tap <b>Install app</b> or <b>Add to Home screen</b>.
        </>,
      )}
    </>,
  ],
  "mac-safari": [
    <>
      {L(
        <>
          화면 맨 위 메뉴에서 <b>파일</b>을 열어요.
        </>,
        <>
          Open <b>File</b> in the menu at the top of the screen.
        </>,
      )}
    </>,
    <>
      {L(
        <>
          <b>Dock에 추가</b>를 눌러요.
        </>,
        <>
          Choose <b>Add to Dock</b>.
        </>,
      )}
    </>,
  ],
  desktop: [
    L("Chrome이나 Edge로 이 페이지를 열어요.", "Open this page in Chrome or Edge."),
    <>
      {L(
        <>
          주소창 오른쪽의 <b>설치</b> 아이콘을 눌러요.
        </>,
        <>
          Click the <b>Install</b> icon at the right of the address bar.
        </>,
      )}
    </>,
  ],
});

/** says it's the browser's button that is meant, not this label */
const arrows = () => ({
  bottomLeft: L("이 아래 세 줄 버튼", "The lines button below"),
  bottom: L("이 아래 공유 버튼", "The Share button below"),
  topLeft: L("이 위 공유 버튼", "The Share button above"),
  topRight: L("이 위 공유 버튼", "The Share button above"),
});

/** 앱으로 설치: the browser's own install window where there is one, else how to do it by hand. */
export default function InstallSheet({ signedIn, onClose }: { signedIn: boolean; onClose: () => void }) {
  const canPrompt = useCanPrompt();
  const [on] = useState(installOn);
  const [byHand] = useState(() => (on === "iphone" || on === "ipad" ? apples()[appleBrowser()] : null));
  const [kakaoOut] = useState(() => outOfKakao(window.location.origin));
  const steps: Step[] = byHand
    ? byHand.steps
    : on === "iphone" || on === "ipad"
      ? []
      : byMenu()[on].map((text) => ({ text }));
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
          <span>{arrows()[byHand.at]}</span>
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M12 3v17M5 13.5l7 7 7-7" />
          </svg>
        </div>
      )}
      <div
        className={`${picker.sheet} ${css.sheet}`}
        role="dialog"
        aria-modal="true"
        aria-label={L("앱으로 설치", "Install the app")}
        onClick={(e) => e.stopPropagation()}
      >
        <div className={picker.grip} />
        <div className={css.intro}>
          {/* eslint-disable-next-line @next/next/no-img-element -- a small static icon */}
          <img src="/icon-192.png" alt="" width={56} height={56} />
          <div>
            <strong>{L("앱으로 설치", "Install the app")}</strong>
            <p>{L("주소창 없이 넓게, 아이콘을 눌러 바로 열어요.", "Opens from its own icon, with no address bar.")}</p>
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
              ? L(
                  "설치한 앱에서 처음 한 번 다시 로그인해야 할 수 있어요. 일정은 계정에 있으니 그대로 보여요.",
                  "You may have to sign in once more in the installed app. Your plans are in your account, so they will all be there.",
                )
              : L(
                  "지금 쓴 일정은 이 브라우저에만 있어서 설치한 앱에서는 안 보여요. 이어서 쓰려면 먼저 로그인해 주세요.",
                  "What you wrote is only in this browser, so the installed app won't show it. Sign in first to take it with you.",
                )}
          </p>
        )}

        {canPrompt ? (
          <button
            type="button"
            className={picker.done}
            onClick={() => void promptInstall().then((ok) => ok && onClose())}
          >
            {L("설치", "Install")}
          </button>
        ) : on === "inapp" && kakaoOut ? (
          <a className={`${picker.done} ${css.out}`} href={kakaoOut}>
            {L("다른 브라우저로 열기", "Open in another browser")}
          </a>
        ) : (
          <button type="button" className={picker.done} onClick={onClose}>
            {L("알겠어요", "Got it")}
          </button>
        )}
      </div>
    </div>
  );
}
