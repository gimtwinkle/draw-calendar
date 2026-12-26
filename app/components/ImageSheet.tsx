"use client";

import { useEffect, useState } from "react";
import { drawMonth, type MonthPicture, type PictureKind } from "../lib/calendarImage";
import { monthGrid, yearMonth } from "../lib/dates";
import { getTouch } from "../lib/device";
import { docsBy } from "../lib/memberView";
import { loadDays } from "../lib/store";
import picker from "./StylePicker.module.css";
import ann from "./AnniversarySheet.module.css";
import { L } from "../lib/lang";
import css from "./ImageSheet.module.css";

type Pics = Record<PictureKind, { file: File; url: string }>;

/**
 * The month as an image: share it, save it, or save a wallpaper-shaped one.
 * A web page can't put a picture in the photo library or set the wallpaper itself, so on
 * phones "saving" opens the share sheet (which has 이미지 저장), and computers download a file.
 * Both images are made as the sheet opens: the share sheet only opens straight from a tap.
 */
export default function ImageSheet({ month, onClose }: { month: MonthPicture; onClose: () => void }) {
  const [pics, setPics] = useState<Pics | null>(null);
  const [shown, setShown] = useState<PictureKind>("share");
  const [note, setNote] = useState<string | null>(null);
  const name = `whatev-${month.year}-${String(month.month + 1).padStart(2, "0")}`;

  useEffect(() => {
    let alive = true;
    let made: Pics | null = null;
    (async () => {
      // every day of the month (the 주 view may have loaded only a few weeks)
      const all = { ...(await loadDays(monthGrid(month.year, month.month))), ...month.docs };
      const docs = docsBy(all, month.who);
      const full = { ...month, docs };
      const [a, b] = await Promise.all([drawMonth(full, "share"), drawMonth(full, "wallpaper")]);
      const file = (blob: Blob, n: string) => new File([blob], n, { type: "image/png" });
      made = {
        share: { file: file(a, `${name}.png`), url: URL.createObjectURL(a) },
        wallpaper: { file: file(b, `${name}-wallpaper.png`), url: URL.createObjectURL(b) },
      };
      if (alive) setPics(made);
      else revoke(made);
    })();
    return () => {
      alive = false;
      if (made) revoke(made);
    };
    // made once, for the month it opened on
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const phone = getTouch();
  const canShare = (f: File) => typeof navigator.canShare === "function" && navigator.canShare({ files: [f] });

  const download = (p: { file: File; url: string }) => {
    const a = document.createElement("a");
    a.href = p.url;
    a.download = p.file.name;
    a.click();
  };
  const share = (p: { file: File; url: string }) => {
    if (!canShare(p.file)) return download(p);
    navigator.share({ files: [p.file], title: yearMonth(month.year, month.month) }).catch(() => {});
  };

  const ios = /iPhone|iPad/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && phone);
  const wallpaperHow = !phone
    ? L("휴대폰으로 옮긴 뒤 배경화면으로 지정해 주세요.", "Send it to your phone, then set it as the wallpaper.")
    : ios
      ? L("사진 앱에서 저장한 이미지를 열고 공유 버튼 → ‘배경화면으로 사용’을 누르세요.", "Open it in Photos, then Share → “Use as Wallpaper”.")
      : L("갤러리에서 저장한 이미지를 열고 ⋮ → ‘배경화면으로 설정’을 누르세요.", "Open it in Gallery, then ⋮ → “Set as wallpaper”.");

  const save = (kind: PictureKind) => {
    if (!pics) return;
    const p = pics[kind];
    setShown(kind);
    const viaShare = phone && canShare(p.file);
    if (viaShare) share(p);
    else download(p);
    const how = viaShare ? L("공유창에서 ‘이미지 저장’을 누르면 사진에 저장돼요.", "Choose “Save Image” to keep it in Photos.") : L("이미지 파일로 내려받았어요.", "Downloaded as an image.");
    setNote(kind === "wallpaper" ? `${how} ${wallpaperHow}` : how);
  };

  return (
    <div className={picker.backdrop} onClick={onClose} data-nogesture>
      <div
        className={picker.sheet}
        role="dialog"
        aria-modal="true"
        aria-label={L("달력 이미지", "Calendar picture")}
        onClick={(e) => e.stopPropagation()}
      >
        <div className={picker.grip} />
        <div className={picker.head}>
          <strong>{L("달력 이미지", "Calendar picture")}</strong>
          <span className={picker.count}>
            {yearMonth(month.year, month.month)}
          </span>
        </div>

        <div className={`${css.preview} ${shown === "wallpaper" ? css.tall : ""}`}>
          {pics ? (
            // eslint-disable-next-line @next/next/no-img-element -- a picture made right here, not a page asset
            <img src={pics[shown].url} alt={L(`${yearMonth(month.year, month.month)} 달력`, `Calendar for ${yearMonth(month.year, month.month)}`)} />
          ) : (
            <span className={css.making}>{L("이미지 만드는 중…", "Making the picture…")}</span>
          )}
        </div>

        <div className={css.actions}>
          <button
            type="button"
            className={picker.done}
            disabled={!pics}
            onClick={() => {
              if (!pics) return;
              setShown("share");
              setNote(null);
              share(pics.share);
            }}
          >
            {L("공유하기", "Share")}
          </button>
          <div className={css.row}>
            <button type="button" className={css.second} disabled={!pics} onClick={() => save("share")}>
              {L("사진에 저장", "Save to photos")}
            </button>
            <button type="button" className={css.second} disabled={!pics} onClick={() => save("wallpaper")}>
              {L("배경화면용으로 저장", "Save as wallpaper")}
            </button>
          </div>
        </div>
        {note && (
          <p className={css.note} role="status">
            {note}
          </p>
        )}
        <button type="button" className={ann.close} onClick={onClose}>
          {L("닫기", "Close")}
        </button>
      </div>
    </div>
  );
}

function revoke(p: Pics) {
  URL.revokeObjectURL(p.share.url);
  URL.revokeObjectURL(p.wallpaper.url);
}
