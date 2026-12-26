"use client";

import { useEffect } from "react";
import { L, setLang } from "../lib/lang";
import { LAYOUTS, THEMES, ownsTheme, setLayout, setTheme, useLayout, useTheme, type Theme } from "../lib/theme";
import { useLang } from "../lib/useLang";
import { FriendFace } from "./Characters";
import picker from "./StylePicker.module.css";
import TextSizePicker from "./TextSizePicker";
import css from "./ThemeSheet.module.css";

function Lock({ t }: { t: Theme }) {
  return <span className={css.lock}>🔒 {L(`${t.price.toLocaleString("ko-KR")}원`, `₩${t.price.toLocaleString("en-US")}`)}</span>;
}

/** Pick the month layout, a color theme or a design theme. Paid themes show their price (a store comes later). */
export default function ThemeSheet({ onClose }: { onClose: () => void }) {
  const cur = useTheme();
  const layout = useLayout();
  const lang = useLang();
  const colors = THEMES.filter((t) => t.kind === "color");
  const designs = THEMES.filter((t) => t.kind === "design");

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
        aria-label={L("테마", "Theme")}
        onClick={(e) => e.stopPropagation()}
      >
        <div className={picker.grip} />
        <div className={picker.head}>
          <strong>{L("테마", "Theme")}</strong>
        </div>

        <h3 className={css.label}>언어 · Language</h3>
        <div className={css.langs} role="radiogroup" aria-label="언어 · Language">
          {(
            [
              ["ko", "한국어", "가"],
              ["en", "English", "A"],
            ] as const
          ).map(([id, name, letter]) => (
            <button
              key={id}
              type="button"
              lang={id}
              role="radio"
              className={`${css.lang} ${lang === id ? css.on : ""}`}
              aria-checked={lang === id}
              onClick={() => setLang(id)}
            >
              <span className={css.letter} aria-hidden>
                {letter}
              </span>
              {name}
              {lang === id && (
                <svg className={css.check} viewBox="0 0 16 16" aria-hidden>
                  <path d="M3 8.5l3.2 3.2L13 4.8" />
                </svg>
              )}
            </button>
          ))}
        </div>

        <h3 className={css.label}>{L("레이아웃", "Layout")}</h3>
        <div className={css.layouts}>
          {LAYOUTS.map((l) => (
            <button
              key={l.id}
              type="button"
              className={`${css.layout} ${layout === l.id ? css.on : ""}`}
              onClick={() => setLayout(l.id)}
              aria-pressed={layout === l.id}
            >
              {/* a tiny drawing of the layout */}
              <span className={`${css.mini} ${l.id === "grid" ? css.miniGrid : css.miniWeek}`} aria-hidden>
                {Array.from({ length: l.id === "grid" ? 21 : 9 }, (_, i) => (
                  <span key={i} />
                ))}
              </span>
              <b>{l.name}</b>
              <small>{l.desc}</small>
            </button>
          ))}
        </div>

        <h3 className={css.label}>{L("글씨 크기", "Text size")}</h3>
        <TextSizePicker />

        <h3 className={css.label}>{L("컬러", "Colors")}</h3>
        <div className={css.colors}>
          {colors.map((t) => {
            const owned = ownsTheme(t);
            return (
              <button
                key={t.id}
                type="button"
                className={`${css.color} ${cur.id === t.id ? css.on : ""}`}
                onClick={() => setTheme(t.id)}
                disabled={!owned}
                aria-pressed={cur.id === t.id}
              >
                <span className={css.dot} style={{ background: t.swatch[0] }}>
                  <span style={{ background: t.swatch[1] }} />
                </span>
                {t.name}
                {!owned && <Lock t={t} />}
              </button>
            );
          })}
        </div>

        <h3 className={css.label}>{L("디자인 테마", "Design themes")}</h3>
        <div className={css.designs}>
          {designs.map((t) => {
            const owned = ownsTheme(t);
            return (
              <button
                key={t.id}
                type="button"
                className={`${css.design} ${cur.id === t.id ? css.on : ""}`}
                onClick={() => setTheme(t.id)}
                disabled={!owned}
                aria-pressed={cur.id === t.id}
              >
                {/* a tiny drawing of the layout */}
                <span className={css.preview} style={{ background: t.friend ? t.swatch[2] : t.swatch[0] }} aria-hidden>
                  {t.friend ? (
                    <FriendFace friend={t.friend} className={css.face} />
                  ) : (
                    [0, 1, 2, 3, 4, 5].map((i) => <span key={i} />)
                  )}
                </span>
                <span className={css.designText}>
                  <b>{t.name}</b>
                  {t.desc && <small>{t.desc}</small>}
                  {owned ? <small className={css.free}>{t.price === 0 ? L("무료", "Free") : L("보유 중", "Owned")}</small> : <Lock t={t} />}
                </span>
              </button>
            );
          })}
        </div>
        <p className={css.more}>{L("더 많은 테마는 곧 테마 상점에서 만나요.", "More themes are coming to the theme shop.")}</p>

        <button type="button" className={picker.done} onClick={onClose}>
          {L("완료", "Done")}
        </button>
      </div>
    </div>
  );
}
