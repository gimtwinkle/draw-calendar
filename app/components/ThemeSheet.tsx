"use client";

import { useEffect } from "react";
import { LAYOUTS, THEMES, ownsTheme, setLayout, setTheme, useLayout, useTheme, type Theme } from "../lib/theme";
import picker from "./StylePicker.module.css";
import TextSizePicker from "./TextSizePicker";
import css from "./ThemeSheet.module.css";

function Lock({ t }: { t: Theme }) {
  return <span className={css.lock}>🔒 {t.price.toLocaleString("ko-KR")}원</span>;
}

/** Pick the month layout, a color theme or a design theme. Paid themes show their price (a store comes later). */
export default function ThemeSheet({ onClose }: { onClose: () => void }) {
  const cur = useTheme();
  const layout = useLayout();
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
        aria-label="테마"
        onClick={(e) => e.stopPropagation()}
      >
        <div className={picker.grip} />
        <div className={picker.head}>
          <strong>테마</strong>
        </div>

        <h3 className={css.label}>레이아웃</h3>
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

        <h3 className={css.label}>글씨 크기</h3>
        <TextSizePicker />

        <h3 className={css.label}>컬러</h3>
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

        <h3 className={css.label}>디자인 테마</h3>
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
                <span className={css.preview} style={{ background: t.swatch[0] }} aria-hidden>
                  {[0, 1, 2, 3, 4, 5].map((i) => (
                    <span
                      key={i}
                      style={{
                        borderTopColor: [t.swatch[0], t.swatch[1], t.swatch[2]][i % 3],
                      }}
                    />
                  ))}
                </span>
                <span className={css.designText}>
                  <b>{t.name}</b>
                  {t.desc && <small>{t.desc}</small>}
                  {owned ? <small className={css.free}>{t.price === 0 ? "무료" : "보유 중"}</small> : <Lock t={t} />}
                </span>
              </button>
            );
          })}
        </div>
        <p className={css.more}>더 많은 테마는 곧 테마 상점에서 만나요.</p>

        <button type="button" className={picker.done} onClick={onClose}>
          완료
        </button>
      </div>
    </div>
  );
}
