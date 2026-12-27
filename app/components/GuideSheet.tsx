"use client";

import { useEffect, type ReactNode } from "react";
import { useIsPad, useIsPhone, useIsTouch } from "../lib/device";
import { L } from "../lib/lang";
import { englishChapters } from "./guideEnglish";
import picker from "./StylePicker.module.css";
import css from "./GuideSheet.module.css";

/** Sheets a chapter can open. */
export type GuideLink = "theme" | "account" | "install";

export interface Chapter {
  icon: string;
  title: string;
  about: string;
  lines: ReactNode[];
  link?: { to: GuideLink; label: string };
}

/**
 * An open book with a question on its right page (the owner's drawing), as thick-lined as the calendar icons beside it
 * and a little wider: its sides reach past the 64 box.
 */
export function BookIcon() {
  return (
    <svg viewBox="0 0 64 64" fill="none" strokeWidth="4.8" strokeLinecap="round" strokeLinejoin="round" overflow="visible" aria-hidden>
      <path
        d="M32 13.5C22 7 10.5 7 0 10v41c11.5-3 22-2 32 5 10-7 20.5-8 32-5V10c-10.5-3-22-3-32 3.5Zm0 0V56"
        stroke="currentColor"
      />
      <path d="M10 20.5c5-.8 9 0 12.5 1.5M10 30c5-.8 9 0 12.5 1.5M10 39.5c5-.8 9 0 12.5 1.5" stroke="#D8CBC6" />
      <path d="M43 24.5c0-6.5 10.5-6.5 10.5 0 0 4.5-5.2 4.5-5.2 9" stroke="#FF7465" />
      <circle cx="48.3" cy="41.8" r="2.8" fill="#FF7465" />
    </svg>
  );
}

/** The guide: chapters that fold open one at a time, worded for this device. */
export default function GuideSheet({
  canShare,
  canInstall,
  onOpen,
  onClose,
}: {
  /** there's a server to sign in to */
  canShare: boolean;
  canInstall: boolean;
  onOpen: (to: GuideLink) => void;
  onClose: () => void;
}) {
  const pad = useIsPad();
  const phone = useIsPhone();
  const touch = useIsTouch();
  const tap = touch ? "두 번 탭" : "두 번 클릭";

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const korean: (Chapter | false)[] = [
    {
      icon: "✏️",
      title: "일정 쓰기",
      about: "날짜를 열고 바로 쓰기",
      lines: [
        <>달력에서 날짜를 누르면 그날 페이지가 열려요.</>,
        <>
          {touch ? "빈 곳을 눌러" : "버튼 없이 바로"} <b>3시 병원</b>처럼 한 줄씩 써요. Enter를 누르면 줄이 바뀌어요.
        </>,
        <>
          다 쓰면{" "}
          {!touch ? (
            <>
              <b>Ctrl+S</b>(맥은 <b>⌘S</b>)로 저장해요.
            </>
          ) : (
            <>
              {phone ? "오른쪽 아래의" : "글씨 옆에 뜨는"} <b>✓ 저장</b>을 눌러요.
            </>
          )}{" "}
          시간을 쓴 줄은 시간순으로 정리되고, 달력에는 짧게 줄여서 보여요.
        </>,
      ],
    },
    {
      icon: "📷",
      title: "사진 넣기",
      about: "하루에 한 장",
      lines: [
        <>
          날짜 페이지 아래의 <b>사진</b> 버튼을 눌러 골라요.
        </>,
        <>넣은 사진을 누르면 크게 보여요. 거기서 바꾸거나 지울 수 있어요.</>,
      ],
    },
    {
      icon: "🎨",
      title: "글씨 꾸미기",
      about: "색깔, 형광펜, 색연필, 스티커",
      lines: [
        <>
          글씨가 없는 빈 곳을 <b>{tap}</b>하면 스타일을 고를 수 있어요. 두 개까지 함께 쓸 수 있고, 그다음에 쓰는 글씨부터
          바뀌어요.
        </>,
        !touch && (
          <>
            이미 쓴 단어는 그 단어를 <b>두 번 클릭</b>하면 바꿀 수 있어요. 여러 단어는 드래그로 고른 뒤 두 번 클릭해요.
          </>
        ),
        <>
          같은 창에서 <b>이 줄 취소선</b>을 켜면 지난 일정에 줄을 그어요.
        </>,
      ],
    },
    pad && {
      icon: "🖊️",
      title: "손글씨",
      about: "펜슬이나 손가락으로 쓰기",
      lines: [
        <>펜슬로 페이지에 바로 쓰면 돼요.</>,
        <>
          손가락으로 쓰려면 아래 <b>손필기</b>를, 키보드로 쓰려면 <b>타이핑</b>을 눌러요.
        </>,
        <>
          필기하다가 두 번 톡톡 치면 펜을 고를 수 있어요. 지울 때는 <b>지우개</b>, 방금 쓴 걸 되돌릴 때는 <b>↶</b>를 눌러요.
        </>,
      ],
    },
    {
      icon: "📅",
      title: "달력 넘겨 보기",
      about: "월, 주, 한 해",
      lines: [
        touch ? (
          <>위아래로 밀면 다음 달이나 지난달로 넘어가요. 날짜 페이지에서는 왼쪽·오른쪽으로 밀면 다음 날·전날이에요.</>
        ) : (
          <>위아래로 스크롤하면 다음 달이나 지난달로 넘어가요. 날짜 페이지에서는 위의 ‹ ›로 하루씩 넘겨요.</>
        ),
        <>
          위의 <b>주</b>를 누르면 한 주를 크게 볼 수 있어요.
        </>,
        <>위의 연도나 월을 누르면 원하는 달로 바로 갈 수 있어요.</>,
        <>
          {touch && "달력을 두 손가락으로 오므리거나, "}연도를 눌러 <b>한 해 달력 보기</b>를 고르면 한 해를 한눈에 볼 수 있어요.
        </>,
        <>손가락 모양이 있는 달력 아이콘은 이번 달로, 한 번 더 누르면 오늘 페이지로 가요.</>,
        <>
          음력 날짜는{" "}
          {phone ? (
            <>
              오른쪽 위 <b>⋯</b>에서
            </>
          ) : (
            <>
              위의 <b>음력</b> 스위치로
            </>
          )}{" "}
          켜고 꺼요.
        </>,
      ],
    },
    {
      icon: "🧳",
      title: "기간 일정",
      about: "여행, 방학처럼 여러 날 이어지는 일정",
      lines: [
        touch ? (
          <>날짜 하나를 꾹 누르고 있다가, 그대로 마지막 날짜까지 끌어요.</>
        ) : (
          <>날짜 하나를 누른 채 마지막 날짜까지 끌어요.</>
        ),
        <>
          하루짜리는 날짜를 꾹 눌렀다 떼고 <b>기간 일정 넣기</b>를 눌러요.
        </>,
        <>
          이름과 색을 고르고 <b>기간 일정 넣기</b>를 누르면 달력에 막대로 보여요.
        </>,
        <>막대 양 끝을 옆으로 끌면 기간이 늘거나 줄어요. {touch ? "가운데를 꾹 눌러" : "가운데를"} 끌면 통째로 옮겨져요.</>,
        <>막대를 {touch ? "톡 누르면" : "클릭하면"} 이름과 색을 고치거나 지울 수 있어요.</>,
      ],
    },
    {
      icon: "💼",
      title: "근무 표시",
      about: "주간, 야간, 비번, 내가 만든 라벨",
      lines: [
        <>위의 사람이 붙은 달력 아이콘을 눌러요.</>,
        <>
          아래에서 근무를 고르고 날짜를 누르면 표시돼요. {touch ? "꾹 눌러 끌면" : "끌면"} 여러 날을 한 번에 표시해요.
        </>,
        <>
          같은 날짜를 한 번 더 누르면 지워져요. 다 했으면 <b>완료</b>를 눌러요.
        </>,
        <>
          <b>라벨 편집</b>에서 이름과 색을 바꾸거나, 오전·당직처럼 원하는 라벨을 새로 만들 수 있어요.
        </>,
        canShare && <>함께 쓰는 스케줄에서는 사람마다 자기 근무를 따로 표시해요.</>,
      ],
    },
    {
      icon: "🎉",
      title: "기념일",
      about: "생일처럼 해마다 돌아오는 날",
      lines: [
        <>
          날짜 페이지 오른쪽 위의 <b>기념일</b>을 눌러요.
        </>,
        <>이름을 쓰고 양력인지 음력인지 고르면 해마다 달력에 보여요.</>,
      ],
    },
    {
      icon: "🧹",
      title: "지우기",
      about: "하루 또는 한 달 비우기",
      lines: [
        <>
          달력에서 날짜를 꾹 눌렀다 떼고 <b>이 날 모두 지우기</b>를 누르면 그날 쓴 내용이 지워져요.
        </>,
        <>
          월 달력 위의 <b>초기화</b>를 누르면 그 달 일정을 한 번에 지워요. 기념일과 다른 달로 이어지는 기간 일정은
          남아요.
        </>,
        canShare && <>함께 쓰는 스케줄에서는 내가 쓴 것만 지워져요.</>,
        <>
          잘못 지웠으면 바로 뜨는 <b>되돌리기</b>를 눌러요. 10초 동안 보여요.
        </>,
      ],
    },
    {
      icon: "🖼️",
      title: "달력 이미지로 저장",
      about: "한 달을 그림으로 보내거나 배경화면으로",
      lines: [
        phone ? (
          <>
            오른쪽 위 <b>⋯</b>의 <b>달력 이미지로 저장</b>을 누르거나, 위의 연도·월을 1초 동안 꾹 눌러요.
          </>
        ) : (
          <>위의 그림 아이콘을 눌러요.{touch && " 위의 연도·월을 1초 동안 꾹 눌러도 돼요."}</>
        ),
        <>
          <b>공유하기</b>로 바로 보내거나 <b>사진에 저장</b>, <b>배경화면용으로 저장</b>을 골라요.
        </>,
        canShare && <>달력 아래에서 한 사람만 골라 두면 그 사람 일정만 이미지에 담겨요.</>,
      ],
    },
    {
      icon: "🌈",
      title: "글씨 크기, 테마, 언어",
      about: "보기 편하게 바꾸기",
      lines: [
        <>
          {phone ? (
            <>
              오른쪽 위 <b>⋯</b>의 <b>테마</b>
            </>
          ) : (
            "위의 팔레트 아이콘"
          )}
          에서 달력 글씨 크기와 색, 언어(한국어·영어)를 바꿀 수 있어요.
        </>,
      ],
      link: { to: "theme", label: "테마 열기" },
    },
    canShare && {
      icon: "👨‍👩‍👧",
      title: "함께 쓰기",
      about: "가족·친구를 초대해서 같은 스케줄 쓰기",
      lines: [
        <>위의 사람 모양 아이콘을 누르고 로그인해요.</>,
        <>
          <b>카카오톡으로 초대하기</b>를 눌러 보내요. 문자나 메일로 보내려면 <b>링크만 만들기</b>를 눌러요. 링크는 14일 동안 쓸 수 있어요.
        </>,
        <>받은 사람이 링크를 열고 로그인하면 같은 스케줄을 함께 써요. 줄마다 쓴 사람 이름표가 붙어요.</>,
        <>
          로그인하면 <b>🔒 나만의 캘린더</b>와 함께 쓰는 캘린더가 하나씩 있어요. 나만의 캘린더는 나만 볼 수 있어요.
        </>,
        <>
          가족, 회사처럼 따로 쓰려면 계정과 공유에서 <b>+ 새 그룹</b>을 눌러요. 달력 아래의 그룹 이름을 누르면 다른 그룹으로 바꿔 볼 수 있어요.
          내가 만든 그룹은 삭제할 수 있고, 초대받은 그룹에서는 나갈 수 있어요.
        </>,
        <>
          내 이름은 초대할 때 정하고, 계정과 공유의 <b>이름 바꾸기</b>에서 언제든 바꿀 수 있어요. 전에 쓴 줄에도 새 이름이 보여요.
        </>,
        <>
          다른 사람이 쓴 줄은 고칠 수 없어요. 대신 그 줄을 <b>{tap}</b>해서 줄을 긋고 아래에 새로 쓸 수 있어요.
        </>,
        <>달력 아래에서 이름을 누르면 그 사람의 일정만 보여요. 전체를 누르면 다시 모두 보여요.</>,
        <>
          계정과 공유에서 <b>새 일정 알림</b>을 켜면 다른 사람이 새 일정을 쓸 때 알려줘요. 아이폰·아이패드는 앱으로 설치해야 받을 수 있어요.
        </>,
      ],
      link: { to: "account", label: "계정과 공유 열기" },
    },
    canShare && {
      icon: "📱",
      title: "여러 기기에서 쓰기",
      about: "폰, 패드, 컴퓨터에서 이어 쓰기",
      lines: [
        <>
          기기마다 <b>같은 계정</b>으로 로그인해요. 카카오로 했으면 다른 기기에서도 카카오로요.
        </>,
        <>한쪽에서 쓰면 다른 쪽에도 바로 나타나요.</>,
        <>로그인하기 전에 그 기기에 쓴 내용이 있으면, 합칠지 물어봐요.</>,
      ],
      link: { to: "account", label: "계정과 공유 열기" },
    },
    canInstall && {
      icon: "⬇️",
      title: "앱으로 설치하기",
      about: touch ? "홈 화면에 넣고 앱처럼 쓰기" : "주소창 없는 창으로 바로 열기",
      lines: [
        <>설치하면 아이콘을 눌러 바로 열고, 주소창 없이 더 넓게 쓸 수 있어요.</>,
        canShare && touch && (
          <>아이폰·아이패드에서는 앱이 빈 달력으로 시작할 수 있어요. 같은 계정으로 로그인하면 쓰던 내용이 보여요.</>
        ),
      ],
      link: { to: "install", label: "설치 방법 보기" },
    },
  ];

  const chapters = L(korean, englishChapters({ touch, phone, pad, canShare, canInstall }));

  return (
    <div className={`${picker.backdrop} ${picker.fullBackdrop}`} onClick={onClose} data-nogesture>
      <div
        className={`${picker.sheet} ${picker.full}`}
        role="dialog"
        aria-modal="true"
        aria-label={L("사용법", "How to use")}
        onClick={(e) => e.stopPropagation()}
      >
        <div className={picker.grip} />
        <div className={css.cover}>
          <BookIcon />
          <div>
            <strong>{L("whatev 사용법", "How to use whatev")}</strong>
            <p>{L("궁금한 걸 눌러 펼쳐 보세요.", "Pick anything to open it.")}</p>
          </div>
        </div>
        <div className={`${picker.body} ${css.chapters}`}>
          {chapters.map(
            (c) =>
              c && (
                // same name: opening one closes the other
                <details
                  key={c.title}
                  name="guide"
                  className={css.chapter}
                  onToggle={(e) => e.currentTarget.open && e.currentTarget.scrollIntoView({ block: "nearest" })}
                >
                  <summary>
                    <span className={css.icon} aria-hidden>
                      {c.icon}
                    </span>
                    <span className={css.name}>
                      <b>{c.title}</b>
                      <small>{c.about}</small>
                    </span>
                  </summary>
                  <ul>
                    {c.lines.map((l, i) => l && <li key={i}>{l}</li>)}
                  </ul>
                  {c.link && (
                    <button type="button" className={css.link} onClick={() => onOpen(c.link!.to)}>
                      {c.link.label}
                    </button>
                  )}
                </details>
              ),
          )}
        </div>
        <div className={picker.footer}>
          <button type="button" className={picker.done} onClick={onClose}>
            {L("닫기", "Close")}
          </button>
        </div>
      </div>
    </div>
  );
}
